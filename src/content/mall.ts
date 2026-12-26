import type { Exit, Line, Scene } from '../engine/types';
import { storeScenes } from './stores';

// The mall's main hall: every store opens off it. Where things stand is in
// src/ui/mall.ts. A store's door opens by itself once its scene has an exit
// back to 'mall'; until then Tabby finds it shut.
//
// Except for the coins and the sock, the lines are first drafts, not from the script.

function store(id: string, label: string, side: Exit['side'], shut: string): Exit {
  const open = storeScenes[id]?.exits.some((e) => e.to === 'mall');
  const line: Line = { who: 'tabby', text: shut };
  return { to: id, label, side, spawn: [840, 600], ...(open ? {} : { shut: [line] }) };
}

export const mall: Scene = {
  id: 'mall',
  name: 'Starlight Mall',
  background: 'bg.mall-left',
  width: 1697,
  floor: { top: 505, bottom: 700 },
  spawn: [840, 640],
  onFirstEnter: [
    { say: { who: 'tabby', mood: 'worried', text: 'The whole mall, at night, with nobody in it.' } },
    { say: { who: 'tabby', text: '...So why are half the lights still on?' } },
  ],
  hotspots: [
    {
      id: 'fountain',
      label: 'Fountain',
      rect: [0, 0, 1, 1],
      look: [{ say: { who: 'tabby', text: 'Coins, a lot of coins, and a sock. Nobody knows why there’s a sock.' } }],
    },
    {
      id: 'painting',
      label: 'Covered painting',
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'cloth.rustle' }, { say: [
        { who: 'tabby', text: '“The Moaning Lizard.” A very big painting under a very big cloth.' },
        { who: 'tabby', mood: 'smug', text: 'I’ve had enough trouble under cloths for one night.' },
      ] }],
    },
    {
      id: 'directory',
      label: 'Mall map',
      rect: [0, 0, 1, 1],
      look: [{ say: { who: 'tabby', text: '“You are here.” Unfortunately, yes.' } }],
    },
    {
      id: 'bench',
      label: 'Bench',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ say: { who: 'tabby', text: 'A good bench for a long wait. I’ve got nine hours.' } }],
    },
    {
      id: 'bin',
      label: 'Bin',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ say: { who: 'tabby', text: 'One banana peel. Not suspicious. Not yet.' } }],
    },
    {
      id: 'palm',
      label: 'Palm',
      quiet: true,
      rect: [0, 0, 1, 1],
      look: [{ sfx: 'palm' }, { say: { who: 'tabby', text: 'Also plastic. Gerald must be so proud.' } }],
    },
  ],
  characters: [{ character: 'alex', at: [980, 560], height: 176, facing: 'left', conversation: 'alex' }],
  exits: [
    { to: 'trattoria', label: 'La Dolce Notte', side: 'left', spawn: [1560, 600] },
    store('dead-cute', 'Dead Cute', 'left', 'I can hear music in there. Very sad music. I’ll come back.'),
    store('sports-store', 'DeKittyLon', 'left', 'Locked. The window display is alarmingly tidy.'),
    store('security-room', 'Security', 'left', 'Locked, with a keypad. Of course the security room is secure.'),
    store('brush', 'BRUSH', 'right', 'The art store. The glass doors won’t slide open for me.'),
    store('janitor-closet', 'Janitor’s closet', 'right', 'Locked. It smells of mop.'),
    store('juce', 'JUCE', 'right', 'Something in there just whirred. I’ll come back when I’m braver.'),
    store('techcrazee', 'Koalatronics', 'right', 'Forty televisions, all watching me. Not yet.'),
    store('luxe-hallway', 'Small door', 'right', 'No sign, no window. Somebody doesn’t want this door noticed. It’s locked.'),
    { to: 'mall-entrance', label: 'Main entrance', side: 'right', front: true, spawn: [200, 640] },
  ],
};
