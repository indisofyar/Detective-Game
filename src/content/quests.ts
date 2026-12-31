import { pairId } from '../engine/state';
import type { Condition, Quest } from '../engine/types';

// The quest log at the top of the script, in the order the player gets them.

const asked = (who: string): Condition => ({ played: [`${who}:where`] });

/** What Gerald's case needs before Tabby hands it over. Night falls after that and the shops shut, so nothing can be left behind. */
export const EVIDENCE: { label: string; done: Condition }[] = [
  { label: 'The security cameras might have seen something', done: { photos: ['security-still'] } },
  { label: 'Something on the floor by the fountain needs a photo', done: { photos: ['footprints'] } },
  { label: 'Alex reads footprints. I should show him mine', done: { words: ['stamped-footprints'] } },
  { label: 'Something at Dead Cute still needs a photo', done: { photos: ['zoe-phone'] } },
  { label: 'Something at BRUSH still needs a photo', done: { photos: ['alvin-computer', 'alvin-phone', 'alvin-jacket'] } },
  { label: 'Something in the broken glass needs a photo', done: { photos: ['feather'] } },
  { label: 'The robo vacuum by the fountain needs a photo', done: { photos: ['robo-vacuum'] } },
  { label: 'Alex’s supply closet needs a photo', done: { photos: ['supply-closet'] } },
  { label: 'Alex has something else to show me', done: { photos: ['boarding-pass'], words: ['m-key'] } },
  { label: 'Freya noticed something she isn’t saying', done: { words: ['whirring'] } },
  { label: 'Something at Koalatronics is worth reading', done: { words: ['repair-ticket'] } },
];

export const quests: Quest[] = [
  { id: 'forgetting', title: 'Find out what I’m forgetting', start: { flags: ['at-work'] }, done: { words: ['bea'] } },
  {
    id: 'to-the-mall',
    title: 'Get to the Mall',
    start: { words: ['bea'] },
    done: { flags: ['left-work'] },
    steps: [
      { label: 'Work out the place and the bus', done: { flags: ['knows-the-way'] } },
      { label: 'Pick up my camera', done: { words: ['camera'] } },
      { label: 'Leave', done: { flags: ['left-work'] } },
    ],
  },
  {
    id: 'way-out',
    title: 'Get to the main entrance',
    start: { flags: ['woke'] },
    done: { words: ['lockdown'] },
    steps: [
      // What the restaurant's door waits for
      { label: 'Find my phone', done: { words: ['bea-text'] } },
      { label: 'Find the closing checklist', done: { words: ['all-guests-out'] } },
      { label: 'Leave the restaurant', done: { flags: ['left-restaurant'] } },
      { label: 'Cross the hall', done: { flags: ['met:gerald'] } },
      { label: 'Look at the panel by the doors', done: { words: ['lockdown'] } },
    ],
  },
  {
    id: 'talk-to-everyone',
    title: 'Talk to everyone at the mall',
    start: { flags: ['investigating'] },
    steps: [
      { label: 'Zoe, at Dead Cute', done: asked('zoe') },
      { label: 'Freya, at DeKittyLon', done: asked('freya') },
      { label: 'Montegro, in his office', done: asked('montegro') },
      { label: 'Gerald, by the painting', done: asked('gerald-case') },
      { label: 'Alvin, at BRUSH', done: asked('alvin') },
      { label: 'Marcus, at Koalatronics', done: asked('marcus') },
      { label: 'Alex, by the fountain', done: asked('alex') },
    ],
  },
  { id: 'footprints', title: 'Show Alex the footprints', start: { photos: ['footprints'] }, done: { words: ['stamped-footprints'] } },
  {
    id: 'evidence',
    title: 'Bring the evidence to Gerald',
    // The script also waits for the footprints and the security footage. Here they are steps, so nobody is left without a lead.
    start: { played: ['zoe', 'freya', 'montegro', 'gerald-case', 'alvin', 'marcus', 'alex'].map((w) => `${w}:where`) },
    done: { flags: ['evidence-given'] },
    steps: [...EVIDENCE.map((e) => ({ ...e, nudge: true })), { label: 'Show Gerald my notebook', done: { flags: ['evidence-given'] } }],
  },
  { id: 'juice', title: 'Get a juice', start: { flags: ['night-walk'] }, done: { flags: ['has-juice'] } },
  {
    id: 'dig',
    title: 'Dig further into the case',
    start: { flags: ['has-juice'] },
    done: { flags: ['case-dug'] },
    steps: [
      { label: 'Find out where Alvin went after JUCE', done: { solved: [pairId('closet')] } },
      { label: 'Find out who sent the smoothie messages', done: { solved: [pairId('messages'), pairId('laptop')] } },
      { label: 'Find out who’s been driving the robo vacuum', done: { solved: [pairId('closet')] } },
      { label: 'Find out whose feather was in the broken glass', done: { solved: [pairId('robe')] } },
    ],
  },
];
