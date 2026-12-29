import { getCache } from '@vercel/functions';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';

export const SITE = 'https://www.8apdf.me';
export const stamp = () => new Date().toISOString();
export const digest = (x) => createHash('sha256').update(x).digest('hex');
const local = new Map(),
  pending = new Map();
const cache = () => getCache({ namespace: '8apdf-orb-v1-' + (process.env.VERCEL_ENV || 'local') });
// Only public check results go in the team runtime cache. Never cache auth decisions.
export async function cached(key, ttl, fn, shared = true) {
  const entry = local.get(key);
  if (entry?.until > Date.now()) return entry.data;
  if (pending.has(key)) return pending.get(key);
  const work = (async () => {
    if (shared && process.env.VERCEL) {
      const hit = await cache()
        .get(key)
        .catch(() => null);
      if (hit?.until > Date.now()) {
        local.set(key, hit);
        return hit.data;
      }
    }
    const data = await fn();
    if (typeof ttl === 'function') ttl = ttl(data);
    const item = { data, until: Date.now() + ttl * 1000 };
    if (local.size >= 300) local.delete(local.keys().next().value);
    local.set(key, item);
    if (shared && process.env.VERCEL)
      await cache()
        .set(key, item, { ttl })
        .catch(() => {});
    return data;
  })();
  pending.set(key, work);
  try {
    return await work;
  } finally {
    pending.delete(key);
  }
}
export async function probe(url, mode = 'json', options = {}, timeout = 4800) {
  const start = performance.now();
  let code;
  try {
    const res = await fetch(url, {
      method: mode === 'head' ? 'HEAD' : 'GET',
      ...options,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout),
      cache: 'no-store',
    });
    code = res.status;
    const body = res.ok && mode !== 'head' ? await res[mode]() : null;
    if (!res.ok) await res.body?.cancel();
    return {
      code,
      ok: res.ok,
      body,
      type: res.headers.get('content-type'),
      server: res.headers.get('server'),
      ms: Math.round(performance.now() - start),
      at: stamp(),
    };
  } catch {
    return { code, ok: false, ms: Math.round(performance.now() - start), at: stamp() };
  }
}
export function hostOf(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return;
    if (
      u.hostname === 'www.8apdf.me' &&
      /^\/assets\/study-pdfs\/[\da-f-]+\/[\da-f-]+\.pdf$/i.test(u.pathname)
    )
      return 'static';
    if (u.hostname === 'edusecure.org' && u.pathname.startsWith('/ManavMangal88/')) return 'edu';
    if (u.hostname === 'www.image2url.com') return 'image';
  } catch {}
}
export async function scan(items) {
  const urls = new Map();
  for (const item of items) {
    const host = hostOf(item.pdf_url);
    if (host)
      urls.set(item.pdf_url, { host, key: digest(item.pdf_url), title: String(item.title).slice(0, 90) });
  }
  const key = 'links:' + digest([...urls.keys()].sort().join('\n'));
  let ledger = await cached(key, 86400, () => ({})),
    now = Date.now();
  const list = [...urls].sort((a, b) => Number(a[1].host === 'edu') - Number(b[1].host === 'edu'));
  const due = list
    .filter(
      ([, x]) =>
        !ledger[x.key] ||
        now - Date.parse(ledger[x.key].at) > (ledger[x.key].state === 'warn' ? 3600 : 86400) * 1000,
    )
    .sort((a, b) => Number(!!ledger[a[1].key]) - Number(!!ledger[b[1].key]));
  // At most eight metadata requests in a round. No redirects or fallback GET.
  await cached('round:' + key, 240, async () => {
    const batch = due.slice(0, 8);
    for (let i = 0; i < batch.length; i += 4)
      await Promise.all(
        batch.slice(i, i + 4).map(async ([url, x]) => {
          const p = await probe(url, 'head', {}, 5000);
          const state = [404, 410].includes(p.code)
            ? 'bad'
            : p.ok && /application\/(pdf|octet-stream)/i.test(p.type)
              ? 'ok'
              : 'warn';
          ledger[x.key] = { state, code: p.code || null, ms: p.ms, at: p.at };
        }),
      );
    if (process.env.VERCEL)
      await cache()
        .set(key, { data: ledger, until: Date.now() + 86400000 }, { ttl: 86400 })
        .catch(() => {});
    return true;
  });
  const entries = list.map(([, x]) => ({
    ...x,
    ...(now - Date.parse(ledger[x.key]?.at) < 86400000 ? ledger[x.key] : {}),
  }));
  return { entries, skipped: items.filter((x) => !hostOf(x.pdf_url)).length };
}
const GH = 'https://api.github.com/repos/nullreaperexe-cloud/';
const token = process.env.HEALTH_GITHUB_TOKEN;
const headers = {
  Accept: 'application/vnd.github+json',
  ...(token ? { Authorization: 'Bearer ' + token } : {}),
};
export const github = (path, website = false) => {
  const key = website ? path + ':' + (process.env.VERCEL_GIT_COMMIT_SHA || 'local') : path;
  const lifetime = (result) => {
    if (!website) return 900;
    const runs = result.body?.workflow_runs || [];
    if (token || runs.some((r) => r.head_sha === runs[0].head_sha && r.status !== 'completed')) return 60;
    return 900;
  };
  return cached(key, lifetime, () => probe(GH + path, 'json', { headers }), !token);
};

