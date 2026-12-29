// Offline browser regression. Route interception exists only in this test process.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { node } from '../api/_orb-checks.js';
import { summarize } from '../api/_health.js';
const ids = 'site vercel db storage pdf news day find admin links edu image git jobs drive fallback ai'.split(
  ' ',
);
const data = process.env.ORB_REPLAY
  ? JSON.parse(readFileSync(process.env.ORB_REPLAY))
  : { recent: [], nodes: ids.map((id) => node(id, 'Test', 'ok')), at: new Date().toISOString() };
if (data.nodes.length === 16) data.nodes.push(node('ai', 'Offline', 'off'));
function snapshot() {
  const { core, score, observed } = summarize(data.nodes);
  return { ...data, score, observed, nodes: [core, ...data.nodes], message: 'AI Guardian offline.' };
}
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || undefined,
});
const errors = [];
try {
  for (const width of [1440, 390, 320, 768, 1024]) {
    const page = await browser.newPage({
      viewport: { width, height: width > 900 ? 920 : 844 },
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
      hasTouch: width < 800,
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/health') return route.fulfill({ json: snapshot() });
      if (url.pathname === '/auth/v1/token')
        return route.fulfill({ json: { access_token: 'local-test-only', expires_in: 500 } });
      const path = url.pathname === '/health' ? 'health.html' : url.pathname.slice(1);
      try {
        return await route.fulfill({
          body: readFileSync(path),
          contentType: path.endsWith('.js')
            ? 'text/javascript'
            : path.endsWith('css')
              ? 'text/css'
              : path.endsWith('.woff2')
                ? 'font/woff2'
                : 'text/html',
        });
      } catch {
        return route.abort();
      }
    });
    const shot = async (name) => {
      if (process.env.ORB_SHOTS)
        await page.screenshot({ path: process.env.ORB_SHOTS + '/' + name + width + '.png' });
    };
    await page.goto('https://health.invalid/health');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1450);
    await shot('gate');
    assert.equal(await page.locator('.pin').count(), 0);
    await page.fill('#email', 'owner@example.invalid');
    await page.fill('#password', 'only-local');
    await page.click('#signin .primary');
    await page.waitForSelector('.pin', { timeout: 4000 });
    await page.waitForTimeout(2000);
    await shot('map');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const pins = page.locator('.pin');
    assert.equal(await pins.count(), 18);
    const overlaps = await pins.evaluateAll((items) =>
      items.flatMap((e, i) => {
        const a = e.getBoundingClientRect();
        return items
          .slice(i + 1)
          .filter((f) => {
            const b = f.getBoundingClientRect();
            return (
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
            );
          })
          .map((f) => e.innerText + ' / ' + f.innerText);
      }),
    );
    console.log(width, 'overlaps', overlaps);
    assert.deepEqual(overlaps, []);
    if (width === 390 || width === 1440) {
      if (width < 900) await page.click('#drawer');
      await page.click('#motion');
      if (width < 900) await page.click('#drawerClose');
      for (let i = 0; i < 18; i++) {
        const pin = pins.nth(i),
          title = (await pin.getAttribute('aria-label')).split(' · ')[0];
        if (width < 500) await pin.tap({ timeout: 2500 });
        else await pin.click({ timeout: 2500 });
        assert.equal(await page.textContent('#detailTitle'), title);
        if (i === 1) await shot('sheet');
        await page.keyboard.press('Escape');
      }
      await page.click('#plus');
      await page.click('#fit');
      if (width < 900) await page.click('#drawer');
      await page.click('[data-view="automation"]');
      await shot('worker');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      for (const section of [
        'library',
        'issues',
        'infra',
        'security',
        'events',
        'backups',
        'systems',
        'map',
      ]) {
        if (width < 900) await page.click('#drawer');
        await page.click('[data-view="' + section + '"]');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
      await page.click('#ask');
      await page.fill('.compose input', 'website');
      await page.click('.compose button');
      await page.waitForSelector('.messages .question');
      await page.keyboard.press('Escape');
    }
    if (width === 320) {
      assert.equal(await page.locator('#motion').getAttribute('aria-label'), 'Resume animation');
      const n = data.nodes[0],
        old = { ...n };
      n.state = 'bad';
      n.alerts = [{ state: 'bad', text: 'Synthetic failure' }];
      await page.click('#refresh');
      await page
        .getByText(/Synthetic failure/)
        .first()
        .waitFor({ timeout: 2500 });
      assert.equal((await page.locator('.pin.bad').count()) >= 1, true);
      Object.assign(n, old);
      await page.click('#refresh');
      await page.click('#drawer');
      await page.click('[data-view="events"]');
      await page
        .getByText(/Recovered/)
        .first()
        .waitFor({ timeout: 2500 });
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
