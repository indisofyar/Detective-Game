// Plays the whole slice in a real browser, start to cliffhanger, by tapping
// things in the room the way a player would, and saves screenshots to
// test-results/. Run against a built preview:
//
//   npm run build && npx vite preview --port 4173 &
//   node tests/e2e/playthrough.mjs http://localhost:4173/
//
// It finds things to tap through window.__game (set in src/main.ts).

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

// Playwright is not a project dependency (it's big). Install it once with
// `npm i -g playwright && npx playwright install chromium` if you don't have it.
const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = 'test-results';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
    if (await visible('.photo-layer, .reel, .title-card')) {
      await page.locator('.photo-layer, .reel, .title-card').first().click({ force: true, timeout: 1000 }).catch(() => {});
      continue;
    }
    await page.waitForTimeout(400);
    if (await visible('.say, .photo-layer, .reel, .title-card')) continue;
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

/** Taps the middle of a thing in the room (`h:phone`, `c:gerald`, `exit:trattoria`) and waits until Tabby uses it. */
async function tap(key, { wait = true } = {}) {
  await watchUses();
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
const camera = () => page.locator('.camera-btn').click();
async function photograph(key) {
  await camera();
  await page.waitForTimeout(700); // let the camera zoom settle
  await tap(key);
  await page.waitForTimeout(1200);
  await advance();
  if (await page.evaluate(() => window.__game.cameraMode)) await camera();
}
async function solve(title, chips) {
  await page.locator('.notebook-btn').click();
  await page.getByRole('tab', { name: 'Cases' }).click();
  await page.getByRole('button', { name: title }).click();
  for (const c of chips) await page.locator('.chips.pick .chip', { hasText: c }).first().click();
  await shot('05-case-page');
  await page.getByRole('button', { name: 'Check it' }).click();
  await page.waitForTimeout(1800);
  await advance();
}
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

await page.goto(url);
await page.getByRole('button', { name: /Start|New game/ }).click({ timeout: 15000 });
await page.waitForTimeout(900);
await shot('02-cold-open');
await advance();
await shot('03-trattoria');

// Walk with the keyboard for a moment.
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(500);
await shot('04-walking');
await page.keyboard.up('ArrowLeft');

// La Dolce Notte: look, then flash photos
await use('h:phone');
await use('h:clock');
await use('h:windows');
await photograph('h:bill');
await photograph('h:tablecloth');
await photograph('h:checklist');
await use('exit:mall-entrance'); // locked until the case page is solved
await solve('Where do my friends think I am?', ['Bea', 'taxi', 'Dot']);

// The main entrance: Gerald talks as soon as Tabby arrives
await tap('exit:mall-entrance');
await advance();
await shot('06-gerald-talk');
await talkCard('Were you awake all night?');
await talkCard('Can I see your ghost log?');
await talkCard('Have you seen my friends?');
await leave();

// Catch him out: a flash photo of his cheek, then show both clues
await use('h:panel');
await photograph('c:gerald');
await tap('c:gerald');
await advance();
await showClue('keyboard on his cheek');
await talkCard('What really locked the doors?');
await talkCard("So we're stuck here?");

// The blackout and neon play between lines, so keep tapping until the end screen.
for (let i = 0; i < 15 && !(await visible('.end-screen')); i++) {
  await advance();
  await page.waitForTimeout(700);
  if (i === 1) await shot('07-blackout');
}
await shot('08-end');

const ended = await visible('.end-screen');
console.log(JSON.stringify({ ended, errors }, null, 2));

// Phones: landscape, and held upright (the game turns itself sideways)
for (const [name, viewport] of [
  ['09-phone-landscape', { width: 844, height: 390 }],
  ['10-phone-upright', { width: 390, height: 844 }],
]) {
  const phone = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
  await phone.goto(url + '?scene=trattoria');
  await phone.waitForTimeout(3000);
  await phone.screenshot({ path: `${out}/${name}.png` });
}

await browser.close();
if (!ended || errors.length) process.exit(1);
