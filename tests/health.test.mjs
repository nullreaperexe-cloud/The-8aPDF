import assert from 'node:assert/strict';
import test from 'node:test';
import calendar from '../api/school-calendar.js';
import { aggregate, intent, summarize } from '../api/_health.js';
import { hostOf, scan } from '../api/_orb-io.js';
import { quota, node, row, periods } from '../api/_orb-checks.js';
import { readFileSync } from 'node:fs';

function response() {
  return {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
      return this;
    },
    status(n) {
      this.code = n;
      return this;
    },
    json(v) {
      this.body = v;
      return this;
    },
  };
}
test('invalid owner credentials cannot open private snapshots or fall back to public data', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls++;
    assert.ok(String(url).endsWith('/rpc/orb_health_metrics'));
    return new Response('denied', { status: 403 });
  });
  for (const method of ['GET', 'POST']) {
    for (const authorization of ['invalid', 'Bearer ' + 'x'.repeat(64)]) {
      const res = response();
      await calendar(
        { method, headers: { authorization }, query: { __orb: 'health' }, body: { question: 'health' } },
        res,
      );
      assert.equal(res.code, authorization === 'invalid' ? 401 : 403);
      assert.deepEqual(Object.keys(res.body), ['error']);
      assert.match(res.headers['Cache-Control'], /no-store/);
    }
  }
  assert.equal(calls, 2);
  const res = response();
  await calendar(
    { method: 'GET', headers: {}, query: { date: '2026-11-03', from: '2026-11-03', to: '2026-11-03' } },
    res,
  );
  assert.equal(res.body.today.schoolDay, 6);
});
test('real timetable has six complete days', () => {
  assert.deepEqual(periods(readFileSync('features/app-core.js', 'utf8')), [9, 9, 9, 9, 9, 9]);
});
test('70 and 90 percent boundaries, partial score and a critical incident', () => {
  for (const [value, state] of [
    [69, 'ok'],
    [70, 'warn'],
    [89, 'warn'],
    [90, 'bad'],
  ]) {
    const a = node('vercel', '');
    quota(a, 'Transfer', value, 100);
    assert.equal(a.state, state);
    assert.equal(a.alerts.length, Number(value >= 70));
  }
  const result = summarize([node('site', 'ok'), node('db', 'lost', 'bad'), node('ai', 'offline', 'off')]);
  assert.equal(result.score, 50);
  assert.equal(result.observed, 2);
  assert.equal(result.core.state, 'bad');
  assert.equal(summarize([node('ai', 'offline', 'off')]).score, null);
});
test('only approved HTTPS hosts, no credentials, no storage, no redirects, no GET', async (t) => {
  for (const url of [
    'http://www.image2url.com/test',
    'https://www.image2url.com.example.org/',
    'https://u@edusecure.org/ManavMangal88/a',
    'https://www.8apdf.me/api/health',
    'https://example.supabase.co/storage/v1/object/public/a',
  ])
    assert.equal(hostOf(url), undefined);
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(opts.method, 'HEAD');
    assert.equal(opts.redirect, 'manual');
    calls++;
    return new Response(null, { status: calls === 1 ? 404 : 302 });
  });
  const items = Array.from({ length: 16 }, (_, i) => ({
    title: 'test',
    pdf_url: 'https://www.image2url.com/' + i,
  }));
  const result = await scan(items);
  await scan(items);
  assert.equal(calls, 8);
  assert.equal(result.entries[0].state, 'bad');
  assert.equal(result.entries[1].state, 'warn');
});
test('no free text, PDF title or URL can enter the model context', () => {
  const pdf = node('pdf', 'private');
  row(pdf, 'private.pdf', 'private');
  row(pdf, 'Private title', 404);
  const payload = JSON.stringify([aggregate([pdf]), intent('private email@example.com PDFs')]);
  assert.doesNotMatch(payload, /private|email|404/i);
  assert.match(payload, /pdf/);
});
test('isolated owner flow handles an outage, untrusted model output and private titles', async (t) => {
  const prev = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'offline-test';
  t.after(() => {
    if (prev === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = prev;
  });
  let prompt = '',
    requests = 0;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const path = new URL(url).pathname;
    if (path.endsWith('orb_health_metrics')) {
      requests++;
      return Response.json({
        rows: { short_links: 0, announcements: 1 },
        total: 0,
        drafts: 0,
        missing: 0,
        published: 0,
        publications: 1,
        objects: 0,
        storage: 0,
        bytes: 1,
        connections: 1,
        latest: 'Private notice',
      });
    }
    if (path.endsWith('/chat/completions')) {
      prompt = opts.body;
      return Response.json({
        choices: [{ message: { content: JSON.stringify({ order: ['site', 'made up 55555'] }) } }],
      });
    }
    return new Response(null, { status: 503 });
  });
  const invoke = async (method, body) => {
    const res = response();
    await calendar(
      { method, query: { __orb: 'health' }, headers: { authorization: 'Bearer ' + 'a'.repeat(64) }, body },
      res,
    );
    assert.equal(res.code, 200);
    return res.body;
  };
  const x = await invoke('POST', { question: 'overall health text that must stay private' });
  assert.doesNotMatch(prompt, /Private notice|stay private|offline-test/);
  assert.match(prompt, /site/);
  assert.match(x.message, /Homepage/);
  assert.doesNotMatch(x.message, /55555/);
  delete process.env.GROQ_API_KEY;
  const snapshot = await invoke('GET');
  assert.equal(snapshot.nodes.length, 18);
  assert.equal(snapshot.nodes[0].state, 'bad');
  assert.equal(snapshot.nodes.at(-1).state, 'off');
  assert.match(snapshot.message, /offline/);
  assert.equal(requests, 2);
});
test('public read and chat never use owner RPC, billing or drafts, even after an owner read', async (t) => {
  let reads = 0;
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    requests.push(url);
    if (url.endsWith('/rpc/orb_published_metrics')) {
      reads++;
      assert.equal(opts.headers.Authorization, undefined);
      return Response.json({
        published: 5,
        publications: 3,
        drafts: 91234,
        rows: { admin_users: 91234 },
        recent: [{ title: 'Published', at_time: '2026-12-01', private: 'secret-field' }],
      });
    }
    return new Response(null, { status: 503 });
  });
  for (const method of ['GET', 'POST']) {
    const res = response();
    await calendar({ method, headers: {}, query: { __orb: 'health' }, body: { question: 'status' } }, res);
    assert.equal(res.code, 200);
    if (method === 'GET') {
      assert.equal(res.body.nodes.length, 18);
      assert.equal(res.body.recent[0].title, 'Published');
      assert.equal(res.body.nodes.find((n) => n.id === 'db').state, 'ok');
    } else assert.ok(res.body.message);
    assert.doesNotMatch(
      JSON.stringify(res.body),
      /private notice|drafts|admin_users|secret-field|91234|owner verified|function calls/i,
    );
  }
  assert.equal(reads, 1);
  assert(!requests.some((x) => x.endsWith('orb_health_metrics')));
});
