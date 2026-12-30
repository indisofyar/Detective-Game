// Plays the whole story in a real browser, start to finish, and saves screenshots
// to test-results/. Run against a built preview:
//
//   npm run build && npx vite preview --port 4173 &
//   node tests/e2e/playthrough.mjs http://localhost:4173/ [part]
//
// `part` plays just one stretch, so they can run side by side: evening, investigation
// or night. Lines and photos are clicked through by the page itself; everything
// else is a real tap where the thing is drawn. To save time Tabby is put down
// beside each thing, after checking that she could have walked there.

import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { drawLightsLessOften } from './lights.mjs';

// Playwright is not a project dependency (it's big). Install it once with
// `npm i -g playwright && npx playwright install chromium` if you don't have it.
const { chromium } = createRequire(import.meta.url)('playwright');

const url = process.argv[2] ?? 'http://localhost:4173/';
const part = process.argv[3] ?? 'all';
const plays = (p) => part === 'all' || part === p;
const out = 'test-results';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await drawLightsLessOften(page, 1200);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && errors.push(m.text()));

// Clicks through lines, photos and title cards. window.__stopAt holds it on a line that contains that text.
await page.addInitScript(() => {
  window.__lines = [];
  const seen = (sel) => [...document.querySelectorAll(sel)].find((e) => e.offsetParent !== null);
  setInterval(() => {
    const line = seen('.say');
    const text = line?.querySelector('.say-text')?.textContent ?? '';
    if (window.__stopAt && text.includes(window.__stopAt)) return void (window.__stopped = true);
    if (text && text !== window.__lines.at(-1)) window.__lines.push(text);
    (seen('.camera-btn') ?? line ?? seen('.photo-layer, .reel, .title-card, .text-card'))?.click();
  }, 40);
});