const syncPath = '8apdf-automation/actions/workflows/sync.yml/runs?per_page=15';
export const syncRuns = () =>
  cached('library-runs', token ? 20 : 300, () => probe(GH + syncPath, 'json', { headers }), !token);
export async function worker() {
  const listing = await syncRuns();
  const runs = listing.body?.workflow_runs || [];
  const active = runs.find((x) => x.status === 'in_progress') || runs[0];
  const interval = token ? 20 : 120;
  if (!active) return { interval, at: listing.at, error: 'GitHub unavailable. Check the API rate limit.' };
  const jobs = await cached(
    'worker:' + active.id,
    interval,
    () => probe(GH + '8apdf-automation/actions/runs/' + active.id + '/jobs', 'json', { headers }),
    !token,
  );
  const items = (jobs.body?.jobs || []).map((job) => ({
    name: job.name,
    status: job.conclusion || job.status,
    started: job.started_at,
    ended: job.completed_at,
    steps: (job.steps || []).map((s) => ({
      name: s.name,
      status: s.conclusion || s.status,
      started: s.started_at,
      ended: s.completed_at,
    })),
  }));
  const current = items.find((j) => j.status === 'in_progress');
  const waiting = items.length && items.every((j) => j.ended) && active.status !== 'completed';
  return {
    interval,
    at: jobs.at,
    listed: listing.at,
    number: active.run_number,
    id: active.id,
    sha: active.head_sha.slice(0, 7),
    started: active.run_started_at,
    ended: active.status === 'completed' ? active.updated_at : null,
    status: current ? 'in_progress' : waiting ? 'awaiting_run_update' : active.conclusion || active.status,
    jobs: items,
    error: jobs.ok ? null : 'Job steps unavailable. Check GitHub Actions access.',
    history: runs.map((r) => ({
      number: r.run_number,
      id: r.id,
      at: r.created_at,
      status: r.conclusion || r.status,
    })),
  };
}
// Read only the small, count-only artifact published by sync.yml. No log text,
// credentials, filenames or arbitrary archive contents reach the browser.
export function unpack(zip) {
  if (zip.length > 65536 || zip.readUInt32LE(0) !== 0x04034b50) return;
  const pos = zip.indexOf(Buffer.from([0x50, 0x4b, 1, 2]));
  if (pos < 0) return;
  const len = zip.readUInt16LE(26),
    start = 30 + len + zip.readUInt16LE(28);
  if (zip.toString('utf8', 30, 30 + len) !== 'public-sync-report.json') return;
  const data = zip.subarray(start, start + zip.readUInt32LE(pos + 20));
  const raw = zip.readUInt16LE(8) === 8 ? inflateRawSync(data, { maxOutputLength: 16384 }) : data;
  const row = JSON.parse(raw.toString());
  const fields = [
    'drive_records_checked',
    'drive_already_present',
    'drive_skipped_private_or_incomplete',
    'drive_backed_up',
    'drive_backup_failed',
    'drive_pdf_downloaded',
    'drive_guard_stops',
    'drive_version_unverified',
  ];
  if (fields.every((k) => Number.isSafeInteger(row[k]) && row[k] >= 0))
    return Object.fromEntries(fields.map((k) => [k, row[k]]));
}
export async function report(run) {
  if (!run || (!token && !process.env.HEALTH_SYNC_RECEIPT)) return;
  return cached(
    'report:' + run.id,
    1800,
    async () => {
      try {
        const repo = GH + '8apdf-automation/actions/';
        const a = await probe(repo + 'runs/' + run.id + '/artifacts', 'json', { headers });
        const file = a.body?.artifacts?.find(
          (x) => x.name === 'sync-counts-' + run.id && !x.expired && x.size_in_bytes <= 65536,
        );
        if (!file) return;
        const receipt = Buffer.from(process.env.HEALTH_SYNC_RECEIPT || '', 'base64');
        if (receipt.length && file.digest === 'sha256:' + digest(receipt)) return unpack(receipt);
        if (!token) return;
        const r = await fetch(repo + 'artifacts/' + file.id + '/zip', {
          headers,
          redirect: 'manual',
          signal: AbortSignal.timeout(4000),
        });
        const target = new URL(r.headers.get('location'));
        if (
          target.protocol !== 'https:' ||
          !/(\.blob\.core\.windows\.net|\.githubusercontent\.com|\.actions\.githubusercontent\.com)$/.test(
            target.hostname,
          )
        )
          return;
        const z = await probe(target, 'arrayBuffer');
        if (z.ok && z.body.byteLength <= 65536) {
          const bytes = Buffer.from(z.body);
          if (file.digest === 'sha256:' + digest(bytes)) return unpack(bytes);
        }
      } catch {
        return;
      }
    },
    false,
  );
}
