import { artUrl } from '../content/art';
import type { CloseUp } from '../engine/types';
import { h } from './dom';

// What Tabby is looking at, drawn big behind the dialogue card. Changing from
// one to a related one (reflection to bump) keeps the
// same picture and animates the difference.

const picture = (id: string, alt: string) => h('div', { class: 'cu-picture' }, h('img', { src: artUrl(`closeup.${id}`), alt }));

const views: Record<CloseUp, () => HTMLElement> = {
  checklist: () =>
    h('div', { class: 'cu-podium' },
      h('img', { src: artUrl('closeup.desk'), alt: '' }),
      h('img', { class: 'cu-clipboard', src: artUrl('closeup.clipboard'), alt: 'Closing checklist: lights, ovens, till and all guests out, all ticked and signed with a looping O' }),
    ),
  calendar: () => picture('calendar', 'A wall calendar for October, with every day before the 17th crossed off. The 17th is circled three times in red pen: “Dinner w/ Bea!!”'),
  newspaper: () => picture('newspaper', 'A newspaper with the headline “MONA LIZARD UNVEILED AT STARLIGHT MALL”, over a photo of a painting in a plain gold frame: a round lizard with rosy cheeks and a wobbly smile, sitting like the Mona Lisa'),
  'secret-room': () => picture('secret-room', 'A tiny secret room: an alligator costume on a hook, a remote control labelled VACUUM, a packet of Drowsamba and an insurance claim'),
  'galleon-open': () => picture('galleon-open', 'The model galleon with its deck lifted off, and the painting rolled up inside the hull'),
  reflection: () =>
    h('div', { class: 'cu-window' },
      h('img', { class: 'cu-self smug', src: artUrl('portrait.tabby.smug'), alt: 'Tabby’s reflection' }),
      h('img', { class: 'cu-self worried', src: artUrl('portrait.tabby.worried'), alt: '' }),
      h('div', { class: 'cu-bars' }),
    ),
  bump: () => views.reflection(),
};

const sameThing: Partial<Record<CloseUp, CloseUp>> = { bump: 'reflection' };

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
