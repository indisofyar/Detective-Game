import { artUrl } from '../content/art';
import type { CloseUp } from '../engine/types';
import { h } from './dom';

// What Tabby is looking at, drawn big behind the dialogue card. Changing from
// one to a related one (checklist to envelope, reflection to bump) keeps the
// same picture and animates the difference.

const tick = (label: string) => h('li', {}, h('span', { class: 'cu-box' }, '✓'), label);

const views: Record<CloseUp, () => HTMLElement> = {
  checklist: () =>
    h('div', { class: 'cu-podium' },
      h('div', { class: 'cu-envelope' }, h('div', { class: 'cu-flap' }), h('div', { class: 'cu-stamp' }, 'FINAL NOTICE')),
      h('div', { class: 'cu-clipboard' },
        h('div', { class: 'cu-clip' }),
        h('div', { class: 'cu-sheet' }, h('h3', {}, 'Closing checklist'), h('ul', {}, tick('Lights'), tick('Ovens'), tick('Till'), tick('All guests out'))),
      ),
    ),
  'final-notice': () => views.checklist(),
  ottavio: () => h('div', { class: 'cu-portrait' },
    h('img', { src: artUrl('wall.ottavio'), alt: 'Ottavio, a heron in a waistcoat, holding an old cookbook' }),
    h('div', { class: 'cu-plaque' }, 'Ottavio'),
  ),
  reflection: () =>
    h('div', { class: 'cu-window' },
      h('img', { class: 'cu-self smug', src: artUrl('portrait.tabby.smug'), alt: 'Tabby’s reflection' }),
      h('img', { class: 'cu-self worried', src: artUrl('portrait.tabby.worried'), alt: '' }),
      h('div', { class: 'cu-bars' }),
    ),
  bump: () => views.reflection(),
};

const sameThing: Partial<Record<CloseUp, CloseUp>> = { 'final-notice': 'checklist', bump: 'reflection' };

export class CloseUpLayer {
  private el: HTMLElement | null = null;
  private showing: CloseUp | null = null;

  constructor(private overlays: HTMLElement) {}

  show(next: CloseUp | null): void {
    if (this.el && next && sameThing[next] === this.showing) {
      this.el.classList.add(next);
    } else {
      const old = this.el;
      old?.classList.add('out');
      setTimeout(() => old?.remove(), 250);
      this.el = next ? h('div', { class: `close-up ${next}` }, views[next]()) : null;
      if (this.el) this.overlays.append(this.el);
    }
    this.showing = next;
  }
}
