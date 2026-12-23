import { describe, expect, it } from 'vitest';
import { art } from '../src/content/art';
import { chapters, rooms } from '../src/content/chapters';
import { characters } from '../src/content/characters';
import { conversations } from '../src/content/conversations';
import { deductions } from '../src/content/deductions';
import { photoById, photos } from '../src/content/photos';
import { START_SCENE, coldOpen, scenes } from '../src/content/scenes';
import { sounds } from '../src/content/sounds';
import { words } from '../src/content/words';
import { blanksOf, check, newGame, photoSentence, submitSentence, takePhoto } from '../src/engine/state';
import type { Action, Condition, Line } from '../src/engine/types';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const wordIds = new Set(words.map((w) => w.id));

// Collect every reference in the content so typos fail the build.
function walkActions(actions: Action[] | undefined, out: { words: string[]; art: string[]; scenes: string[]; talks: string[]; photos: string[]; lines: Line[] }) {
  for (const a of actions ?? []) {
    if ('say' in a) out.lines.push(...(Array.isArray(a.say) ? a.say : [a.say]));
    if ('give' in a) out.words.push(...a.give);
    if ('goto' in a) out.scenes.push(a.goto);
    if ('talk' in a) out.talks.push(a.talk);
    if ('photo' in a) { out.photos.push(a.photo); if (a.line) out.lines.push(a.line); }
    if ('photoReel' in a) out.art.push(...a.photoReel);
    if ('choice' in a) for (const o of a.choice.options) walkActions(o.then, out);
  }
}
function condWords(c?: Condition) {
  return c?.words ?? [];
}

const refs = { words: [] as string[], art: [] as string[], scenes: [] as string[], talks: [] as string[], photos: [] as string[], lines: [] as Line[] };
walkActions(coldOpen, refs);
for (const s of Object.values(scenes)) {
  refs.art.push(s.background, ...(s.backgroundWhen ?? []).map((b) => b.art));
  walkActions(s.onFirstEnter, refs);
  for (const hs of s.hotspots) {
    if (hs.art) refs.art.push(hs.art);
    walkActions(hs.look, refs);
    refs.words.push(...condWords(hs.when));
  }
  for (const c of s.characters) {
    refs.talks.push(c.conversation);
  }
  for (const e of s.exits) {
    walkActions(e.locked?.then, refs);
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
  it('the restaurant shows what happens instead of narrating it', () => {
    const out = { words: [], art: [], scenes: [], talks: [], photos: [], lines: [] as Line[] };
    walkActions(coldOpen, out);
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
    for (const s of Object.values(scenes)) if (s.id !== 'mall') expect(s.exits.map((e) => e.to).filter((to) => ids.has(to)), s.id).toEqual(s.id === 'luxe-hallway' ? ['luxe'] : []);
  });
});

describe('deductions', () => {
  it('reports how many blanks are right, and offers the hint after enough tries', () => {
    const d = deductions.find((x) => x.id === 'left-behind')!;
    const s = newGame('trattoria');
    const r1 = submitSentence(s, d, { b1: 'bea-text', b2: 'ottavio' });
    expect(r1).toMatchObject({ correct: 1, total: 3, solved: false, showHint: false });
    const r2 = submitSentence(s, d, { b1: 'bea-text' });
    expect(r2.showHint).toBe(true);
    const full = Object.fromEntries(blanksOf(d).map((b) => [b.blank, b.answer]));
    expect(submitSentence(s, d, full).solved).toBe(true);
    expect(s.solved).toContain('left-behind');
  });
});

describe('photos', () => {
  it('are each taken exactly once in the content', () => {
    expect([...refs.photos].sort()).toEqual(photos.map((p) => p.id).sort());
  });
  it('have a sentence whose words can all be found, and quips that name real blanks and words', () => {
    const given = new Set<string>();
    for (const s of Object.values(scenes)) for (const hs of s.hotspots) for (const a of hs.look) if ('give' in a) a.give.forEach((w) => given.add(w));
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
