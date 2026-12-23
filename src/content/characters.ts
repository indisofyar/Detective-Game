import type { Character } from '../engine/types';

export const characters: Record<string, Character> = {
  tabby: {
    id: 'tabby',
    name: 'Tabby',
    portraits: {
      neutral: 'portrait.tabby.neutral',
      happy: 'portrait.tabby.happy',
      worried: 'portrait.tabby.worried',
      smug: 'portrait.tabby.smug',
    },
    sprite: 'sprite.tabby',
    spriteWalk: 'sprite.tabby.walk',
    spriteWalkFrames: [
      'sprite.tabby.walk.1',
      'sprite.tabby.walk.2',
      'sprite.tabby.walk.3',
      'sprite.tabby.walk.4',
      'sprite.tabby.walk.5',
      'sprite.tabby.walk.6',
      'sprite.tabby.walk.7',
      'sprite.tabby.walk.8',
    ],
    spriteWalkBlinkFrames: {
      1: 'sprite.tabby.walk.2.blink',
      5: 'sprite.tabby.walk.6.blink',
    },
    spriteIdle: {
      blink: 'sprite.tabby.idle.blink',
      tail: 'sprite.tabby.idle.tail',
    },
    spriteFaces: 'right',
    color: '#eab445',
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
    color: '#c8d2ec',
  },
  bea: {
    id: 'bea',
    name: 'Bea',
    portraits: {
      neutral: 'portrait.bea.neutral',
    },
    sprite: 'sprite.bea',
    spriteFaces: 'right',
    color: '#f0b878',
  },
  roz: {
    id: 'roz',
    name: 'Roz',
    portraits: {
      neutral: 'portrait.roz.neutral',
    },
    sprite: 'sprite.roz',
    spriteFaces: 'left',
    color: '#c6d0e8',
  },
  dot: {
    id: 'dot',
    name: 'Dot',
    portraits: {
      neutral: 'portrait.dot.neutral',
    },
    sprite: 'sprite.dot',
    spriteFaces: 'left',
    color: '#e59a7c',
  },
  zoe: {
    id: 'zoe',
    name: 'Zoe',
    portraits: {
      neutral: 'portrait.zoe.neutral',
      excited: 'portrait.zoe.excited',
      sheepish: 'portrait.zoe.sheepish',
    },
    sprite: 'sprite.zoe',
    spriteFaces: 'left',
    color: '#cbb2ee',
  },
  freya: {
    id: 'freya',
    name: 'Freya',
    portraits: {
      neutral: 'portrait.freya.neutral',
      startled: 'portrait.freya.startled',
      distressed: 'portrait.freya.distressed',
    },
    sprite: 'sprite.freya',
    spriteFaces: 'left',
    color: '#f3b6c8',
  },
};
