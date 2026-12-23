// Plays the contained rooms (every store, the closet and the offices) in a real
// browser: uses everything, picks both sides of every choice, talks, and checks
// that the player's save is left alone. Screenshots go to test-results/.
//
//   npm run build && npx vite preview --port 4173 &
//   node tests/e2e/stores.mjs http://localhost:4173/

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { drawLightsLessOften } from './lights.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
// A third argument runs one part, so that the parts can run side by side: 'stores' or 'rooms-0' to 'rooms-2'.
const part = process.argv[3];
const out = 'test-results';
mkdirSync(out, { recursive: true });
const SAVE = 'tabby-slice-save-v3';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await drawLightsLessOften(page);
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
      // .say-room holds the whole line, so this waits until it's all typed in, however slow the machine.
      await page.waitForFunction(() => document.querySelector('.say-text')?.textContent === document.querySelector('.say-room')?.textContent, null, { timeout: 2000 }).catch(() => {});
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

if (!part || part === 'stores') {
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
check('topic', await advance(), 'wandered off');
await page.locator('.tray-leave').click();
await advance();
await page.waitForTimeout(600);
await shot('stores-2-dead-cute');
await use('h:dj-deck', 'on the nose');
await choose('h:dance-floor', 'Dance', 'Spooky queen', async () => {
  await page.waitForFunction(() => window.__game.room.spin?.left < 0.8, null, { timeout: 8000, polling: 30 });
  const [u, v] = await page.evaluate(() => [window.__game.room.pos.x, window.__game.room.pos.y]);
  const [x, y] = [640 + (u - v) * 493, 325 + (u + v) * 165];
  if (x < 440 || x > 735 || y < 398 || y > 521) fail(`Tabby danced off the dance floor, at ${x}, ${y}`);
  await shot('stores-3-dance');
});
await choose('h:dance-floor', 'Don’t dance', 'dance a little bit');
await use('h:clothes-racks', 'just feel it');
await tap('c:zoe');
await advance();
await page.locator('.tray-leave').click();
await advance();

// ---- DeKittyLon, from the pause menu's chapter list
await page.locator('.pause-btn').click();
await page.getByRole('button', { name: 'Chapters' }).click();
await shot('stores-3-pause-chapters');
await page.locator('.room-btn', { hasText: 'DeKittyLon' }).click();
await page.waitForFunction(() => window.__game?.scene.id === 'sports-store', null, { timeout: 15000 });
await page.waitForTimeout(600);
await advance();
await shot('stores-4-freya-talk');
await page.locator('.card.topic', { hasText: 'What are you hiding?' }).click();
check('Freya’s secret', await advance(), 'soft whirring');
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

}

// ---- The other rooms, each from the chapter list: everybody, every topic and every thing in them
const others = {
  brush: { who: 'alvin', topics: { 'Where were you at nine?': 'pale square', 'The Moaning Lizard': 'a Monday feels' }, things: { 'alvin-computer': 'steal a painting', easel: 'Because I Was Interrupted', 'paint-shelf': 'Regret' } },
  techcrazee: { who: 'marcus', topics: { 'The robo vacuum': 'what scares me', 'Where were you at nine?': 'DECEMBER' }, things: { workbench: 'Kevin', 'robo-vacuum': 'boot', 'old-tvs': 'plugged in' } },
  juce: { who: 'juce-robot', topics: { 'Tonight’s orders': 'NOT ON THE MENU', 'One smoothie, please': 'FOURTEEN' }, things: { 'juice-arm': 'ONLY NEED THE ONE', blenders: 'to sleep', 'fruit-jars': 'BESTSELLER' } },
  'janitor-closet': { topics: {}, things: { smudge: 'sweat', 'mop-bucket': 'not to mop', boxes: 'Toilet paper', 'closet-floor': 'Small wheels' } },
  luxe: { who: 'montegro', topics: { 'The Moaning Lizard': 'pin code', 'The boats': 'seasick', Alvin: 'at school' }, things: { 'luxe-desk': 'not one piece of paper', 'model-boats': 'rigging', 'round-window': 'moon', armchair: 'cocoa' } },
  'security-room': { topics: {}, things: { screens: 'fuzz', 'guard-desk': 'Wordwheel', 'cork-board': 'Gerald', 'guard-chair': 'dent' } },
};
const chosen = Object.entries(others).filter((_, i) => !part || part === `rooms-${i % 3}`);
for (const [id, { who, topics, things }] of chosen) {
  await page.goto(`${url}?scene=${id}`);
  await page.waitForFunction((id) => window.__game?.scene.id === id, id, { timeout: 15000 });
  await page.waitForTimeout(500);
  await advance();
  if (who) {
    await shot(`stores-${id}-talk`);
    await page.locator('.tray-leave').click();
    await advance();
    await tap(`c:${who}`);
    await advance();
    for (const [label, expected] of Object.entries(topics)) {
      await page.locator('.card.topic', { hasText: label }).click();
      check(`${id}/${label}`, await advance(), expected);
    }
    await page.locator('.tray-leave').click();
    await advance();
  }
  await page.waitForTimeout(500);
  await shot(`stores-${id}`);
  for (const [key, expected] of Object.entries(things)) await use(`h:${key}`, expected);
}
if ((await page.evaluate((k) => localStorage.getItem(k), SAVE)) !== save) fail('playing the rooms changed the player’s save');

console.log(JSON.stringify({ ok: !errors.length, errors }, null, 2));
await browser.close();
if (errors.length) process.exit(1);
