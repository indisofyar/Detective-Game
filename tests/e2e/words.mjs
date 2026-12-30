// Drags words around the notebook with a mouse and with a finger, on a phone held
// both ways, and saves screenshots to test-results/. Run against a built preview:
//
//   npm run build && npx vite preview --port 4173 &
//   node tests/e2e/words.mjs http://localhost:4173/ [computer|upright|sideways]

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { drawLightsLessOften } from './lights.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] ?? 'http://localhost:4173/';
const only = process.argv[3]; // computer, upright or sideways
const out = 'test-results';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

const screens = {
  computer: { viewport: { width: 1280, height: 720 } },
  upright: { viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  sideways: { viewport: { width: 874, height: 402 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
};

for (const [name, options] of Object.entries(screens)) {
  if (only && only !== name) continue;
  const page = await browser.newPage(options);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await drawLightsLessOften(page, 4000);
  await page.goto(`${url}?scene=owlgilvy&words=all`);
  await page.waitForFunction(() => window.__game);
  // Click through her opening lines, until the player can act.
  await page.waitForFunction(() => {
    const line = [...document.querySelectorAll('.say, .title-card, .text-card')].find((e) => e.offsetParent !== null);
    line?.click();
    window.__idle = line || window.__game.busy ? 0 : (window.__idle ?? 0) + 1;
    return window.__idle > 8;
  }, null, { polling: 80 });
  await page.evaluate(() => {
    const { state } = window.__game;
    state.words = ['bea', 'starlight-mall', 'la-dolce-notte', 'camera', 'suffolk-st'];
    state.photos.push('checklist');
    window.__case = () => { document.querySelector('.notebook')?.remove(); window.__game.busy = false; window.__game.notebook.openAt('cases'); void window.__game.notebook.open(); };
    window.__case();
  });

  const touch = !!options.hasTouch;
  const cdp = await page.context().newCDPSession(page);
  const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const down = async (x, y) => { if (touch) await finger('touchStart', x, y); else { await page.mouse.move(x, y); await page.mouse.down(); } };
  const move = (x, y) => (touch ? finger('touchMove', x, y) : page.mouse.move(x, y));
  const up = () => (touch ? finger('touchEnd') : page.mouse.up());
  const tap = (l) => (touch ? l.tap() : l.click());
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const drag = async (from, to, { hold = 0, shot } = {}) => {
    const a = await mid(from);
    const b = Array.isArray(to) ? to : await mid(to);
    await down(...a);
    if (hold) await page.waitForTimeout(hold);
    for (let i = 1; i <= 10; i++) { await move(a[0] + ((b[0] - a[0]) * i) / 10, a[1] + ((b[1] - a[1]) * i) / 10); await page.waitForTimeout(16); }
    if (shot) {
      // The word is under the finger, whichever way the phone is held.
      const g = await mid(page.locator('.word-ghost'));
      assert.ok(Math.hypot(g[0] - b[0], g[1] - b[1]) < 4, `${name}: the word is at ${g}, the finger at ${b}`);
      await page.screenshot({ path: `${out}/words-${name}-${shot}.png` });
    }
    await up();
    await soon(async () => !(await page.locator('.word-ghost').count()), 'the word is still in hand');
  };
  const chip = (t) => page.locator('.chips.pick .chip', { hasText: new RegExp(`^${t}$`) });
  const blank = (id) => page.locator(`[data-blank="${id}"]`);
  // Drawing the room holds the page up now and then, so what happened may take a moment to show.
  const soon = async (check, what) => {
    for (let i = 0; i < 30; i++) { if (await check()) return; await page.waitForTimeout(100); }
    assert.fail(`${name}: ${what}`);
  };
  const reads = async (...want) => {
    let got;
    await soon(async () => (got = (await page.locator('[data-blank]').allTextContents()).map((t) => t.trim())).join() === want.join(), 'wrong words').catch(() => assert.deepEqual(got, want, name));
    await page.waitForTimeout(150);
    assert.deepEqual((await page.locator('[data-blank]').allTextContents()).map((t) => t.trim()), want, name);
  };

  await tap(page.getByRole('button', { name: 'Where am I meant to be?' }));
  await drag(chip('Starlight Mall'), blank('where'));
  await reads('', 'Starlight Mall', '', '');
  await drag(chip('La Dolce Notte'), blank('mall'));
  await tap(chip('Bea')); // tapping still fills the first empty blank
  await reads('Bea', 'Starlight Mall', 'La Dolce Notte', '');
  await drag(blank('where'), blank('mall'), { shot: 'swap' });
  await reads('Bea', 'La Dolce Notte', 'Starlight Mall', '');
  await drag(blank('who'), blank('bus')); // into an empty blank
  await reads('', 'La Dolce Notte', 'Starlight Mall', 'Bea');
  await drag(chip('Suffolk St'), blank('bus')); // over a word
  await reads('', 'La Dolce Notte', 'Starlight Mall', 'Suffolk St');
  await drag(blank('mall'), chip('my camera')); // off the sentence
  await reads('', 'La Dolce Notte', '', 'Suffolk St');
  await drag(chip('Bea'), page.locator('.case-page h2')); // onto nothing
  await reads('', 'La Dolce Notte', '', 'Suffolk St');
  await drag(chip('Bea'), blank('who'), { hold: 400 });
  await drag(chip('Starlight Mall'), blank('mall'));
  await reads('Bea', 'La Dolce Notte', 'Starlight Mall', 'Suffolk St');
  await page.screenshot({ path: `${out}/words-${name}-done.png` });
  assert.ok(await page.getByRole('button', { name: 'Check it' }).isEnabled());

  // A page long enough to scroll: a swipe scrolls it, and a word rested on lifts.
  await page.evaluate(async () => {
    const { state } = window.__game;
    state.words = ['bea', 'ottavio', 'la-dolce-notte', 'starlight-mall', 'suffolk-st', 'under-table', 'smoothies', 'closet', 'camera', 'bea-text', 'model-boat', 'painting-files', 'repair-ticket', 'singing-toaster', 'boarding-pass', 'm-key', 'secret-room', 'all-guests-out', 'odd-footprints', 'case-smashed'];
    window.__case();
  });
  await tap(page.getByRole('tab', { name: 'Photos' }));
  await tap(page.locator('.photo-link').first());
  const top = () => page.evaluate(() => document.querySelector('.nb-body').scrollTop);
  const room = await page.evaluate(() => { const b = document.querySelector('.nb-body'); return b.scrollHeight - b.clientHeight; });
  console.log(name, 'photo page can scroll', room);
  if (touch) {
    assert.ok(room > 40);
    // Headless Chromium doesn't scroll from some spots of a turned page, with or without words on them.
    const c = page.locator('.chips.pick .chip').first();
    const [x, y] = await mid(c);
    await drag(c, name === 'upright' ? [x + 90, y] : [x, y - 90]);
    await soon(async () => (await top()) > 20, 'a swipe didn\'t scroll');
    await reads('', '', '');
    await page.evaluate(() => (document.querySelector('.nb-body').scrollTop = 0));
  }
  await drag(chip('Ottavio'), blank('a'), { hold: 260, shot: 'photo' });
  await reads('Ottavio', '', '');
  assert.equal(await top(), 0);
  if (room > 40) {
    // Held at the end of the page, it scrolls there with the word still in hand.
    const from = await mid(chip('Ottavio'));
    const r = await page.locator('.nb-body').boundingBox();
    const end = name === 'upright' ? [r.x + 6, from[1]] : [from[0], r.y + r.height - 6];
    await down(...from);
    await page.waitForTimeout(260);
    await move(from[0] + (end[0] - from[0]) / 2, from[1] + (end[1] - from[1]) / 2);
    await move(...end);
    await soon(async () => (await top()) > 20, 'the page didn\'t scroll at its edge');
    await up();
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log(`${name}: ok`);
}
await browser.close();
