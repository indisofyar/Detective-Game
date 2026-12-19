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
    sprite: 'sprite.tabby',
    spriteWalk: 'sprite.tabby.walk',
    spriteFaces: 'right',
    color: '#f0a646',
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
    spriteFaces: 'left',
    color: '#9fc7d6',
  },
};