const shot = async (name) => {
  await page.evaluate(() => (window.__drawNow = true));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${name}.png` });
};
const fail = async (msg) => {
  await page.screenshot({ path: `${out}/failed-${part}.png` });
  const at = await page.evaluate(() => ({ scene: window.__game?.scene.id, busy: window.__game?.busy, flags: window.__game?.state.flags.slice(-8), lines: window.__lines.slice(-3) }));
  console.error(`FAILED: ${msg}\n${JSON.stringify(at)}\n${errors.join('\n')}`);
  await browser.close();
  process.exit(1);
};
const waitFor = async (what, fn, arg, ms = 60000) => {
  await page.waitForFunction(fn, arg, { timeout: ms, polling: 60 }).catch(() => fail(`waited too long for ${what}`));
};
/** Until the player can act, or something is waiting for an answer. */
const idle = async () => {
  await page.waitForTimeout(150);
  await waitFor('the game to go idle', () => {
    if (window.__stopped) return true; // held on a line for a picture
    const up = (sel) => [...document.querySelectorAll(sel)].some((e) => e.offsetParent !== null);
    if (up('.say, .camera-btn, .photo-layer, .title-card, .text-card, .clock-card')) return false;
    return up('.choice-layer, .talk-tray, .present, .board, .notebook, .end-screen') || !window.__game.busy;
  });
  await page.waitForTimeout(120);
};
/** Holds the story on a line and takes a picture of it. */
const picture = async (text, name) => {
  await waitFor(`the line “${text}”`, () => window.__stopped, null, 90000);
  await shot(name);
  await page.evaluate(() => { window.__stopAt = null; window.__stopped = false; });
};
const stopAt = (text) => page.evaluate((t) => { window.__stopped = false; window.__stopAt = t; }, text);

/** Taps a thing (`h:phone`, `c:gerald`, `exit:trattoria`) where it's drawn. */
async function use(key) {
  const problem = await page.evaluate((key) => {
    const g = window.__game;
    const exit = key.startsWith('exit:') && g.room.allExits().find((e) => e.to === key.slice(5));
    const pos = exit ? exit.pos : g.room.getTarget(key)?.stand;
    if (!pos) return `nothing called ${key} in ${g.scene.id}`;
    if (!exit && !g.targets.some((t) => t.key === key)) return `${key} can't be used now`;
    const from = [g.room.pos.x, g.room.pos.y];
    if (Math.hypot(pos[0] - from[0], pos[1] - from[1]) > 0.05 && !g.room.findPath(...pos).length) return `Tabby can't walk to ${key} from ${from}`;
    // A step or so away from an exit, or she'd use it before the tap
    if (exit) { const [u, v] = [from[0] - pos[0], from[1] - pos[1]]; const d = Math.hypot(u, v) || 1; const k = Math.min(d, 0.45) / d; const p = g.room.nearestFree(pos[0] + u * k, pos[1] + v * k); g.room.pos.set(...p); }
    else g.room.pos.set(...pos);
    g.room.camSnap = true;
    window.__used = null;
    if (!g.__watched) {
      g.__watched = true;
      const { interact, useExit } = g;
      g.interact = (t) => { window.__used ??= t.key; return interact.call(g, t); };
      g.useExit = (e) => { window.__used ??= `exit:${e.door ?? e.to}`; return useExit.call(g, e); };
    }
    return null;
  }, key);
  if (problem) await fail(problem);
  // The thing is only where it will be tapped once the camera has moved to Tabby.
  await waitFor('the camera to reach Tabby', () => { const { camSnap, camMove } = window.__game.room; return !camSnap && !camMove; });
  await page.waitForTimeout(350);
  const at = await page.evaluate((key) => {
    const { room } = window.__game;
    const p = key.startsWith('exit:') ? null : room.tapPoint(key);
    const r = room.clickRects.filter((c) => (c.targetKey ?? `exit:${c.exitTo}`) === key).at(-1);
    const [x, y] = p ?? [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
    const [sx, sy] = room.projectToStage({ x, y });
    return [Math.max(12, Math.min(1268, sx)), Math.max(12, Math.min(708, sy))];
  }, key);
  await page.mouse.click(...at);
  await waitFor(`${key} to be used (tapped at ${at.map(Math.round)})`, () => window.__used, null, 12000);
  const used = await page.evaluate(() => window.__used);
  if (used !== key) await fail(`tapped ${key} but Tabby used ${used}`);
  await idle();
}
const click = async (sel, text) => {
  const el = page.locator(`${sel}:visible`, text ? { hasText: text } : {}).first();
  await el.click({ timeout: 6000 }).catch(() => fail(`couldn't click ${sel} ${text ?? ''}`));
};
const pick = async (label) => { await click('.choice-btn', label); await idle(); };
const ask = async (...labels) => { for (const l of labels) { await click('.card.topic', l); await idle(); } };
const bye = async () => { await click('.tray-leave'); await idle(); };
const has = async (what, ...ids) => {
  const missing = await page.evaluate(([what, ids]) => ids.filter((i) => !window.__game.state[what].includes(i)), [what, ids]);
  if (missing.length) await fail(`no ${missing} in ${what}`);
};
const inScene = (id) => waitFor(`the scene ${id}`, (id) => window.__game.scene.id === id && !document.querySelector('.fade'), id);
const go = async (door, scene = door) => { await use(`exit:${door}`); await inScene(scene); await idle(); };
/** Shows evidence at the right moment. With `wrong`, tries that first. */
const show = async (ids, wrong) => {
  await waitFor('a clue to be asked for', () => document.querySelector('.present'));
  for (const w of wrong ?? []) await click(`.present [data-evidence="${w}"]`);
  if (wrong) { await click('.present .big-btn'); if (!(await page.locator('.present').count())) await fail('a wrong clue was accepted'); }
  for (const id of ids) await click(`.present [data-evidence="${id}"]`);
  await click('.present .big-btn');
  await idle();
};

const open = async (query) => {
  await page.goto(url + query);
  await waitFor('the game to load', () => window.__game || document.querySelector('.title-screen'));
};

