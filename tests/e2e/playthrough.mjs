// Plays the whole slice in a real browser, start to cliffhanger, and saves
// screenshots to test-results/. Run against a built preview:
//
//   npm run build && npx vite preview --port 4173 &
//   node tests/e2e/playthrough.mjs http://localhost:4173/
//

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
const visible = (sel) => page.locator(sel).first().isVisible().catch(() => false);

/** Taps through captions, photos and title cards until the game wants input. */
async function advance(max = 60) {
  for (let i = 0; i < max; i++) {
    await page.waitForTimeout(150);
    if (await visible('.say')) {
      await page.locator('.say').click({ timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(80);
      if (await visible('.say')) await page.locator('.say').click({ timeout: 1000 }).catch(() => {}); // finish typing, then next
      continue;
    }
    if (await visible('.photo-layer, .reel, .title-card')) {
      await page.locator('.photo-layer, .reel, .title-card').first().click({ force: true, timeout: 1000 }).catch(() => {});
      continue;
    }
    // Give async steps (flash, fades) a moment before deciding we're idle.
    await page.waitForTimeout(500);
    if (!(await visible('.say')) && !(await visible('.photo-layer, .reel, .title-card'))) return;
  }
  throw new Error('advance(): never went idle');
}
/** Waits until something starts talking (Tabby may have to walk there first). */
async function waitForTalk(ms = 6000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await visible('.say, .photo-layer')) return;
    await page.waitForTimeout(100);
  }
}
/** Taps a thing in the room: Tabby walks up to it and uses it. */
const use = async (name) => {
  await page.getByRole('button', { name, exact: true }).first().click();
  await waitForTalk();
  await advance();
};
const camera = () => page.locator('.camera-btn').click();
async function photograph(name) {
  await camera();
  await page.getByRole('button', { name, exact: true }).first().click();
  await waitForTalk();
  await page.waitForTimeout(1200);
  await advance();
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
  await page.locator('.card.topic', { hasText: label }).click();
  await advance();
}

await page.goto(url);
await page.waitForTimeout(400);
await shot('01-title');
await page.getByRole('button', { name: 'Start' }).click();
await page.waitForTimeout(900);
await shot('02-cold-open');
await advance();
await shot('03-trattoria');

// Walk with the keyboard for a moment.
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(600);
await shot('04-walking');
await page.keyboard.up('ArrowLeft');

// The Trattoria: look, then flash photos
await use('My phone');
await use('Wall clock');
await photograph('The bill');
await photograph('Tablecloth');
await photograph("Maître d's podium");
await use('Into the mall'); // locked until the case page is solved
await solve('Where do my friends think I am?', ['Bea', 'taxi', 'Dot']);

// The locked doors: Gerald
await page.getByRole('button', { name: 'Into the mall' }).click();
await waitForTalk(8000);
await advance();
await shot('06-gerald-talk');
await talkCard('The locked doors');
await talkCard('Have you seen my friends?');
await page.getByRole('tab', { name: /Show a clue/ }).click();
await page.locator('.card.word', { hasText: 'taxi' }).click();
await advance();
await page.getByRole('tab', { name: 'Ask about' }).click();
await talkCard("So we're stuck here?");

// The blackout and neon play between lines, so keep tapping until the end screen.
for (let i = 0; i < 15 && !(await visible('.end-screen')); i++) {
  await advance();
  await page.waitForTimeout(900);
  if (i === 1) await shot('07-blackout');
}
await shot('08-end');

const ended = await visible('.end-screen');
console.log(JSON.stringify({ ended, errors }, null, 2));

// Phone in landscape
const phone = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
await phone.goto(url + '?scene=trattoria');
await phone.waitForTimeout(800);
await phone.screenshot({ path: `${out}/09-phone-landscape.png` });

await browser.close();
if (!ended || errors.length) process.exit(1);
