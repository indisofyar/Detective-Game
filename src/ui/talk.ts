import { artUrl } from '../content/art';
import { characters } from '../content/characters';
import { conversations } from '../content/conversations';
import { wordById } from '../content/words';
import { check, setFlag } from '../engine/state';
import type { Conversation, Line } from '../engine/types';
import { h } from './dom';
import type { Game } from './game';
import { sound } from './sound';

/**
 * Card conversations: the character's portrait fills the screen, and Tabby
 * plays topic cards, or any word from her notebook, to question them.
 */
export class Talk {
  constructor(private game: Game) {}

  async open(id: string): Promise<void> {
    const conv = conversations[id];
    if (!conv) throw new Error(`No conversation "${id}"`);
    const ch = characters[conv.character];
    const state = this.game.state;

    const portrait = h('img', { class: 'talk-portrait', src: artUrl(ch.portraits.neutral), alt: ch.name, 'data-art': ch.portraits.neutral });
    const tray = h('div', { class: 'talk-tray', hidden: true });
    const view = h('div', { class: 'talk' }, h('div', { class: 'talk-name', style: `color:${ch.color}` }, ch.name), portrait, tray);
    this.game.overlayEl.append(view);

    const prevOnLine = this.game.onLine;
    this.game.onLine = (line: Line) => {
      if (line.who === conv.character) {
        const key = ch.portraits[line.mood ?? 'neutral'] ?? ch.portraits.neutral;
        portrait.src = artUrl(key);
        portrait.dataset.art = key;
      }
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
    while (!(firstTalk && conv.introEnds)) {
      const choice = await this.pickCard(conv, tray, tab, (t) => (tab = t));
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
  }

  private pickCard(
    conv: Conversation,
    tray: HTMLElement,
    tab: 'topics' | 'words',
    setTab: (t: 'topics' | 'words') => void,
  ): Promise<'leave' | { kind: 'card' | 'word'; id: string }> {
    const state = this.game.state;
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
        tray.replaceChildren(
          h('div', { class: 'tray-tabs', role: 'tablist' },
            h('button', { role: 'tab', 'aria-selected': String(current === 'topics'), class: 'tray-tab', onclick: () => draw('topics') }, 'Ask about'),
            h('button', { role: 'tab', 'aria-selected': String(current === 'words'), class: 'tray-tab', onclick: () => draw('words') }, `Show a clue (${state.words.length})`),
            h('button', { class: 'tray-leave', onclick: () => resolve('leave') }, 'Leave'),
          ),
          h('div', { class: 'cards' }, ...(cards.length ? cards : [h('p', { class: 'muted' }, 'Nothing in the notebook yet.')])),
        );
        tray.hidden = false;
      };
      draw(tab);
    });
  }
}

function markPlayed(list: string[], key: string) {
  if (!list.includes(key)) list.push(key);
}