// ------------------------------------------------------------------ the evening: prologue to scene 4
if (plays('evening')) {
  await open('');
  await click('.big-btn', /Start|New game/);
  await idle();
  await shot('01-owlgilvy');
  await use('exit:trattoria'); // not until she knows where she's going
  await use('h:calendar');
  for (const h of ['newspaper', 'bookshelf', 'bus-timetable', 'lanyard', 'client-folder']) await use(`h:${h}`);
  // Every word is found, so the door opens the notebook on the sentence.
  await stopAt('Let’s put together');
  await use('exit:trattoria');
  await picture('Let’s put together', '02-door-line');
  await idle();
  if (!(await page.locator('.case-page h2', { hasText: 'Where am I meant to be?' }).count())) await fail('the door did not open the notebook on the sentence');
  await shot('02-door-sentence');
  await page.getByRole('tab', { name: 'Quests' }).click();
  await shot('02-quests');
  await page.getByRole('tab', { name: 'Cases' }).click();
  await page.getByRole('button', { name: 'Where am I meant to be?' }).click();
  for (const c of ['Bea', 'La Dolce Notte', 'Starlight Mall', 'Suffolk St']) await page.locator('.chips.pick .chip', { hasText: new RegExp(`^${c}$`) }).first().click();
  await shot('03-case-page');
  await page.getByRole('button', { name: 'Check it' }).click();
  await page.waitForTimeout(1500);
  await idle();
  if (await page.locator('.nb-close:visible').count()) await click('.nb-close');
  await has('flags', 'knows-the-way');
  await use('exit:trattoria'); // not without her camera
  await use('h:camera');
  await stopAt('It’s been too long');
  await use('exit:trattoria');
  await picture('too long', '04-dinner');
  await waitFor('Tabby to wake up', () => window.__game.state.flags.includes('event:dinner'), null, 120000);
  await idle();
  await shot('05-after-closing');
  await use('h:tablecloth');
  await use('h:glass');
  await pick('Push it');
  await use('exit:mall-entrance'); // not yet
  await use('h:phone');
  await use('h:checklist');
  await use('h:rota');
  for (const h of ['windows', 'oven', 'garlic', 'kitchen-door', 'volcano', 'gondola', 'wine-rack', 'dessert-trolley', 'coat-stand']) await use(`h:${h}`);
  await use('h:table-meal');
  await pick('Eat it');
  await go('mall-entrance', 'mall');
  await shot('06-hall-after-hours');
  await use('exit:dead-cute'); // shut
  for (const h of ['directory', 'case-dark', 'fountain', 'vacuum']) await use(`h:${h}`);
  await use('h:bunting');
  await pick('Bat a flag');
  await go('mall-entrance');
  await has('flags', 'met:gerald');
  await shot('07-main-entrance');
  for (const h of ['shutters', 'computer', 'palm']) await use(`h:${h}`);
  await use('exit:mall'); // the panel first
  await use('c:gerald');
  await ask('The jammed doors');
  await bye();
  await stopAt('Inside the glass display case');
  await use('h:panel');
  await picture('display case', '08-gathering');
  await waitFor('the investigation', () => window.__game.state.flags.includes('event:gathering'), null, 120000);
  await idle();
}

// ------------------------------------------------------------------ scenes 5 to 12
const WHERE = 'Where were you';
if (plays('investigation')) {
  if (part !== 'all') { await open('?chapter=theft'); await waitFor('the investigation', () => window.__game?.state.flags.includes('event:gathering'), null, 120000); await idle(); }
  await shot('09-investigation');
  for (const h of ['case-smashed', 'broken-glass', 'footprints', 'fountain-basin', 'vacuum-docked', 'mop-bucket', 'bench', 'bin', 'palm']) await use(`h:${h}`);
  await has('photos', 'feather', 'footprints', 'robo-vacuum');
  await use('c:gerald');
  if (await page.locator('.card.topic', { hasText: 'I’ve got the evidence' }).count()) await fail('Gerald takes the evidence too early');
  await ask(WHERE);
  await bye();
  await use('c:alex');
  await ask(WHERE, 'The footprints', 'Anything else');
  await bye();
  await use('exit:juce'); // shut
  await use('exit:library'); // shut

  await go('dead-cute');
  await ask(WHERE, 'How well do you know Alvin');
  await bye();
  for (const h of ['zoe-phone', 'dj-deck', 'clothes-racks']) await use(`h:${h}`);
  await use('h:dance-floor');
  await pick('Dance');
  await shot('10-dead-cute');
  await go('mall');

  await go('sports-store');
  await ask(WHERE, 'Did you notice');
  await bye();
  await use('h:scarf');
  await use('h:ladder');
  await use('h:shoe-pyramid');
  await pick('Nudge one');
  await shot('11-dekittylon');
  await go('mall');

  await go('luxe-hallway');
  for (const h of ['boat-cases', 'owl-portrait']) await use(`h:${h}`);
  await go('luxe');
  await ask(WHERE, 'The feather');
  await bye();
  for (const h of ['model-boat', 'luxe-desk', 'model-boats', 'round-window', 'armchair']) await use(`h:${h}`);
  await shot('12-office');
  await go('luxe-hallway');
  await go('mall');

  await go('brush');
  await ask(WHERE, 'How long have you been');
  await bye();
  for (const h of ['alvin-computer', 'alvin-phone', 'alvin-jacket', 'poems', 'easel', 'paint-shelf']) await use(`h:${h}`);
  await shot('13-brush');
  await go('mall');

  await go('security-room');
  for (const h of ['screens', 'guard-chair', 'guard-desk', 'cork-board']) await use(`h:${h}`);
  await shot('14-security-room');
  await go('mall');

  await go('techcrazee');
  await ask(WHERE, 'Did you see Montegro', 'Anything strange', 'What sort of issues');
  await bye();
  for (const h of ['workbench', 'repair-ticket', 'old-tvs']) await use(`h:${h}`);
  await use('h:toaster');
  await pick('Press the button');
  await shot('15-koalatronics');
  await go('mall');

  await go('janitor-closet');
  for (const h of ['smudge', 'closet-floor', 'mop-bucket', 'boxes']) await use(`h:${h}`);
  await shot('16-supply-closet');
  await click('.notebook-btn');
  await shot('17-quests');
  await page.getByRole('tab', { name: 'Photos' }).click();
  await shot('18-photos');
  await click('.nb-close');
  await go('mall');
  await use('c:gerald');
  await stopAt('Here’s how he did it');
  await click('.card.topic', 'I’ve got the evidence');
  await picture('Here’s how', '19-accusation');
}

