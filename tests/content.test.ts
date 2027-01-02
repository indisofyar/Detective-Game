import { describe, expect, it } from 'vitest';
import { art } from '../src/content/art';
import { chapters, rooms } from '../src/content/chapters';
import { characters } from '../src/content/characters';
import { conversations } from '../src/content/conversations';
import { deductions } from '../src/content/deductions';
import { photoById, photos } from '../src/content/photos';
import { boardItems, boardPlaces, pairs } from '../src/content/board';
import { quests } from '../src/content/quests';
import { START_SCENE, scenes } from '../src/content/scenes';
import { backgrounds, type Layer, sounds } from '../src/content/sounds';
import { isProof, words } from '../src/content/words';
import { blanksOf, check, evidence, hasWordsFor, moveWord, newGame, openQuests, pairId, photoSentence, presentsRight, submitSentence, takePhoto } from '../src/engine/state';
import type { Action, Condition, Line } from '../src/engine/types';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const wordIds = new Set(words.map((w) => w.id));

// Collect every reference in the content so typos fail the build.
function walkActions(actions: Action[] | undefined, out: { words: string[]; art: string[]; scenes: string[]; talks: string[]; photos: string[]; lines: Line[]; flags: string[]; evidence: string[] }) {
  for (const a of actions ?? []) {
    if ('say' in a) out.lines.push(...(Array.isArray(a.say) ? a.say : [a.say]));
    if ('give' in a) out.words.push(...a.give);
    if ('goto' in a) out.scenes.push(a.goto);
    if ('talk' in a) out.talks.push(a.talk);
    if ('photo' in a) { out.photos.push(a.photo); if (a.line) out.lines.push(a.line); }
    if ('photoReel' in a) out.art.push(...a.photoReel);
    if ('flag' in a) out.flags.push(a.flag);
    if ('present' in a) out.evidence.push(...a.present.answer.flat());
    if ('choice' in a) for (const o of a.choice.options) walkActions(o.then, out);
  }
}
function condWords(c?: Condition) {
  return c?.words ?? [];
}

const refs = { words: [] as string[], art: [] as string[], scenes: [] as string[], talks: [] as string[], photos: [] as string[], lines: [] as Line[], flags: [] as string[], evidence: [] as string[] };
for (const p of pairs) { walkActions(p.then, refs); refs.evidence.push(...p.items); }
refs.evidence.push(...boardItems);
for (const q of quests) refs.words.push(...condWords(q.start), ...condWords(q.done), ...(q.steps ?? []).flatMap((x) => condWords(x.done)));
for (const s of Object.values(scenes)) {
  refs.art.push(s.background, ...(s.backgroundWhen ?? []).map((b) => b.art));
  walkActions(s.onFirstEnter, refs);
  for (const e of s.events ?? []) { walkActions(e.then, refs); refs.words.push(...condWords(e.when)); }
  for (const hs of s.hotspots) {
    if (hs.art) refs.art.push(hs.art);
    walkActions(hs.look, refs);
    refs.words.push(...condWords(hs.when));
  }
  for (const c of s.characters) {
    if (c.conversation) refs.talks.push(c.conversation);
  }
  for (const e of s.exits) {
    walkActions(e.locked?.then, refs);
    if (e.sentence) refs.lines.push(...e.sentence.ready);
    if (e.shut) refs.lines.push(...e.shut);
    else if (e.then) walkActions(e.then, refs);
    else refs.scenes.push(e.to);
  }
}
for (const conv of Object.values(conversations)) {
  refs.lines.push(...conv.intro, ...conv.greeting, ...conv.shrug);
  walkActions(conv.introThen, refs);
  for (const card of conv.cards) { refs.lines.push(...card.lines); walkActions(card.then, refs); refs.words.push(...condWords(card.when)); }
  for (const [w, replies] of Object.entries(conv.aboutWord)) {
    refs.words.push(w);
    for (const r of replies) { refs.lines.push(...r.lines); walkActions(r.then, refs); refs.words.push(...condWords(r.when)); }
  }
}
for (const d of deductions) {
  refs.words.push(...blanksOf(d).map((b) => b.answer), ...condWords(d.when));
  walkActions(d.onSolve, refs);
}
refs.art.push(...photos.map((p) => p.art));
for (const ch of Object.values(characters)) {
  refs.art.push(
    ch.sprite,
    ...(ch.spriteWalk ? [ch.spriteWalk] : []),
    ...(ch.spriteWalkFrames ?? []),
    ...Object.values(ch.spriteWalkBlinkFrames ?? {}),
    ...Object.values(ch.spriteIdle ?? {}),
    ...Object.values(ch.portraits),
  );
}

