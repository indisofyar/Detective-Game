import { h } from './dom';

/** Asks before something replaces the player's save. Shared by the title screen and the pause menu. */
export function eraseWarning(action: string, yes: () => void, no: () => void): HTMLElement[] {
  return [
    h('h2', { class: 'pause-title' }, `${action}?`),
    h('p', { class: 'erase-text' }, 'This erases your saved game.'),
    h('button', { class: 'big-btn', onclick: no }, 'Keep my game'),
    h('button', { class: 'big-btn secondary', onclick: yes }, action),
  ];
}
