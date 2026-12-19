import type { Character } from '../engine/types';

export const characters: Record<string, Character> = {
  tabby: {
    id: 'tabby',
    name: 'Tabby',
    portraits: {
      neutral: 'portrait.tabby.neutral',
      worried: 'portrait.tabby.worried',
      smug: 'portrait.tabby.smug',
    },
    sprite: 'portrait.tabby.neutral',
    color: '#ffb347',
  },
  gerald: {
    id: 'gerald',
    name: 'Gerald',
    portraits: {
      neutral: 'portrait.gerald.neutral',
      sleepy: 'portrait.gerald.sleepy',
      nervous: 'portrait.gerald.nervous',
    },
    sprite: 'sprite.gerald',
    color: '#9fc7d6',
  },
  mortimer: {
    id: 'mortimer',
    name: 'Mortimer',
    portraits: {
      neutral: 'portrait.mortimer.neutral',
      nervous: 'portrait.mortimer.nervous',
      proud: 'portrait.mortimer.proud',
    },
    sprite: 'sprite.mortimer',
    color: '#e7a1a0',
  },
};