describe('content references', () => {
  it('every word id exists', () => {
    expect(refs.words.filter((w) => !wordIds.has(w))).toEqual([]);
  });
  it('every art key is in the manifest, and every manifest file exists', () => {
    expect(refs.art.filter((k) => !(k in art))).toEqual([]);
    const missing = Object.values(art).filter((p) => !existsSync(join(__dirname, '..', 'public', p)));
    expect(missing).toEqual([]);
  });
  it('each pass of a background is under way before the last one ends', () => {
    for (const layer of Object.values(backgrounds).flatMap((bg): readonly Layer[] => bg.layers)) {
      const file = join(__dirname, '..', 'public', sounds[layer.key]);
      const seconds = (statSync(file).size * 8) / 128000; // they're all 128 kbps
      expect(layer.every + layer.fade, layer.key).toBeLessThan(seconds);
    }
  });

  it('every sound file in the manifest exists', () => {
    const missing = Object.values(sounds).filter((p) => !existsSync(join(__dirname, '..', 'public', p)));
    expect(missing).toEqual([]);
  });
  it('every scene and conversation exists', () => {
    expect(refs.scenes.filter((s) => !scenes[s])).toEqual([]);
    expect(refs.talks.filter((t) => !conversations[t])).toEqual([]);
  });
  it('every speaker is tabby, narrator or a character, with a valid mood', () => {
    const bad = refs.lines.filter((l) => {
      if (l.who === 'narrator') return false;
      const ch = characters[l.who];
      return !ch || (l.mood !== undefined && !ch.portraits[l.mood]);
    });
    expect(bad).toEqual([]);
  });
  it('every piece of evidence asked for or on the table can be collected', () => {
    const got = new Set([...refs.photos.map((p) => `photo:${p}`), ...refs.words]);
    expect(refs.evidence.filter((e) => !got.has(e))).toEqual([]);
  });
  it('every flag the story waits for is set somewhere', () => {
    const set = new Set([...refs.flags, ...Object.values(conversations).map((c) => `met:${c.id}`), ...Object.values(scenes).flatMap((s) => (s.events ?? []).map((e) => `event:${e.id}`))]);
    const waits = Object.values(scenes).flatMap((s) => [
      ...s.hotspots.map((x) => x.when), ...s.characters.map((x) => x.when), ...s.exits.flatMap((x) => [x.when, x.locked?.when]),
      ...(s.events ?? []).map((x) => x.when), ...Object.values(s.show ?? {}),
    ]);
    waits.push(...quests.flatMap((q) => [q.start, q.done, ...(q.steps ?? []).map((x) => x.done)]));
    expect([...new Set(waits.flatMap((w) => [...(w?.flags ?? []), ...(w?.notFlags ?? [])]))].filter((f) => !set.has(f))).toEqual([]);
  });
  it('an event that moves to another scene does so last', () => {
    for (const s of Object.values(scenes)) for (const e of s.events ?? []) {
      const at = e.then.findIndex((a) => 'goto' in a);
      expect(at === -1 || at === e.then.length - 1, `${s.id}/${e.id}`).toBe(true);
    }
  });
  it('the restaurant shows what happens instead of narrating it', () => {
    const out = { words: [], art: [], scenes: [], talks: [], photos: [], lines: [] as Line[], flags: [], evidence: [] };
    for (const e of scenes.trattoria.events ?? []) walkActions(e.then, out);
    for (const hs of scenes.trattoria.hotspots) {
      walkActions(hs.look, out);
    }
    for (const e of scenes.trattoria.exits) out.lines.push(...(e.locked?.say ?? []));
    expect(out.lines.filter((l) => l.who === 'narrator')).toEqual([]);
  });
  it('every deduction quip names a real blank and word', () => {
    for (const d of deductions) {
      const blanks = new Set(blanksOf(d).map((b) => b.blank));
      for (const w of d.wrong ?? []) {
        expect(blanks.has(w.blank), `${d.id}/${w.blank}`).toBe(true);
        expect(wordIds.has(w.word), `${d.id}/${w.word}`).toBe(true);
      }
    }
  });
  it('every word in the notebook can be found somewhere', () => {
    const found = new Set(refs.words);
    expect(words.filter((w) => !found.has(w.id)).map((w) => w.id)).toEqual([]);
  });
  it('every chapter starts in a real scene with real words', () => {
    for (const c of chapters) {
      const st = c.state();
      expect(scenes[st.scene], c.id).toBeTruthy();
      expect(st.words.filter((w) => !wordIds.has(w)), c.id).toEqual([]);
      expect(st.photos.filter((p) => !photoById.has(p)), c.id).toEqual([]);
    }
  });
  it('every character has a neutral portrait', () => {
    for (const ch of Object.values(characters)) expect(ch.portraits.neutral).toBeTruthy();
  });
});

