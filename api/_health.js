import { worker } from './_orb-io.js';
import { SUPABASE_PROJECT_URL, SUPABASE_PUBLISHABLE_KEY } from '../supabase-materials.js';
import { collect, node, row, priority } from './_orb-checks.js';
import { cached, digest, probe, stamp } from './_orb-io.js';

const topics = {
  site: /website|home|front|vital|load|speed/,
  vercel: /vercel|bandwidth|transfer|deploy|function/,
  db: /egress|database|supabase|rows|sql/,
  storage: /storage|bucket/,
  pdf: /pdf|book|upload|draft|library|broken|missing/,
  news: /announc|notice|message/,
  day: /calendar|time.?table|holiday|school/,
  find: /search|find/,
  admin: /secret|security|admin|guard\b|protect/,
  links: /short/,
  edu: /edu/,
  image: /image/,
  git: /github|commit|repo/,
  jobs: /sync|workflow|action|automat|backup/,
  drive: /drive|backup|privacy/,
  fallback: /cache|fallback|emergency|catalog/,
  ai: /groq|guardian/,
};
// Free text stays local to the function. Groq ranks observations, it never writes
// values, URLs, explanations or instructions that could contradict evidence.
export function intent(text) {
  const q = text.toLowerCase();
  return {
    systems: Object.keys(topics).filter((k) => topics[k].test(q)),
    focus: /limit|usage|quota|khatam|predict|bacha/.test(q)
      ? 'limits'
      : /fail|warn|down|problem|issue|fix|kharab|error/.test(q)
        ? 'issues'
        : /fast|slow|response|latency/.test(q)
          ? 'speed'
          : 'status',
  };
}
export function aggregate(nodes) {
  return nodes.map((n) => ({
    id: n.id,
    state: n.state,
    ms: n.ms,
    alerts: n.alerts.length,
    metrics: Object.fromEntries(
      n.rows
        .filter(
          (x) =>
            typeof x.v === 'number' &&
            /^[\w /·.-]+$/.test(x.k) &&
            !['jobs', 'news', 'edu', 'image', 'pdf'].includes(n.id),
        )
        .map((x) => [x.k, x.v]),
    ),
    limits: n.rows.filter((x) => Number.isFinite(x.ratio)).map((x) => [x.k, Math.round(x.ratio * 100)]),
  }));
}
let nextCall = 0,
  backoff = 0;
