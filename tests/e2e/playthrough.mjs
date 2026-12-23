// Plays the whole slice in a real browser, start to finish, by tapping
// things in the room the way a player would, and saves screenshots to
// test-results/. Run against a built preview:
//
//   npm run build && npx vite preview --port 4173 &
//   node tests/e2e/playthrough.mjs http://localhost:4173/
//
// It finds things to tap through window.__game (set in src/main.ts).

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { drawLightsLessOften } from './lights.mjs';

// Playwright is not a project dependency (it's big). Install it once with
// `npm i -g playwright && npx playwright install chromium` if you don't have it.
const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
/** Optional: `restaurant` or `mall` plays just that half (they can run side by side). */
const part = process.argv[3] ?? 'all';
const out = 'test-results';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await drawLightsLessOften(page);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
/** True if any element matching the comma-separated selectors is on screen. */
const visible = (sel) =>
  page
    .locator(sel.split(',').map((s) => `${s.trim()}:visible`).join(','))
    .count()
    .then((n) => n > 0)
    .catch(() => false);
const fail = (msg) => {
  throw new Error(msg);
};

/** Taps through captions, photos and title cards until the game wants input. */
async function advance(max = 80) {
  for (let i = 0; i < max; i++) {
    await page.waitForTimeout(120);
    if (await visible('.say')) {
      await page.locator('.say').click({ timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(60);
      if (await visible('.say')) await page.locator('.say').click({ timeout: 1000 }).catch(() => {}); // finish typing, then next
      continue;
    }
    if (await visible('.choice-layer')) return; // waiting for a pick
    if (await visible('.photo-layer, .reel, .title-card, .text-card')) {
      await page.locator('.photo-layer:visible, .reel:visible, .title-card:visible, .text-card:visible').first().click({ force: true, timeout: 1000 }).catch(() => {});
      continue;
    }
    if (await visible('.clock-card')) continue; // the clock runs by itself
    await page.waitForTimeout(400);
    if (await visible('.say, .photo-layer, .reel, .title-card, .text-card, .clock-card')) continue;
    // Idle means the player can act: free to walk, or a talk/notebook is waiting for a choice.
    const waiting = await page.evaluate(() => !window.__game?.busy);
    if (waiting || (await visible('.talk-tray, .notebook, .end-screen'))) return;
  }
  fail('advance(): never went idle');
}

/** Records which thing the game actually used, so a mis-tap fails the test. */
async function watchUses() {
  await page.evaluate(() => {
    const g = window.__game;
    if (g.__watched) return;
    g.__watched = true;
    const interact = g.interact.bind(g);
    g.interact = (t) => {
      window.__used = t.key;
      return interact(t);
    };
    const useExit = g.useExit.bind(g);
    g.useExit = (e) => {
      window.__used = `exit:${e.to}`;
      return useExit(e);
    };
  });
}

/** In a room bigger than the screen, walks toward a thing until the camera shows it. */
async function bringOnScreen(key) {
  const offScreen = () =>
    page.evaluate((key) => {
      const room = window.__game.room;
      const r = room.clickRects.find((c) => (c.targetKey ?? `exit:${c.exitTo}`) === key);
      if (!r) return false;
      const [x, y] = room.projectToStage({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });
      return x < 40 || x > 1240 || y < 90 || y > 690;
    }, key);
  if (!(await offScreen())) return;
  await page.evaluate((key) => {
    const g = window.__game;
    const to = g.room.getTarget(key)?.stand ?? g.room.allExits().find((e) => `exit:${e.to}` === key).pos;
    g.walkTo(to);
  }, key);
  const end = Date.now() + 15000;
  while (Date.now() < end && (await offScreen())) await page.waitForTimeout(50);
  // Stop there: walking all the way to an exit uses it.
  await page.evaluate(() => (window.__game.goal = null));
  await page.waitForTimeout(1500); // let the camera settle
  if (await offScreen()) fail(`${key} is off screen even from where Tabby uses it`);
}

/** Taps the middle of a thing in the room (`h:phone`, `c:gerald`, `exit:trattoria`) and waits until Tabby uses it. */
async function tap(key, { wait = true } = {}) {
  await watchUses();
  await bringOnScreen(key);
  const point = await page.evaluate((key) => {
    const r = window.__game.room.clickRects.find((c) => (c.targetKey ?? `exit:${c.exitTo}`) === key);
    if (!r) return null;
    const stage = document.getElementById('stage').getBoundingClientRect();
    const k = stage.width / 1280;
    window.__used = null;
    // Through the camera, which zooms in a little in camera mode.
    const [x, y] = window.__game.room.projectToStage({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });
    return [stage.left + x * k, stage.top + y * k];
  }, key);
  if (!point) fail(`nothing called ${key} in this room`);
  await page.mouse.click(point[0], point[1]);
  if (!wait) return;
  const end = Date.now() + 8000;
  while (Date.now() < end) {
    const used = await page.evaluate(() => window.__used);
    if (used === key) return;
    if (used) fail(`tapped ${key} but Tabby used ${used}`);
    await page.waitForTimeout(100);
  }
  const where = await page.evaluate(() => [window.__game.room.pos.x.toFixed(2), window.__game.room.pos.y.toFixed(2), window.__game.busy]);
  fail(`tapped ${key} but Tabby never got there (stopped at ${where})`);
}
const use = async (key) => {
  await tap(key);
  await page.waitForTimeout(300);
  await advance();
};
/** Picks an option on a choice (Leave it / Push it, ...). */
async function pick(label) {
  const btn = page.locator('.choice-btn', { hasText: label });
  await btn.waitFor({ timeout: 5000 }).catch(() => fail(`no "${label}" choice`));
  await btn.click();
  await advance();
}
/** Fills a case page. With `expectWrong`, checks the wrong-answer line and leaves the notebook open. */
async function solve(title, chips, { expectWrong } = {}) {
  if (!(await visible('.notebook'))) await page.locator('.notebook-btn').click();
  await page.getByRole('tab', { name: 'Cases' }).click();
  await page.getByRole('button', { name: title }).click();
  for (const c of chips) await page.locator('.chips.pick .chip', { hasText: new RegExp(`^${c}$`) }).first().click();
  if (!expectWrong) await shot('05-case-page');
  await page.getByRole('button', { name: 'Check it' }).click();
  if (expectWrong) {
    await page.waitForTimeout(300);
    const msg = await page.locator('.nb-result').textContent();
    if (!msg?.includes(expectWrong)) fail(`expected a wrong-answer line with "${expectWrong}", got "${msg}"`);
    for (const b of await page.locator('.blank').all()) {
      await b.click(); // select it
      await b.click(); // empty it
    }
    await page.locator('.blank').first().click();
    return;
  }
  await page.waitForTimeout(1800);
  await advance();
}
/** Builds the sentence for a photo in the collection, wrong first if `wrongFirst` is given. */
async function explain(id, chips, wrongFirst) {
  if (!(await visible('.notebook'))) await page.locator('.notebook-btn').click();
  await page.getByRole('tab', { name: 'Photos' }).click();
  await page.locator(`[data-photo="${id}"]`).click({ timeout: 5000 }).catch(() => fail(`no "${id}" photo in the collection`));
  const place = async (words) => {
    for (const c of words) await page.locator('.chips.pick .chip', { hasText: new RegExp(`^${c}$`) }).first().click();
    await page.getByRole('button', { name: 'Check it' }).click();
    await page.waitForTimeout(500);
  };
  if (wrongFirst) {
    await place(wrongFirst);
    if (await visible('.print.explained')) fail(`"${id}" accepted a wrong sentence`);
    await shot(`photo-${id}-wrong`);
    for (const b of await page.locator('.blank').all()) { await b.click(); if (await b.evaluate((e) => e.classList.contains('filled'))) await b.click(); }
    await page.locator('.blank').first().click();
  }
  await place(chips);
  await page.waitForTimeout(1200);
  if (!(await visible('.print.explained'))) fail(`"${id}" did not accept the right sentence`);
  await shot(`photo-${id}`);
}
const inMall = () => page.evaluate(() => window.__game.scene.id === 'mall');
const closeNotebook = () => page.locator('.nb-close').click();
async function talkCard(label) {
  const card = page.locator('.card.topic', { hasText: label });
  await card.waitFor({ timeout: 5000 }).catch(() => fail(`no "${label}" card`));
  await card.click();
  await advance();
}
async function showClue(text) {
  await page.getByRole('tab', { name: /Show a clue/ }).click();
  await page.locator('.card.word', { hasText: text }).first().click();
  await advance();
  await page.getByRole('tab', { name: 'Ask about' }).click();
}
const leave = async () => {
  await page.locator('.tray-leave').click();
  await advance();
};

/** Taps through captions until one contains `text`. */
async function until(text) {
  const end = Date.now() + 60000;
  while (Date.now() < end) {
    if ((await page.locator('.say-text:visible').first().textContent({ timeout: 1000 }).catch(() => ''))?.includes(text)) return;
    await page.locator('.say:visible').first().click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  fail(`never saw "${text}"`);
}

if (part !== 'mall') {
  await page.goto(url);
  await page.getByRole('button', { name: /Start|New game/ }).click({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await shot('01-dinner');
  await until('So good to see you');
  await shot('01-dinner-close');
  await until('not my good earring');
  await shot('02-earring');
  await until('guess she left');
  await page.locator('.say:visible').click();
  await page.locator('.clock-card').waitFor({ timeout: 30000 }).catch(() => fail('no clock after Bea leaves'));
  await page.waitForTimeout(1500);
  await shot('02-clock');
  await advance();
  await shot('03-trattoria');

  // Walk with the keyboard for a moment.
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(500);
  await shot('04-walking');
  await page.keyboard.up('ArrowLeft');

  // La Dolce Notte
  await tap('h:tablecloth');
  await until('I better document this');
  await page.locator('.say:visible').click();
  await page.waitForTimeout(100);
  if (!(await visible('.photo-layer'))) await page.locator('.say:visible').click().catch(() => {});
  await page.waitForTimeout(2600);
  await shot('04-photo-taken');
  await advance();
  await use('h:tablecloth'); // again: she already has the photo
  if ((await page.evaluate(() => window.__game.state.photos.length)) !== 1) fail('looking twice should not take a second photo');
  await use('h:glass');
  await pick('Push it');
  await use('exit:mall-entrance'); // locked until the case page is solved
  await use('h:phone');
  await use('h:checklist');
  await use('h:staff-photo');
  await use('h:windows');
  for (const key of ['oven', 'garlic', 'kitchen-door', 'volcano', 'gondola', 'wine-rack', 'dessert-trolley', 'coat-stand', 'table-meal']) await use(`h:${key}`);
  await explain('checklist', ['Ottavio', 'all guests out', 'under the table'], ['Ottavio', 'rent notice', 'under the table']);
  await explain('earring', ['my earring', 'under the table', 'a bump on the head']);
  await explain('rent-notice', ['rent notice', 'La Dolce Notte', '9:00 am']);
  await page.getByRole('button', { name: '← All photos' }).click();
  await shot('05-photos');
  await closeNotebook();
  await solve('Why did everyone leave without me?', ['Bea’s text', 'under the table', 'Ottavio'], { expectWrong: 'what did he tick' });
  await solve('Why did everyone leave without me?', ['Bea’s text', 'under the table', 'all guests out']);
}

if (part === 'mall') await page.goto(url + '?chapter=gerald');
if (part !== 'restaurant') {
  // The main entrance: Gerald talks as soon as Tabby arrives, then waves her away
  if (part === 'all') await tap('exit:mall-entrance');
  await until('Customer!');
  await page.waitForTimeout(1500);
  await shot('06-gerald-talk');
  await advance();
  if (await visible('.talk-tray')) fail('Gerald should go back to his Wordwheel after the intro');
  await shot('07-mall-entrance');
  await use('h:computer');
  await use('h:panel');
  await explain('door-panel', ['lockdown', '9:00 am', 'rent notice']);
  await closeNotebook();
  await use('h:shutters');
  await use('h:palm');
  await tap('c:gerald');
  await advance();
  await talkCard('The jammed doors');
  await showClue('Ottavio');
  await leave();

  // Leaving the entrance opens up the mall
  await page.locator('[data-exit="mall"]').click();
  for (let i = 0; i < 15 && !(await inMall()); i++) {
    await advance();
    await page.waitForTimeout(700);
  }
  await advance();
  await shot('08-mall');
}

const ended = part === 'restaurant' || (await inMall());
console.log(JSON.stringify({ ended, errors }, null, 2));

// Phones: landscape, and held upright (the game turns itself sideways)
if (part !== 'mall') for (const [name, viewport] of [
  ['09-phone-landscape', { width: 844, height: 390 }],
  ['10-phone-upright', { width: 390, height: 844 }],
]) {
  const phone = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
  await drawLightsLessOften(phone);
  await phone.goto(url + '?scene=trattoria');
  await phone.waitForTimeout(3000);
  await phone.screenshot({ path: `${out}/${name}.png` });
}

await browser.close();
if (!ended || errors.length) process.exit(1);
