import { characters } from '../content/characters';
import { conversations } from '../content/conversations';
import { wordById } from '../content/words';
import { check, setFlag } from '../engine/state';
import type { Conversation, Line } from '../engine/types';
import { h } from './dom';
import type { Game } from './game';
import { namePlate, paperSheet } from './paper';
import { figure } from './portrait';
import { sound } from './sound';

/** How long the taps must have stopped before the cards can be picked. */
const SETTLE_MS = 400;

/**
 * Card conversations. Whoever is talking stands tall beside the paper box: the
 * character on the left, Tabby on the right, with a hand or an elbow over its edge. Tabby plays topic cards, or any
 * word from her notebook, to question them, and the cards come up in the same box.
 */
export class Talk {
  private leaving = false;

  constructor(private game: Game) {}

  /** Ends the conversation once the card being played is over. */
  leave(): void {
    this.leaving = true;
  }

  async open(id: string): Promise<void> {
    const conv = conversations[id];
    if (!conv) throw new Error(`No conversation "${id}"`);
    const ch = characters[conv.character];
    const state = this.game.state;

    const speaker = h('div', { class: 'talk-speaker' });
    const cards = h('div', { class: 'tray-body' });
    const tray = h('div', { class: 'talk-tray', hidden: true }, paperSheet(), namePlate(ch), cards);
    const view = h('div', { class: 'talk' }, tray);
    const front = h('div', { class: 'talk-front' }, speaker); // over the box, which is over everything else
    this.game.overlayEl.append(view, front);
    this.game.stage.classList.add('talking');

    /** Puts one of them beside the box. They slide in when it's their turn, not when their mood changes. */
    let shown = '';
    const show = (who: string, mood = 'neutral') => {
      const { portraits, color } = characters[who];
      const right = who === 'tabby';
      const { img, reach } = figure(who, portraits[mood] ?? portraits.neutral, right ? 'left' : 'right');
      speaker.replaceChildren(img);
      speaker.style.setProperty('--reach', `${reach}px`);
      view.style.setProperty('--glow', color);
      for (const layer of [view, front]) layer.classList.toggle('from-right', right);
      if (who !== shown) {
        speaker.classList.remove('enter');
        void speaker.offsetWidth; // so that the slide starts again
        speaker.classList.add('enter');
      }
      shown = who;
    };
    let mood: string | undefined; // the character's, for when they come back to hear the next question
    show(conv.character);

    const prevOnLine = this.game.onLine;
    this.game.onLine = (line: Line) => {
      for (const layer of [view, front]) layer.classList.toggle('nobody', !characters[line.who]);
      if (line.who === conv.character) mood = line.mood;
      if (characters[line.who]) show(line.who, line.mood);
    };

    const metFlag = `met:${conv.id}`;
    const firstTalk = !state.flags.includes(metFlag);
    if (firstTalk) {
      setFlag(state, metFlag);
      await this.game.say(conv.intro);
      if (conv.introThen) await this.game.run(conv.introThen);
    } else {
      await this.game.say(conv.greeting);
    }

    // The card loop: wait for a card, play it, repeat until Leave.
    let tab: 'topics' | 'words' = 'topics';
    this.leaving = false;
    while (!(firstTalk && conv.introEnds) && !this.leaving) {
      for (const layer of [view, front]) layer.classList.remove('nobody');
      show(conv.character, mood);
      tray.hidden = false;
      this.settle(tray);
      const choice = await this.pickCard(conv, cards, tab, (t) => (tab = t));
      if (choice === 'leave') break;
      tray.hidden = true;
      if (choice.kind === 'card') {
        const card = conv.cards.find((c) => c.id === choice.id)!;
        markPlayed(state.played, `${conv.id}:${card.id}`);
        await this.game.say(card.lines);
        if (card.then) await this.game.run(card.then);
      } else {
        markPlayed(state.played, `${conv.id}:w:${choice.id}`);
        const word = wordById.get(choice.id);
        const reply = conv.aboutWord[choice.id]?.find((r) => check(state, r.when));
        await this.game.say([{ who: 'tabby', text: `What do you know about "${word?.text ?? choice.id}"?` }]);
        if (reply) {
          sound.play('clue.react');
          await this.game.say(reply.lines);
          if (reply.then) await this.game.run(reply.then);
        } else {
          sound.play('clue.shrug');
          await this.game.say(conv.shrug);
        }
      }
      this.game.persist();
    }

    this.game.onLine = prevOnLine;
    view.remove();
    front.remove();
    this.game.stage.classList.remove('talking');
  }

  /** The cards come up where the last line was being tapped, so they ignore taps until those have stopped. */
  private settle(tray: HTMLElement): void {
    const { stage } = this.game;
    tray.classList.add('settling');
    const done = () => {
      tray.classList.remove('settling');
      stage.removeEventListener('pointerdown', again, { capture: true });
    };
    let timer = setTimeout(done, SETTLE_MS);
    const again = () => {
      clearTimeout(timer);
      timer = setTimeout(done, SETTLE_MS);
    };
    stage.addEventListener('pointerdown', again, { capture: true });
  }

  private pickCard(
    conv: Conversation,
    body: HTMLElement,
    tab: 'topics' | 'words',
    setTab: (t: 'topics' | 'words') => void,
  ): Promise<'leave' | { kind: 'card' | 'word'; id: string }> {
    const state = this.game.state;
    // No point in showing clues to somebody with nothing to say about any of them.
    const answers = state.words.some((id) => conv.aboutWord[id]?.some((r) => check(state, r.when)));
    return new Promise((resolve) => {
      const draw = (current: 'topics' | 'words') => {
        setTab(current);
        const cards =
          current === 'topics'
            ? conv.cards
                .filter((c) => check(state, c.when))
                .map((c) => {
                  const played = state.played.includes(`${conv.id}:${c.id}`);
                  return h('button', { class: `card topic${played ? ' played' : ''}`, onclick: () => { sound.play('talk.card'); resolve({ kind: 'card', id: c.id }); } }, c.label);
                })
            : state.words.map((id) => {
                const w = wordById.get(id);
                const played = state.played.includes(`${conv.id}:w:${id}`);
                return h('button', { class: `card word kind-${w?.kind}${played ? ' played' : ''}`, onclick: () => { sound.play('talk.card'); resolve({ kind: 'word', id }); } }, w?.text ?? id);
              });
        body.replaceChildren(
          h('div', { class: 'tray-tabs', role: 'tablist' },
            h('button', { role: 'tab', 'aria-selected': String(current === 'topics'), class: 'tray-tab', onclick: () => draw('topics') }, 'Ask about'),
            answers ? h('button', { role: 'tab', 'aria-selected': String(current === 'words'), class: 'tray-tab', onclick: () => draw('words') }, `Show a clue (${state.words.length})`) : '',
            h('button', { class: 'tray-leave', onclick: () => resolve('leave') }, 'Leave'),
          ),
          h('div', { class: 'cards' }, ...(cards.length ? cards : [h('p', { class: 'muted' }, 'Nothing in the notebook yet.')])),
        );
      };
      draw(tab);
    });
  }
}

function markPlayed(list: string[], key: string) {
  if (!list.includes(key)) list.push(key);
}