// ------------------------------------------------------------------ scenes 13 to 17
if (plays('night')) {
  if (part !== 'all') await open('?chapter=accusation');
  await waitFor('Tabby to wake in the night', () => window.__game?.state.flags.includes('event:wide-awake'), null, 120000);
  await idle();
  await shot('20-library-at-night');
  for (const h of ['sleepers', 'gerald-asleep']) await use(`h:${h}`);
  await go('mall');
  await shot('21-hall-at-night');
  await use('exit:brush'); // shut
  await go('juce');
  for (const h of ['table-empty', 'chalkboard', 'blenders', 'fruit-jars']) await use(`h:${h}`);
  await use('h:ipad');
  await pick('Mango Tango');
  await has('flags', 'has-juice');
  await use('h:table');
  const join = async (a, b, drag) => {
    const [x, y] = [a, b].map((id) => page.locator(`.board [data-evidence="${id}"]`));
    if (drag) await x.dragTo(y);
    else { await x.click(); await y.click(); }
    await idle();
  };
  for (let i = 0; i < 3; i++) await join('photo:footprints', 'photo:toaster');
  if (!/Hint/.test(await page.locator('.board .ev-line').textContent())) await fail('no hint after three wrong pairs');
  await join('photo:zoe-phone', 'photo:alvin-phone', true);
  await has('solved', 'pair:messages');
  await join('photo:alvin-jacket', 'photo:zoe-phone');
  await join('photo:supply-closet', 'photo:robo-vacuum');
  await join('photo:alvin-computer', 'smoothies');
  await shot('22-table');
  await join('photo:toaster', 'photo:alvin-computer');
  await join('photo:security-still', 'photo:feather');
  await join('photo:boarding-pass', 'm-key');
  await has('flags', 'case-dug');
  await go('mall');
  await go('luxe-hallway');
  await shot('23-hallway');
  await use('exit:luxe'); // locked
  await use('h:crooked-panel');
  await shot('24-present');
  await stopAt('An alligator costume hangs');
  await click('.present [data-evidence="m-key"]');
  await click('.present .big-btn');
  await picture('costume', '25-secret-room');
  await stopAt('Then I’ll be quick');
  await picture('quick', '26-reveal');
  await show(['fake-messages'], ['smoothies']);
  await show(['photo:zoe-phone', 'photo:alvin-phone', 'repair-ticket']);
  await show(['photo:toaster']);
  await show(['photo:footprints']);
  await show(['photo:security-still', 'photo:feather']);
  await show(['secret-room']);
  await stopAt('She lifts off the little deck');
  await show(['model-boat']);
  await picture('deck', '27-found');
  await stopAt('Do you want to see my singing toaster');
  await picture('toaster', '28-police');
  await stopAt('Boy, do I have a story');
  await picture('story', '29-bea');
  await stopAt('pleased with itself');
  await picture('pleased', '30-restored');
  await waitFor('THE END', () => document.querySelector('.end-screen'), null, 60000);
  await shot('31-the-end');
}
console.log(JSON.stringify({ part, finished: true, errors }));
await browser.close();
if (errors.length) process.exit(1);
