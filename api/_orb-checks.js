import { SUPABASE_PROJECT_URL, SUPABASE_PUBLISHABLE_KEY } from '../supabase-materials.js';
import { syncRuns, worker } from './_orb-io.js';
import { readFileSync } from 'node:fs';
import { rankCatalogue } from '../shared/catalogue-rank.js';
import { PUBLIC_SNAPSHOTS } from '../public-catalogue-snapshot.mjs';
import { probe, stamp, SITE, cached, github, report, scan } from './_orb-io.js';

const names = {
  core: '8aPDF Core',
  site: 'Website frontend',
  vercel: 'Vercel hosting',
  db: 'Supabase database',
  storage: 'Supabase storage',
  pdf: 'PDF library',
  news: 'Announcements',
  day: 'Timetable & calendar',
  find: 'Search',
  admin: 'Admin panel',
  links: 'Short links',
  edu: 'EduSecure',
  image: 'Image2URL',
  git: 'GitHub repositories',
  jobs: 'Backup automation',
  drive: 'Google Drive backup',
  fallback: 'Static fallback',
  ai: 'Groq AI Guardian',
};
export const priority = { off: 0, ok: 1, warn: 2, bad: 3 };
export function node(id, metric, state = 'ok', p = {}) {
  return { id, name: names[id], metric, state, ms: p.ms, at: p.at || stamp(), rows: [], alerts: [] };
}
export function row(n, k, v, goal = 'Inventory', state = 'ok', ratio) {
  n.rows.push({ k, v, goal, state, ratio });
}
function gap(n, k, how) {
  row(n, k, 'Not connected', how, 'off');
}
function alert(n, state, text) {
  if (priority[state] > priority[n.state]) n.state = state;
  n.alerts.push({ state, text });
}
export function quota(n, k, v, max, unit = 'GB') {
  const ratio = v / max,
    state = ratio >= 0.9 ? 'bad' : ratio >= 0.7 ? 'warn' : 'ok';
  row(n, k, Number(v.toFixed(3)) + ' / ' + max + ' ' + unit, 'Below 70% · critical at 90%', state, ratio);
  if (state !== 'ok')
    alert(
      n,
      state,
      k +
        ' ' +
        Math.round(ratio * 100) +
        '% used. Limit hit hui toh requests ruk sakti hain. Check usage, pause bulk jobs and serve static files.',
    );
}
function service(id, p, valid, fix, metric) {
  const n = node(id, metric || p.ms + ' ms', 'ok', p);
  row(n, 'HTTP', p.code || 'No reply', '2xx', p.ok ? 'ok' : 'bad');
  row(n, 'Response time', p.ms + ' ms', 'Under 2 s', !p.ok ? 'bad' : p.ms >= 2000 ? 'warn' : 'ok');
  if (!p.ok || !valid) {
    n.metric = p.code ? 'HTTP ' + p.code : 'No reply';
    alert(n, 'bad', fix);
  } else if (p.ms >= 2000)
    alert(n, 'warn', 'Response slow hai. Users ko wait karna padega. Check function logs and retry.');
  return n;
}
function repository(n, label, p) {
  const c = p.body?.[0];
  if (!c) return gap(n, label, 'Check GitHub API limit or add HEALTH_GITHUB_TOKEN');
  row(n, label, c.sha.slice(0, 8), 'Latest main commit');
  row(n, label + ' time', c.commit.committer.date, 'GitHub UTC');
}
export function periods(source) {
  const array = source.match(/const timetable\s*=\s*(\[[\s\S]*?\])\s*;/)?.[1] || '';
  return [...array.matchAll(/\[([^\[\]]+)\]/g)].map(
    (m) => [...m[1].matchAll(/['"]([^'"]+)['"]/g)].filter((x) => x[1].trim()).length,
  );
}
function codeChecks(admin) {
  try {
    const uploader = readFileSync(new URL('../admin/client.js', import.meta.url), 'utf8');
    const build = JSON.parse(readFileSync(new URL('./_orb-build.json', import.meta.url), 'utf8'));
    const guard = build.edgeGuard && uploader.includes('[EGRESS_GUARD] Direct Supabase PDF upload blocked');
    row(
      admin,
      'Upload guard · source',
      guard ? 'Block present' : 'Review code',
      'Both upload paths',
      guard ? 'ok' : 'bad',
    );
    if (!guard)
      alert(
        admin,
        'bad',
        'Upload block missing. Storage use badh sakta hai. Pause admin uploads and restore both guards.',
      );
    const publicCode = [
      uploader,
      readFileSync(new URL('../features/app-core.js', import.meta.url), 'utf8'),
      readFileSync(new URL('../features/orb.js', import.meta.url), 'utf8'),
    ].join('\n');
    const leak = /(?:gsk_|sb_secret_|ghp_|github_pat_)[\w-]{20,}|BEGIN (?:RSA )?PRIVATE KEY/.test(publicCode);
    row(
      admin,
      'Client secret patterns',
      leak ? 'Match found' : 'No match',
      'Admin, home & health sources',
      leak ? 'bad' : 'ok',
    );
    if (leak)
      alert(admin, 'bad', 'Possible key in public JS. Revoke that key, remove it from code and redeploy.');
  } catch {
    gap(admin, 'Source checks', 'Verify function includeFiles');
  }
}
function usage(db, vercel) {
  let u = {};
  try {
    u = JSON.parse(process.env.HEALTH_USAGE_JSON || '{}');
  } catch {}
  const age = Date.now() - Date.parse(u.at);
  const fresh = age >= 0 && age < 86400000;
  for (const [n, key, name, max] of [
    [db, 'egressGB', 'Uncached egress', 5],
    [db, 'cachedGB', 'Cached egress', 5],
    [vercel, 'transferGB', 'Data transfer', 100],
    [vercel, 'invocations', 'Function calls', 1000000],
  ]) {
    const value = u[key];
    if (!fresh || !Number.isFinite(value) || value < 0) {
      gap(n, name, 'Supply fresh HEALTH_USAGE_JSON from Usage');
      continue;
    }
    quota(n, name, value, max, key === 'invocations' ? 'calls' : 'GB');
    if (key === 'egressGB')
      row(
        n,
        'Personal 5.5 GB reference',
        Math.round((value / 5.5) * 100) + '%',
        'Provider limit applies first',
      );
    const days = (Date.parse(u.at) - Date.parse(u.previous?.at)) / 86400000;
    if (days >= 0.25 && Number.isFinite(u.previous[key]) && value > u.previous[key] && value < max) {
      const left = ((max - value) * days) / (value - u.previous[key]);
      row(
        n,
        name + ' runway',
        left.toFixed(1) + ' days',
        'Linear estimate from two readings',
        left < 3 ? 'warn' : 'ok',
      );
      if (left < 3)
        alert(
          n,
          'warn',
          name + ' limit may arrive within three days. Check the reset date and reduce repeat requests.',
        );
    }
  }
  for (const [n, key] of [
    [db, 'supabaseReset'],
    [vercel, 'vercelReset'],
  ]) {
    if (fresh) row(n, 'Usage reading', u.at, 'Under 24h');
    if (fresh && Date.parse(u[key]) > Date.now()) row(n, 'Cycle reset', u[key], 'Provider date');
    else gap(n, 'Cycle reset', 'Add reset date from Billing');
  }
}
export async function collect(data, auth, isPublic = false) {
  const published = Number.isInteger(data.published) && Number.isInteger(data.publications);
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const check = (path, mode = 'json', ttl = 240) => cached(path, ttl, () => probe(SITE + path, mode));
  const [home, mat, ann, calendar, adminPage, short, staticM, staticA, main, auto, runs, siteRuns, deploy] =
    await Promise.all([
      check('/', 'head'),
      check('/api/materials?limit=1'),
      check('/api/announcements?limit=1'),
      check('/api/school-calendar?from=' + today + '&to=' + today),
      check('/admin', 'head'),
      cached('short', 600, () =>
        probe('https://xudhjwojgxblbsebkzso.supabase.co/functions/v1/apdf_short_links', 'json', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'check', slug: 'health' }),
        }),
      ),
      check('/data/public-materials-index.json', 'json', 1800),
      check('/data/public-announcements-index.json', 'head', 1800),
      github('The-8aPDF/commits?sha=main&per_page=1', true),
      github('8apdf-automation/commits?per_page=1'),
      syncRuns(),
      github('The-8aPDF/actions/runs?branch=main&event=push&per_page=10', true),
      !isPublic && process.env.HEALTH_VERCEL_TOKEN
        ? cached(
            'production',
            600,
            () =>
              probe(
                'https://api.vercel.com/v6/deployments?projectId=' +
                  encodeURIComponent(process.env.VERCEL_PROJECT_ID) +
                  '&teamId=' +
                  encodeURIComponent(process.env.VERCEL_TEAM_ID) +
                  '&target=production&limit=1',
                'json',
                { headers: { Authorization: 'Bearer ' + process.env.HEALTH_VERCEL_TOKEN } },
              ),
            false,
          )
        : null,
    ]);
  const catalog = Array.isArray(staticM.body?.items) ? staticM.body.items : [];
  const history = runs.body?.workflow_runs || [],
    last = history.find((r) => r.status === 'completed' && r.conclusion !== 'cancelled');
  const [audit, counts, automation] = await Promise.all([scan(catalog), report(last), worker()]);
  const site = service(
    'site',
    home,
    home.type?.includes('text/html'),
    'Homepage nahi khul raha. Check the domain and latest production deployment.',
  );
  row(site, 'Homepage HEAD', home.ms + ' ms', 'Under 2 s', home.ms >= 2000 ? 'warn' : 'ok');
  gap(site, 'Homepage LCP / INP / CLS', 'Connect real visitor Web Vitals');
  const vercel = service(
    'vercel',
    home,
    /vercel/i.test(home.server),
    'Vercel edge not confirmed. Check DNS and production aliases.',
    home.server,
  );
  const dep = deploy?.body?.deployments?.[0];
  if (dep) {
    row(vercel, 'Deployment', dep.state, 'READY', dep.state === 'READY' ? 'ok' : 'warn');
    if (dep.state !== 'READY')
      alert(vercel, 'warn', 'Latest build ready nahi hai. Inspect Vercel build logs before promotion.');
    row(vercel, 'Deployed at', new Date(dep.created).toISOString(), 'Vercel UTC');
    if (dep.meta?.githubCommitSha)
      row(vercel, 'Production commit', dep.meta.githubCommitSha.slice(0, 8), 'Git SHA');
  } else gap(vercel, 'Build history', 'Add a scoped HEALTH_VERCEL_TOKEN');
  if (staticM.body?.generatedAt)
    row(vercel, 'Live build index time', staticM.body.generatedAt, 'Build-time snapshot');
  if (process.env.VERCEL_GIT_COMMIT_SHA)
    row(
      vercel,
      'Serving health build',
      process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 8),
      process.env.VERCEL_ENV,
    );
  let db, storage;
  if (isPublic) {
    db = service('db', auth, published, 'Public catalogue query unavailable. Check again shortly.');
    if (published) {
      row(db, 'Published PDFs', data.published);
      row(db, 'Published notices', data.publications);
    }
    const health = await cached('storage-status', 240, () =>
      probe(SUPABASE_PROJECT_URL + '/storage/v1/status', 'head', {
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      }),
    );
    storage = service('storage', health, health.ok, 'Storage service unavailable.');
    row(storage, 'Scope', 'Service status', 'No files downloaded');
  } else {
    db = node('db', auth.ms == null ? 'Connected' : auth.ms + ' ms', 'ok', auth);
    row(db, 'Owner query', 'Connected', 'Live session + RPC');
    quota(db, 'Database', data.bytes / 1e6, 500, 'MB');
    row(db, 'Open connections', data.connections, 'Observed across database');
    usage(db, vercel);
    for (const [k, v] of Object.entries(data.rows)) row(db, k, v, 'Table rows');
    storage = node('storage', (data.storage / 1e6).toFixed(1) + ' MB', 'ok', auth);
    quota(storage, 'Objects', data.storage / 1e9, 1);
    row(storage, 'Stored files', data.objects, 'Metadata only');
    row(storage, 'Storage downloads', 'Skipped', 'Egress protection');
  }
  const pdf = service(
    'pdf',
    mat,
    mat.body?.success && mat.body?.data?.length,
    'Library API failed. Students may see an empty list. Check materials and RLS.',
    published ? data.published + ' live' : undefined,
  );
  for (const [k, v] of Object.entries({
    ...(!isPublic && { 'Active PDFs': data.total, Drafts: data.drafts }),
    Published: data.published,
    'Missing URL': data.missing,
  }))
    if (published)
      row(pdf, k, v, k === 'Missing URL' ? 'Zero' : 'Inventory', k === 'Missing URL' && v ? 'bad' : 'ok');
  if (data.missing) alert(pdf, 'bad', 'Published PDFs have no link. Add a reviewed URL in Admin.');
  for (const [key, label] of Object.entries({
    edu: 'EduSecure',
    static: 'Vercel static',
    image: 'Image2URL',
    supabase: 'Supabase',
    other: 'Other',
  }))
    if (published) row(pdf, label, data.hosts?.[key] || 0, 'Published files');
  const tested = audit.entries.filter((x) => x.state);
  if (!catalog.length) gap(pdf, 'Link scan', 'Restore the hosted catalogue');
  if (published && catalog.length !== data.published)
    alert(pdf, 'warn', 'Link scan covers the deployed index only. Rebuild to include current publications.');
  row(
    pdf,
    'HEAD coverage',
    tested.length + ' / ' + audit.entries.length,
    'Unique eligible links · rolling 24h',
  );
  row(pdf, 'Excluded links', audit.skipped, 'Storage and unapproved URLs');
  const broken = tested.filter((x) => x.state === 'bad'),
    unsure = tested.filter((x) => x.state === 'warn');
  row(pdf, 'Confirmed missing', broken.length, 'Zero · HTTP 404/410', broken.length ? 'bad' : 'ok');
  row(
    pdf,
    'Inconclusive',
    unsure.length,
    'Zero · timeout, redirect or wrong type',
    unsure.length ? 'warn' : 'ok',
  );
  if (broken.length || unsure.length)
    alert(
      pdf,
      broken.length ? 'bad' : 'warn',
      'Some links need review. Check the listed titles in Admin before replacing a URL.',
    );
  for (const x of [...broken, ...unsure]) row(pdf, x.title, x.code || 'Timeout', 'PDF headers', x.state);
  const hosts = ['edu', 'image'].map((id) => {
    const group = audit.entries.filter((x) => x.host === id),
      seen = group.filter((x) => x.state).sort((a, b) => b.at.localeCompare(a.at));
    const n = node(id, seen.length + ' / ' + group.length, seen.length ? 'ok' : 'off', seen[0]);
    row(n, 'Scope', 'Header sample', 'Latest checked link · not full availability');
    row(n, 'Header checks', seen.length, 'Of ' + group.length + ' deployed links');
    if (!seen.length) gap(n, 'Host status', 'Wait for eligible URLs and next batch');
    for (const x of seen.filter((x) => x.state !== 'ok'))
      row(n, x.title, x.code || 'No reply', '2xx PDF', x.state);
    if (seen.some((x) => x.state !== 'ok'))
      alert(
        n,
        seen.some((x) => x.state === 'bad') ? 'bad' : 'warn',
        'PDF header check failed. Open the file manually and verify the host.',
      );
    return n;
  });
  const news = service(
    'news',
    ann,
    ann.body?.success && ann.body?.data?.length,
    'Announcements feed unavailable. Check publishing status and API logs.',
    published ? data.publications + ' live' : undefined,
  );
  if (!isPublic) row(news, 'All notices', data.rows.announcements);
  if (published) row(news, 'Published', data.publications);
  if (data.latest) row(news, 'Latest published', data.latest, 'Newest insert');
  row(
    news,
    'API delivery',
    ann.body?.data?.length ? 'Received' : 'Empty',
    'One record',
    ann.body?.data?.length ? 'ok' : 'warn',
  );
  gap(news, 'Push receipts', 'Connect push delivery counts');
  const days = periods(readFileSync(new URL('../features/app-core.js', import.meta.url), 'utf8'));
  const day = service(
    'day',
    calendar,
    calendar.body?.today?.date === today,
    'Calendar mismatch. Verify today in the school calendar.',
    days.filter((x) => x === 9).length + ' / 6 days',
  );
  for (let i = 0; i < 6; i++)
    row(day, 'Day ' + (i + 1), days[i] || 0, '9 slots incl. opening', days[i] === 9 ? 'ok' : 'bad');
  if (days.length !== 6 || days.some((x) => x !== 9))
    alert(day, 'bad', 'Timetable incomplete. Restore all six days in app-core.js.');
  if (calendar.body?.today)
    row(
      day,
      'Today',
      calendar.body.today.holiday ? 'Holiday' : 'Day ' + calendar.body.today.schoolDay,
      today,
    );
  const started = performance.now(),
    q = catalog.find((x) => x.title?.length > 5);
  const hit =
    q &&
    rankCatalogue(
      q.title,
      [],
      catalog.map((x) => ({ ...x, type: 'pdf' })),
      today,
    ).some((x) => x.id === q.id);
  const find = node('find', hit ? 'Match' : 'No match', q ? 'ok' : 'off', {
    ms: Math.round(performance.now() - started),
  });
  if (q && !hit)
    alert(find, 'warn', 'Search missed a real PDF title. Check catalogue ranking and title normalisation.');
  if (!q) gap(find, 'Test input', 'Restore deployed index');
  else row(find, 'Known title', hit ? 'Found' : 'Missed', 'Ranked in results', hit ? 'ok' : 'warn');
  const admin = service(
    'admin',
    adminPage,
    adminPage.type?.includes('text/html'),
    'Admin page unreachable. Check its rewrite and latest deployment.',
  );
  if (isPublic) row(admin, 'Health access', 'Public', 'Read-only status');
  else {
    row(admin, 'Health access', 'Owner verified', 'Enabled super-admin + live session');
    codeChecks(admin);
  }
  const links = service(
    'links',
    short,
    typeof short.body?.available === 'boolean',
    'Short link lookup failed. Check apdf_short_links Edge Function.',
    isPublic ? undefined : data.rows.short_links + ' links',
  );
  if (!isPublic) row(links, 'Saved links', data.rows.short_links);
  const git = node(
    'git',
    main.body?.[0]?.sha?.slice(0, 7) || 'No data',
    main.ok && auto.ok ? 'ok' : 'off',
    main,
  );
  repository(git, 'Website', main);
  repository(git, 'Automation', auto);
  const workflows = siteRuns.body?.workflow_runs || [];
  const latest = workflows[0]?.head_sha;
  if (!latest) gap(git, 'Website workflows', 'Check GitHub API access');
  for (const workflow of workflows.filter((w) => w.head_sha === latest)) {
    const failed = ['failure', 'timed_out', 'action_required', 'startup_failure'].includes(
      workflow.conclusion,
    );
    row(
      git,
      workflow.name,
      workflow.conclusion || workflow.status,
      'Website · ' + latest.slice(0, 7),
      failed ? 'bad' : workflow.conclusion === 'cancelled' ? 'off' : 'ok',
    );
    if (failed)
      alert(
        git,
        'bad',
        workflow.name + ' failed on ' + latest.slice(0, 7) + '. Check the failed step in GitHub Actions.',
      );
  }
  const jobs = node(
    'jobs',
    history.find((x) => x.status === 'in_progress')
      ? 'Running'
      : history[0]?.status?.replace('_', ' ') || 'No data',
    history.length ? 'ok' : 'off',
    runs,
  );
  if (last)
    row(
      jobs,
      'Last completed sync',
      last.conclusion,
      'Workflow result only',
      last.conclusion === 'success' ? 'ok' : 'bad',
    );
  if (automation.jobs?.some((j) => j.status === 'failure'))
    alert(jobs, 'bad', 'A GitHub job failed. Open Automation to inspect the step.');
  if (history.length && !last)
    alert(jobs, 'warn', 'No completed run in recent history. Check the worker queue.');
  if (!history.length) gap(jobs, 'Library Sync', 'Check GitHub rate limit or token');
  if (last && last.conclusion !== 'success')
    alert(jobs, 'bad', 'Library Sync failed. New files may be missing. Open the failed run before retrying.');
  if (last && Date.now() - Date.parse(last.updated_at) > 48 * 36e5)
    alert(jobs, 'warn', 'No completed sync in two days. Check the worker queue.');
  for (const r of history)
    row(
      jobs,
      r.updated_at,
      r.conclusion || r.status,
      'Library Sync · ' + r.run_number,
      r.conclusion === 'failure' ? 'bad' : r.conclusion === 'cancelled' ? 'off' : 'ok',
    );
  const drive = node(
    'drive',
    counts?.drive_records_checked ? counts.drive_records_checked + ' checked' : 'No report',
    counts?.drive_records_checked ? 'ok' : 'off',
    { at: last?.updated_at },
  );
  if (counts) {
    row(drive, 'Verified report', 'Sync #' + last.run_number, 'Matches GitHub artifact digest');
    row(drive, 'Report time', last.updated_at, 'Run totals, not unique files');
    if (!process.env.HEALTH_GITHUB_TOKEN)
      gap(drive, 'Automatic report updates', 'Add HEALTH_GITHUB_TOKEN for future runs');
    for (const [k, v] of Object.entries(counts))
      row(
        drive,
        k.replace('drive_', '').replaceAll('_', ' '),
        v,
        'Last sync report',
        /guard_stops|failed|unverified/.test(k) && v ? 'warn' : 'ok',
      );
    if (counts.drive_guard_stops || counts.drive_version_unverified || counts.drive_backup_failed)
      alert(
        drive,
        'warn',
        'Backup report has failures or unverified versions. Check privacy holds and Drive metadata. Bulk download mat karo.',
      );
    if (counts.drive_backed_up && last.conclusion === 'success' && !counts.drive_backup_failed)
      row(drive, 'Successful copy run', last.updated_at, 'Sync completion');
    else gap(drive, 'Last successful copy', 'No confirmed clean copy in this report');
  } else gap(drive, 'Drive counts', 'Add HEALTH_GITHUB_TOKEN with Actions read for sync-counts');
  gap(drive, 'Privacy queue / repeated downloads', 'Publish separate count-only audit results');
  gap(drive, 'Database export', 'Connect an export receipt. Drive PDF counts cannot verify SQL backups.');
  const fallback = service(
    'fallback',
    staticM,
    catalog.length &&
      staticA.ok &&
      PUBLIC_SNAPSHOTS.materials.items.length &&
      PUBLIC_SNAPSHOTS.announcements.items.length,
    'Emergency indexes missing. Rebuild the public snapshots before an outage.',
    catalog.length + ' PDFs',
  );
  for (const [label, source, count] of [
    ['Deployed PDFs', staticM.body, data.published],
    ['Emergency PDFs', PUBLIC_SNAPSHOTS.materials, data.published],
    ['Emergency notices', PUBLIC_SNAPSHOTS.announcements, data.publications],
  ]) {
    const old =
      !source?.generatedAt ||
      (label.includes('PDFs') && Date.parse(data.revision) > Date.parse(source.generatedAt)) ||
      Date.now() - Date.parse(source.generatedAt) > 7 * 86400000 ||
      (published && source.items?.length !== count) ||
      source.stale;
    row(
      fallback,
      label,
      source?.generatedAt || 'Unavailable',
      published ? count + ' expected · under 7 days' : 'Under 7 days',
      old ? 'warn' : 'ok',
    );
    if (old)
      alert(
        fallback,
        'warn',
        label +
          ' may be stale. During an outage users could miss updates. Regenerate and verify the public index.',
      );
  }
  row(fallback, 'Notice snapshot', staticA.code || 'No reply', 'HTTP 200', staticA.ok ? 'ok' : 'bad');
  return {
    nodes: [
      site,
      vercel,
      db,
      storage,
      pdf,
      news,
      day,
      find,
      admin,
      links,
      ...hosts,
      git,
      jobs,
      drive,
      fallback,
    ],
    automation,
    recent: (data.recent || []).map(({ title, at_time }) => ({ title, at_time })),
    at: stamp(),
  };
}
