// Takes the App Store screenshots at Apple's exact sizes (iPhone 6.9" and
// iPad 13", landscape) and saves them to test-results/store/. Like the e2e
// playthrough, it needs Playwright and a running preview:
//
//   npm run build && npx vite preview --port 4173 &
//   node tools/store-screenshots.mjs http://localhost:4173/

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
const devices = [
  { name: 'iphone-6.9', width: 956, height: 440, scale: 3 }, // 2868 x 1320
  { name: 'ipad-13', width: 1376, height: 1032, scale: 2 }, // 2752 x 2064
];

/** Taps through captions until the player can act. */
async function settle(page) {
  for (let i = 0; i < 60; i++) {
    const say = page.locator('.say:visible');
    if (await say.count()) await say.first().click({ timeout: 2000 }).catch(() => {});
    else if (await page.evaluate(() => window.__game && !window.__game.busy)) break;
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(800);
}

const shots = [
  { name: '1-title', go: '', ready: (p) => p.locator('.title-screen').waitFor() },
  { name: '2-restaurant', go: '?chapter=case-page', ready: settle },
  {
    name: '3-case-page',
    go: '?chapter=case-page',
    ready: async (p) => {
      await settle(p);
      await p.locator('.notebook-btn').click();
      await p.waitForTimeout(800);
      if (!(await p.locator('.case-page').count())) await p.locator('.nb-cases button').first().click();
      await p.locator('.case-page').waitFor();
    },
  },
  {
    name: '4-gerald',
    go: '?chapter=gerald',
    ready: async (p) => {
      // Step through the narration to Gerald's first line, then let it finish typing.
      const geraldLine = p.locator('.say:visible', { has: p.locator('.say-name', { hasText: 'Gerald' }) });
      for (let i = 0; i < 40 && !(await geraldLine.count()); i++) {
        await p.locator('.say:visible').first().click({ timeout: 2000 }).catch(() => {});
        await p.waitForTimeout(250);
      }
      const text = p.locator('.say-text:visible').first();
      for (let prev = '', now = await text.textContent(); prev !== now; now = await text.textContent()) {
        prev = now;
        await p.waitForTimeout(2000);
      }
    },
  },
  { name: '5-mall', go: '?chapter=cliffhanger', ready: settle },
];

const browser = await chromium.launch();
for (const d of devices) {
  const dir = `test-results/store/${d.name}`;
  mkdirSync(dir, { recursive: true });
  for (const s of shots) {
    const page = await browser.newPage({
      viewport: { width: d.width, height: d.height },
      deviceScaleFactor: d.scale,
      hasTouch: true,
      isMobile: true,
    });
    await page.goto(url + s.go);
    await s.ready(page);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${dir}/${s.name}.png` });
    await page.close();
    console.log(`${dir}/${s.name}.png`);
  }
}
await browser.close();