describe('contained scenes', () => {
  const contained = Object.values(scenes).filter((s) => s.contained);
  it('are the stores, the closet and the two offices', () => {
    expect(contained.map((s) => s.id)).toEqual(['dead-cute', 'sports-store', 'brush', 'techcrazee', 'juce', 'janitor-closet', 'luxe', 'security-room']);
  });
  it('are all on the chapter screen', () => {
    expect(rooms.map((r) => r.scene)).toEqual(contained.map((s) => s.id));
  });
  it('are only joined to the mall, the manager’s office by its hallway', () => {
    const ids = new Set(contained.map((s) => s.id));
    expect(ids.has(START_SCENE)).toBe(false);
    expect(chapters.filter((c) => ids.has(c.state().scene))).toEqual([]);
    for (const s of contained) expect(s.exits.map((e) => e.to), s.id).toEqual([s.id === 'luxe' ? 'luxe-hallway' : 'mall']);
    for (const s of Object.values(scenes)) if (s.id !== 'mall') expect([...new Set(s.exits.map((e) => e.to).filter((to) => ids.has(to)))], s.id).toEqual(s.id === 'luxe-hallway' ? ['luxe'] : []);
  });
});

describe('deductions', () => {
  it('reports how many blanks are right, and offers the hint after enough tries', () => {
    const d = deductions.find((x) => x.id === 'going-out')!;
    const s = newGame('owlgilvy');
    const r1 = submitSentence(s, d, { who: 'bea', where: 'starlight-mall' });
    expect(r1).toMatchObject({ correct: 1, total: 4, solved: false, showHint: false });
    expect(submitSentence(s, d, { who: 'bea' }).showHint).toBe(true);
    const full = Object.fromEntries(blanksOf(d).map((b) => [b.blank, b.answer]));
    expect(submitSentence(s, d, full).solved).toBe(true);
    expect(s.solved).toContain('going-out');
  });
  it('a door that waits for one names a real page, ready only once every word is found', () => {
    const doors = Object.values(scenes).flatMap((s) => s.exits).filter((e) => e.sentence);
    expect(doors.length).toBeGreaterThan(0);
    for (const e of doors) {
      const d = deductions.find((x) => x.id === e.sentence!.id)!;
      expect(d, e.label).toBeDefined();
      const s = newGame('owlgilvy');
      const answers = blanksOf(d).map((b) => b.answer);
      s.words = answers.slice(1);
      expect(hasWordsFor(s, d)).toBe(false);
      s.words = answers;
      expect(hasWordsFor(s, d)).toBe(true);
    }
  });
});

describe('photos', () => {
  it('are each taken exactly once in the content', () => {
    expect([...refs.photos].sort()).toEqual(photos.map((p) => p.id).sort());
  });
  it('have a sentence whose words can all be found, and quips that name real blanks and words', () => {
    const given = new Set(refs.words);
    for (const p of photos) {
      const blanks = blanksOf(p);
      expect(blanks.length, p.id).toBeGreaterThan(0);
      expect(blanks.filter((b) => !given.has(b.answer)), p.id).toEqual([]);
      for (const w of p.wrong ?? []) expect(blanks.some((b) => b.blank === w.blank && b.answer !== w.word) && wordIds.has(w.word), p.id).toBe(true);
    }
  });
  it('go into the collection once, and their sentence can be solved', () => {
    const s = newGame('trattoria');
    expect(takePhoto(s, 'checklist')).toBe(true);
    expect(takePhoto(s, 'checklist')).toBe(false);
    expect(s.photos).toEqual(['checklist']);
    const sentence = photoSentence(photoById.get('checklist')!);
    expect(submitSentence(s, sentence, { a: 'ottavio' }).solved).toBe(false);
    expect(submitSentence(s, sentence, { a: 'ottavio', b: 'all-guests-out', c: 'under-table' }).solved).toBe(true);
    expect(s.solved).toEqual(['photo:checklist']);
  });
});

