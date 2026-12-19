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
const click = async (name) => {
  await page.getByRole('button', { name, exact: false }).first().click();
  await advance();
};
const camera = () => page.locator('.camera-btn').click();
async function photograph(name) {
  await camera();
  await page.getByRole('button', { name }).first().click();
  await page.waitForTimeout(1200);
  await advance();
}
async function solve(title, chips) {
  await page.locator('.notebook-btn').click();
  await page.getByRole('tab', { name: 'Cases' }).click();
  await page.getByRole('button', { name: title }).click();
  for (const c of chips) await page.locator('.chips.pick .chip', { hasText: c }).first().click();
  await shot(`case-${title.slice(0, 10).replace(/\W/g, '')}`);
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

// Scene 1: the Trattoria
await click('My phone');
await photograph('The bill');
await shot('04-after-bill');
await camera();
await shot('05-camera-mode');
await page.getByRole('button', { name: 'Tablecloth' }).click();
await page.waitForTimeout(1500);
await shot('06-photo-developed');
await advance();
await photograph("Maître d's podium");
await click('Into the mall'); // locked until the first case is solved
await solve('Where do my friends think I am?', ['Bea', 'taxi', 'Dot']);

// Scene 2: the locked doors, Gerald
await page.getByRole('button', { name: 'Into the mall' }).click();
await page.waitForTimeout(400);
await advance();
await shot('07-gerald-talk');
await talkCard('The locked doors');
await talkCard('Have you seen my friends?');
await talkCard('Is anyone else here?');
await page.getByRole('tab', { name: /Show a clue/ }).click();
await shot('08-show-a-clue');
await page.getByRole('button', { name: 'Leave' }).click();
await photograph('Photograph Gerald');

// Scene 3: food court, Mortimer
await page.getByRole('button', { name: 'Food court' }).click();
await page.waitForTimeout(400);
await advance();
await talkCard('Cleaning so late?');
await page.getByRole('button', { name: 'Leave' }).click();
await shot('09-food-court');
await photograph('Photograph Mortimer');
await page.getByRole('button', { name: 'Talk to Mortimer' }).click();
await advance();
await talkCard('The diary in your apron');
await page.getByRole('button', { name: 'Leave' }).click();

// Scene 4: the deduction page
await solve('Why are the doors locked?', ['headcount', 'one short', 'tablecloth', 'all guests out', '"O."']);

// Scene 5: the cliffhanger
await page.getByRole('button', { name: 'Back to the entrance' }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Talk to Gerald' }).click();
await advance();
await talkCard('Someone hid me');
await page.getByRole('tab', { name: /Show a clue/ }).click();
await page.locator('.card.word', { hasText: 'loading dock' }).click();
// The blackout and neon play between lines, so keep tapping until the end screen.
for (let i = 0; i < 15 && !(await visible('.end-screen')); i++) {
  await advance();
  await page.waitForTimeout(900);
  if (i === 1) await shot('10-blackout');
}
await shot('11-end');

const ended = await visible('.end-screen');
console.log(JSON.stringify({ ended, errors }, null, 2));

// Phone in landscape
const phone = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
await phone.goto(url + '?scene=food-court&words=all');
await phone.waitForTimeout(800);
await phone.screenshot({ path: `${out}/12-phone-landscape.png` });

await browser.close();
if (!ended || errors.length) process.exit(1);