async function guardian(nodes, question, daily) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return { offline: 'Set GROQ_API_KEY in Vercel Production.' };
  const ask = intent(question),
    facts = aggregate(nodes);
  const signature = JSON.stringify([
    daily ? stamp().slice(0, 10) : 'review',
    ask,
    facts.map((f) => [f.id, f.state, f.alerts, f.limits]),
  ]);
  // Only store selected system IDs and timestamps. The free tier is shared.
  const keyId = 'guardian:' + digest(signature);
  return cached(
    keyId,
    daily ? 86400 : 1800,
    async () => {
      if (Date.now() < backoff) throw Error('rate');
      if (Date.now() < nextCall) throw Error('cooldown');
      nextCall = Date.now() + 5000;
      const p = await probe(
        'https://api.groq.com/openai/v1/chat/completions',
        'json',
        {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'openai/gpt-oss-20b',
            reasoning_effort: 'low',
            max_completion_tokens: 800,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'You monitor 8aPDF. Return JSON only {"order":["id"]}. Rank supplied system IDs by relevance to the requested topics, then critical (bad), warning (warn), capacity risk, latency and missing evidence (off). Choose up to four useful systems. For daily reviews include affected services first. No invented IDs.',
              },
              { role: 'user', content: JSON.stringify({ daily, ask, facts }) },
            ],
          }),
        },
        10000,
      );
      try {
        const order = JSON.parse(p.body.choices[0].message.content).order;
        const ids = Array.isArray(order) && [...new Set(order)].filter((x) => nodes.some((n) => n.id === x));
        if (ids?.length) return { ids: ids.slice(0, 4), at: p.at, ms: p.ms };
      } catch {}
      backoff = Date.now() + 60000;
      throw Error(p.code === 429 ? 'rate' : 'service');
    },
    true,
  ).catch((e) => ({
    offline:
      e.message === 'cooldown'
        ? 'Please wait five seconds before asking again.'
        : e.message === 'rate'
          ? 'Groq rate limit. Wait a minute.'
          : 'Review unavailable. Check the model and key.',
  }));
}
export function summarize(nodes) {
  const observed = nodes.filter((n) => n.state !== 'off');
  const score = observed.length
    ? Math.round(
        (100 * observed.reduce((s, n) => s + { ok: 1, warn: 0.5, bad: 0 }[n.state], 0)) / observed.length,
      )
    : null;
  const state = observed.slice().sort((a, b) => priority[b.state] - priority[a.state])[0]?.state || 'off';
  const core = node('core', score === null ? 'No data' : score + '%', state);
  row(core, 'Measured systems', observed.length + ' / ' + nodes.length, 'Offline sources excluded');
  row(core, 'Scoring', 'OK 1 · Warning ½ · Critical 0', 'Equal weight per observed system');
  for (const n of nodes) row(core, n.name, n.metric, 'Current result', n.state);
  return { score, observed: observed.length, core };
}
function explain(nodes, ai, question, daily) {
  const ask = intent(question);
  const relevance = (n) => (ai.ids.includes(n.id) ? ai.ids.indexOf(n.id) : Infinity);
  const requested = nodes
    .filter(
      (n) =>
        ask.systems.includes(n.id) ||
        (!ask.systems.length && ask.focus === 'limits' && ['db', 'storage', 'vercel'].includes(n.id)),
    )
    .sort((a, b) => relevance(a) - relevance(b));
  const ranked = ai.ids.map((id) => nodes.find((n) => n.id === id)).filter(Boolean);
  const ordered = [...new Set([...requested, ...ranked, ...nodes.filter((n) => n.alerts.length)])];
  const selection = requested.length
    ? ordered.slice(0, requested.length)
    : ordered.sort((a, b) => priority[b.state] - priority[a.state]).slice(0, daily ? 6 : 3);
  if (
    question &&
    !requested.length &&
    ask.focus === 'status' &&
    !/summary|overall|health|kaisa|sab|status/i.test(question)
  )
    return 'Is question ka verified metric available nahi hai. Try PDF, database, backup or deployment.';
  return (
    (daily
      ? 'Daily review · ' +
        new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) +
        ' · latest readings\n\n'
      : '') +
    selection
      .map((n) => {
        const lines = n.rows.filter(
          (r) =>
            r.ratio != null ||
            r.state === 'off' ||
            typeof r.v === 'number' ||
            /commit|time|delivery|runway/i.test(r.k),
        );
        const details =
          ask.focus === 'limits'
            ? lines.filter((r) => r.ratio != null || r.state === 'off' || r.k.includes('runway'))
            : lines;
        if (ask.focus === 'limits' && !details.length) return n.name + ' · Usage data unavailable.';
        const summary = details
          .slice(0, daily ? 1 : 12)
          .map((r) => r.k + ' — ' + r.v + (r.state === 'off' ? ' (' + r.goal + ')' : ''))
          .join('. ');
        const body = [n.alerts[0]?.text, question || daily ? summary : ''].filter(Boolean).join(' ');
        return (
          n.name +
          ' · ' +
          n.metric +
          (n.ms != null && ask.focus === 'speed' ? ' · ' + n.ms + ' ms' : '') +
          (body ? '\n' + body : '')
        );
      })
      .join('\n\n')
  );
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const reject = (status, error) => res.status(status).json({ error });
  if (!['GET', 'POST'].includes(req.method)) return reject(405, 'Unsupported method');
  if (req.headers['sec-fetch-site'] === 'cross-site') return reject(403, 'Open the dashboard directly');
  const bearer = req.headers.authorization || '';
  const owner = Boolean(bearer);
  if (owner && !/^Bearer [\w.-]{40,4096}$/.test(bearer)) return reject(401, 'Invalid authorization');
  const chat = req.method === 'POST',
    q = chat ? req.body?.question : '',
    daily = chat && req.body?.daily === true;
  if (typeof q !== 'string' || q.length > 300 || (chat && !daily && !q.trim()))
    return reject(400, 'Enter a short health question');
  const metrics = (rpc) =>
    probe(SUPABASE_PROJECT_URL + '/rest/v1/rpc/' + rpc, 'json', {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        ...(owner ? { Authorization: bearer } : {}),
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
  try {
    let auth;
    if (owner) {
      auth = await metrics('orb_health_metrics');
      if (!auth.ok || !auth.body?.rows)
        return auth.code === 401 || auth.code === 403
          ? reject(auth.code, 'Owner access required')
          : reject(503, 'Owner check unavailable. Retry shortly.');
    }
    if (!chat && req.query?.view === 'worker') return res.status(200).json(await worker());
    const snapshot = owner
      ? await cached('owner-snapshot', 60, () => collect(auth.body, auth), false)
      : await cached('public-snapshot:' + (process.env.VERCEL_GIT_COMMIT_SHA || 'local'), 60, async () => {
          const reading = await metrics('orb_published_metrics');
          return collect(reading.body || {}, reading, true);
        });
    // All visitors share one ranking. Topic selection runs locally against public evidence.
    const review = owner
      ? await guardian(snapshot.nodes, q, daily)
      : await cached('public-ranking', 300, () => guardian(snapshot.nodes, '', false), false);
    if (!owner && review.offline) review.offline = 'Review temporarily unavailable.';
    const ai = node('ai', review.offline ? 'Offline' : 'Online', review.offline ? 'off' : 'ok', review);
    row(ai, 'AI Guardian', review.offline || 'Grounded review', 'Aggregate signals only', ai.state);
    if (!review.offline) row(ai, 'Model', 'GPT-OSS 20B', 'Groq');
    const nodes = [...snapshot.nodes, ai];
    const message = review.offline
      ? 'AI Guardian offline. ' + review.offline
      : explain(nodes, review, q, daily);
    if (chat) return res.status(200).json({ message, at: review.at });
    const { score, observed, core } = summarize(nodes);
    core.at = snapshot.at;
    return res.status(200).json({ ...snapshot, nodes: [core, ...nodes], score, observed, message });
  } catch {
    return reject(503, 'Health check interrupted. Retry shortly.');
  }
}
