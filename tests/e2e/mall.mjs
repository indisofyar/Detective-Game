// Walks Tabby round the mall's main hall in a real browser: uses every door and
// everything she can look at, and checks that she comes back out of the door she
// went in by. Screenshots go to test-results/.
//
//   npm run build && npx vite preview --port 4173 &
//   node tests/e2e/mall.mjs http://localhost:4173/

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = 'test-results';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const fail = (msg) => {
  throw new Error(msg);
};
const scene = () => page.evaluate(() => window.__game.scene.id);
const idle = () => page.evaluate(() => !window.__game.busy && !window.__game.exiting);

/** Taps through captions until the player can act, and returns every line shown. */
async function advance() {
  const lines = [];
  for (let i = 0; i < 300; i++) {
    await page.waitForTimeout(80);
    if (await page.locator('.say:visible').count()) {
      await page.locator('.say').click({ timeout: 1000 }).catch(() => {}); // finish typing
      const text = await page.locator('.say-text').textContent({ timeout: 1000 }).catch(() => null);
      if (text && lines.at(-1) !== text) lines.push(text);
      await page.locator('.say').click({ timeout: 1000 }).catch(() => {});
    } else if (await page.locator('.tray-leave:visible').count()) {
      await page.locator('.tray-leave').click({ timeout: 1000 }).catch(() => {});
    } else if (await idle()) return lines;
  }
  return fail('never went idle');
}

/** Walks to a door the way a tap on it does, and waits until she has used it. */
async function useDoor(to) {
  await page.evaluate((to) => {
    const g = window.__game;
    window.__used = null;
    const useExit = Object.getPrototypeOf(g).useExit;
    g.useExit = function (e) {
      window.__used = e.door ?? e.to;
      return useExit.call(this, e);
    };
    g.walkToExit(to);
  }, to);
  const used = await page.waitForFunction(() => window.__used, null, { timeout: 30000 }).catch(() => fail(`never reached the ${to} door`));
  if ((await used.jsonValue()) !== to) fail(`walked to ${to} but used ${await used.jsonValue()}`);
  await page.waitForTimeout(500);
}

await page.goto(url + '?scene=mall');
await page.waitForFunction(() => window.__game);
await page.waitForTimeout(500);
await advance();

for (const key of ['h:fountain', 'h:painting', 'h:directory', 'h:bench', 'h:bin', 'h:palm']) {
  await page.evaluate((key) => {
    const g = window.__game;
    window.__looked = false;
    g.walkTo(g.room.getTarget(key).stand, async () => {
      window.__looked = true;
      await g.interact(g.targets.find((t) => t.key === key));
    });
  }, key);
  await page.waitForFunction(() => window.__looked, null, { timeout: 30000 }).catch(() => fail(`never reached ${key}`));
  if (!(await advance()).length) fail(`${key} said nothing`);
}

const doors = await page.evaluate(() => window.__game.scene.exits.map((e) => ({ to: e.to, side: e.side, shut: !!e.shut })));
for (const { to, side, shut } of doors) {
  await useDoor(to);
  const lines = await advance();
  if (shut) {
    if (!lines.length) fail(`the shut ${to} door said nothing`);
    if ((await scene()) !== 'mall') fail(`the shut ${to} door opened`);
  } else {
    if ((await scene()) !== to) fail(`the ${to} door led to ${await scene()}`);
    const back = await page.evaluate(() => window.__game.room.allExits().find((e) => e.to === 'mall' || window.__game.exitAt(e.to)?.to === 'mall'));
    if (!back) fail(`no way back to the mall from ${to}`);
    if (back.side === side) fail(`the door inside ${to} should be on the other side`);
    await useDoor(back.to);
    await advance();
    if ((await scene()) !== 'mall') fail(`${to} led back to ${await scene()}`);
    const off = await page.evaluate((to) => {
      const { pos } = window.__game.room;
      const door = window.__game.room.allExits().find((e) => e.to === to);
      return Math.hypot(door.pos[0] - pos.x, door.pos[1] - pos.y);
    }, to);
    if (off > 0.4) fail(`came back from ${to} at the wrong door`);
  }
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/mall-${to}.png` });
}

console.log(JSON.stringify({ doors: doors.length, open: doors.filter((d) => !d.shut).map((d) => d.to), errors }, null, 2));
await browser.close();
if (errors.length) process.exit(1);
