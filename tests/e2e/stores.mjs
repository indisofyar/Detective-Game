// Plays the two contained stores (Dead Cute, the sports store) in a real
// browser: uses everything, picks both sides of every choice, talks, and checks
// that the player's save is left alone. Screenshots go to test-results/.
//
//   npm run build && npx vite preview --port 4173 &
//   node tests/e2e/stores.mjs http://localhost:4173/

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = 'test-results';
mkdirSync(out, { recursive: true });
const SAVE = 'tabby-slice-save-v3';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const fail = (msg) => {
  throw new Error(msg);
};
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const visible = async (sel) => (await page.locator(`${sel}:visible`).count()) > 0;

/** Taps through captions until the player can act, and returns every line shown. */
async function advance() {
  const lines = [];
  for (let i = 0; i < 200; i++) {
    await page.waitForTimeout(80);
    if (await visible('.say')) {
      await page.locator('.say').click({ timeout: 1000 }).catch(() => {}); // finish typing
      const text = await page.locator('.say-text').textContent({ timeout: 1000 }).catch(() => null);
      if (text && lines.at(-1) !== text) lines.push(text);
      await page.waitForTimeout(40);
      await page.locator('.say').click({ timeout: 1000 }).catch(() => {}); // next
      continue;
    }
    if ((await visible('.choice-layer')) || (await visible('.talk-tray'))) return lines;
    if (await page.evaluate(() => window.__game && !window.__game.busy)) return lines;
  }
  return fail('never went idle');
}

/** Taps a thing where its sparkle sits (or the middle of a person) and checks Tabby used that thing. */
async function tap(key) {
  const [x, y] = await page.evaluate((key) => {
    const g = window.__game;
    if (!g.__watched) {
      g.__watched = true;
      const interact = g.interact.bind(g);
      g.interact = (t) => ((window.__used = t.key), interact(t));
    }
    window.__used = null;
    const [px, py] = g.room.tapPoint(key);
    return g.room.projectToStage({ x: px, y: py });
  }, key);
  await page.mouse.click(x, y);
  const used = await page.waitForFunction(() => window.__used, null, { timeout: 8000 }).catch(() => fail(`tapped ${key} but Tabby never got there`));
  if ((await used.jsonValue()) !== key) fail(`tapped ${key} but Tabby used ${await used.jsonValue()}`);
}
async function use(key, expected) {
  await tap(key);
  check(key, await advance(), expected);
}
async function choose(key, label, expected, during) {
  await tap(key);
  await advance();
  await page.locator('.choice-btn', { hasText: label }).filter({ hasText: new RegExp(`^${label}$`) }).click();
  if (during) await during();
  check(`${key}/${label}`, await advance(), expected);
}
function check(what, lines, expected) {
  if (!lines.some((l) => l.includes(expected))) fail(`${what}: expected "${expected}", got ${JSON.stringify(lines)}`);
}

// A real save, which playing the stores must not touch
await page.goto(url);
const save = JSON.stringify({ version: 2, scene: 'trattoria', flags: ['entered:trattoria'], words: ['bea'], photos: [], solved: [], tries: {}, played: [], film: 12 });
await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SAVE, save]);

// ---- Dead Cute, from the title screen's chapter list
await page.goto(url);
await page.getByRole('button', { name: 'Chapters' }).click({ timeout: 15000 });
await shot('stores-0-chapters');
await page.locator('.room-btn', { hasText: 'Dead Cute' }).click();
await page.waitForFunction(() => window.__game?.scene.id === 'dead-cute', null, { timeout: 15000 });
await page.waitForTimeout(600);
check('arrival', await advance(), 'Sad Sunday Morning');
await shot('stores-1-zoe-talk');
await page.locator('.card.topic', { hasText: 'Have you seen anything?' }).click();
check('topic', await advance(), 'anything strange tonight');
await page.locator('.tray-leave').click();
await advance();
await page.waitForTimeout(600);
await shot('stores-2-dead-cute');
await use('h:dj-deck', 'on the nose');
await choose('h:dance-floor', 'Dance', 'Spooky queen', async () => {
  await page.waitForFunction(() => window.__game.room.spin?.left < 0.8, null, { timeout: 8000, polling: 30 });
  const [u, v] = await page.evaluate(() => [window.__game.room.pos.x, window.__game.room.pos.y]);
  if (u > 0.46 || v < 0.42) fail(`Tabby danced off the dance floor, at ${u}, ${v}`);
  await shot('stores-3-dance');
});
await choose('h:dance-floor', 'Don’t dance', 'dance a little bit');
await use('h:clothes-racks', 'just feel it');
await tap('c:zoe');
await advance();
await page.locator('.tray-leave').click();
await advance();

// ---- The sports store, from the pause menu's chapter list
await page.locator('.pause-btn').click();
await page.getByRole('button', { name: 'Chapters' }).click();
await shot('stores-3-pause-chapters');
await page.locator('.room-btn', { hasText: 'Sports store' }).click();
await page.waitForFunction(() => window.__game?.scene.id === 'sports-store', null, { timeout: 15000 });
await page.waitForTimeout(600);
await advance();
await shot('stores-4-freya-talk');
await page.locator('.card.topic', { hasText: 'What are you hiding?' }).click();
await advance();
await page.locator('.tray-leave').click();
await advance();
await page.waitForTimeout(600);
await shot('stores-5-sports-store');
await choose('h:shoe-pyramid', 'Nudge one', 'I beg you', async () => {
  await page.waitForTimeout(700);
  await shot('stores-6-nudged');
  await page.locator('.say').click(); // finish typing
  await page.locator('.say').click(); // next: Freya flies down
  await page.waitForTimeout(950);
  await shot('stores-7-freya-flies');
});
await choose('h:shoe-pyramid', 'Leave it', 'so good right now');
await use('h:ladder', 'a lot of maths');
await tap('c:freya');
await advance();
await page.locator('.tray-leave').click();
await advance();

// Start again stays in the store, and the title screen still has the player's save
await page.locator('.pause-btn').click();
await page.getByRole('button', { name: 'Start again' }).click();
await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
if ((await page.evaluate(() => window.__game.scene.id)) !== 'sports-store') fail('Start again left the store');
if ((await page.evaluate((k) => localStorage.getItem(k), SAVE)) !== save) fail('playing a store changed the player’s save');
await advance();
await page.locator('.tray-leave').click();
await advance();
await page.locator('.pause-btn').click();
await page.getByRole('button', { name: 'Title screen' }).click();
await page.locator('.title-screen').waitFor({ timeout: 15000 });
if ((await page.evaluate((k) => localStorage.getItem(k), SAVE)) !== save) fail('going back to the title screen changed the player’s save');

console.log(JSON.stringify({ ok: !errors.length, errors }, null, 2));
await browser.close();
if (errors.length) process.exit(1);