describe('evidence', () => {
  it('is joined in pairs that are all on the table', () => {
    for (const p of pairs) for (const id of p.items) expect(boardItems, p.id).toContain(id);
    expect(new Set(pairs.map((p) => [...p.items].sort().join())).size).toBe(pairs.length);
    const all = pairs.map((p) => pairId(p.id));
    expect([...(scenes.juce.events?.[0].when.solved ?? [])].sort()).toEqual(all.sort());
  });
  it('proves a point in any order, and takes either of two when both show it', () => {
    expect(presentsRight(['b', 'a'], ['a', 'b'])).toBe(true);
    expect(presentsRight(['a'], ['a', 'b'])).toBe(false);
    expect(presentsRight(['a', 'c'], ['a', 'b'])).toBe(false);
    expect(presentsRight(['c'], [['b', 'c']])).toBe(true);
  });

  it('offers every clue that answers a question, and leaves out the small talk', () => {
    const answers = refs.evidence.filter((id) => !boardItems.includes(id));
    expect(answers.filter((id) => !isProof(id))).toEqual([]);
    expect(words.filter((w) => isProof(w.id)).length).toBeLessThan(16);
  });
  it('is all there by the reveal', () => {
    const have = evidence(chapters.find((c) => c.id === 'reveal')!.state());
    expect(refs.evidence.filter((e) => !have.includes(e))).toEqual([]);
  });
});

describe('the table at JUCE', () => {
  it('puts both cards of every pair next to each other, on the same row', () => {
    expect([...boardPlaces].sort()).toEqual([...boardItems].sort());
    for (const p of pairs) {
      const [a, b] = p.items.map((id) => boardPlaces.indexOf(id));
      expect([Math.abs(a - b), Math.floor(a / 5) === Math.floor(b / 5)], p.id).toEqual([1, true]);
    }
  });
});

describe('quests', () => {
  it('always give the player something to do from the office to the table at JUCE', () => {
    for (const id of ['wake-up', 'entrance', 'juice']) {
      const st = chapters.find((c) => c.id === id)!.state();
      if (id === 'juice') st.flags.push('night-walk');
      expect(openQuests(st, quests).length, id).toBeGreaterThan(0);
    }
  });

  it('only have signs to places in the main hall', () => {
    const { exits, characters: people, hotspots } = scenes.mall;
    const places = [...exits.map((e) => e.door ?? e.to), ...people.map((c) => `c:${c.id ?? c.character}`), ...hotspots.map((x) => `h:${x.id}`)];
    const signs = quests.flatMap((q) => [q.sign, ...(q.steps ?? []).map((s) => s.sign)]).filter((s) => s !== undefined);
    expect(signs.filter((s) => !places.includes(s.to))).toEqual([]);
  });
});

describe('dragging a word', () => {
  it('fills a blank, replaces, swaps, moves and takes out', () => {
    const filled: Record<string, string | undefined> = {};
    moveWord(filled, 'bea', 'who');
    moveWord(filled, 'suffolk-st', 'where');
    expect(filled).toEqual({ who: 'bea', where: 'suffolk-st' });
    moveWord(filled, 'starlight-mall', 'where');
    expect(filled.where).toBe('starlight-mall');
    moveWord(filled, 'bea', 'where', 'who');
    expect(filled).toEqual({ who: 'starlight-mall', where: 'bea' });
    moveWord(filled, 'bea', 'mall', 'where');
    expect(filled).toEqual({ who: 'starlight-mall', where: undefined, mall: 'bea' });
    moveWord(filled, 'bea', undefined, 'mall');
    expect(filled.mall).toBeUndefined();
  });
});

describe('the slice can be finished', () => {
  // Plays the critical path through state alone: every word each deduction
  // needs must be obtainable before that deduction is required.
  it('every hotspot and character stands inside its room', () => {
    for (const sc of Object.values(scenes)) {
      for (const hs of sc.hotspots) {
        const [x, y, w, hh] = hs.rect;
        expect(x >= 0 && y >= 0 && x + w <= sc.width && y + hh <= 720, `${sc.id}/${hs.id}`).toBe(true);
        if (hs.stand) expect(hs.stand[1] >= sc.floor.top && hs.stand[1] <= sc.floor.bottom, `${sc.id}/${hs.id} stand`).toBe(true);
      }
      for (const c of sc.characters) expect(c.at[0] > 0 && c.at[0] < sc.width, `${sc.id}/${c.character}`).toBe(true);
    }
  });
  it('every deduction answer can be found somewhere in the content', () => {
    const obtainable = new Set(refs.words.filter((w) => wordIds.has(w)));
    for (const d of deductions) for (const b of blanksOf(d)) expect(obtainable.has(b.answer)).toBe(true);
  });
  it('conditions behave', () => {
    const s = newGame('trattoria');
    expect(check(s, { words: ['bea-text'] })).toBe(false);
    s.words.push('bea-text');
    expect(check(s, { words: ['bea-text'], notFlags: ['x'] })).toBe(true);
  });
});
