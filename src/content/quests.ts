import { pairId } from '../engine/state';
import type { Condition, Quest, QuestStep } from '../engine/types';

// The quest log at the top of the script, in the order the player gets them.

const asked = (who: string): Condition => ({ played: [`${who}:where`] });

/** What Gerald's case needs before Tabby hands it over. Night falls after that and the shops shut, so nothing can be left behind. */
export const EVIDENCE: QuestStep[] = [
  { label: 'The security cameras might have seen something', done: { photos: ['security-still'] }, sign: { to: 'security-room', label: 'Security room' } },
  { label: 'Something on the floor by the fountain needs a photo', done: { photos: ['footprints'] }, sign: { to: 'h:footprints', label: 'Something on the floor' } },
  { label: 'Alex reads footprints. I should show him mine', done: { words: ['stamped-footprints'] }, sign: { to: 'c:alex', label: 'Alex' } },
  { label: 'Something at Dead Cute still needs a photo', done: { photos: ['zoe-phone'] }, sign: { to: 'dead-cute', label: 'Dead Cute' } },
  { label: 'Something at BRUSH still needs a photo', done: { photos: ['alvin-computer', 'alvin-phone', 'alvin-jacket'] }, sign: { to: 'brush', label: 'BRUSH' } },
  { label: 'Something in the broken glass needs a photo', done: { photos: ['feather'] }, sign: { to: 'h:broken-glass', label: 'The broken glass' } },
  { label: 'The robo vacuum by the fountain needs a photo', done: { photos: ['robo-vacuum'] }, sign: { to: 'h:vacuum-docked', label: 'The robo vacuum' } },
  { label: 'Alex’s supply closet needs a photo', done: { photos: ['supply-closet'] }, sign: { to: 'janitor-closet', label: 'Supply closet' } },
  { label: 'Alex has something else to show me', done: { photos: ['boarding-pass'], words: ['m-key'] }, sign: { to: 'c:alex', label: 'Alex' } },
  { label: 'Freya noticed something she isn’t saying', done: { words: ['whirring'] }, sign: { to: 'sports-store', label: 'Freya, at DeKittyLon' } },
  { label: 'Something at Koalatronics is worth reading', done: { words: ['repair-ticket'] }, sign: { to: 'techcrazee', label: 'Koalatronics' } },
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
      { label: 'Cross the hall', done: { flags: ['met:gerald'] }, sign: { to: 'mall-entrance', label: 'Main entrance' } },
      { label: 'Look at the panel by the doors', done: { words: ['lockdown'] }, sign: { to: 'mall-entrance', label: 'Main entrance' } },
    ],
  },
  {
    id: 'talk-to-everyone',
    title: 'Talk to everyone at the mall',
    start: { flags: ['investigating'] },
    steps: [
      { label: 'Zoe, at Dead Cute', done: asked('zoe'), sign: { to: 'dead-cute', label: 'Zoe, at Dead Cute' } },
      { label: 'Freya, at DeKittyLon', done: asked('freya'), sign: { to: 'sports-store', label: 'Freya, at DeKittyLon' } },
      { label: 'Montegro, in his office', done: asked('montegro'), sign: { to: 'luxe-hallway', label: 'Montegro, in his office' } },
      { label: 'Gerald, by the painting', done: asked('gerald-case'), sign: { to: 'c:gerald', label: 'Gerald, by the painting' } },
      { label: 'Alvin, at BRUSH', done: asked('alvin'), sign: { to: 'brush', label: 'Alvin, at BRUSH' } },
      { label: 'Marcus, at Koalatronics', done: asked('marcus'), sign: { to: 'techcrazee', label: 'Marcus, at Koalatronics' } },
      { label: 'Alex, by the fountain', done: asked('alex'), sign: { to: 'c:alex', label: 'Alex, by the fountain' } },
    ],
  },
  { id: 'footprints', title: 'Show Alex the footprints', start: { photos: ['footprints'] }, done: { words: ['stamped-footprints'] }, sign: { to: 'c:alex', label: 'Alex' } },
  {
    id: 'evidence',
    title: 'Bring the evidence to Gerald',
    // The script also waits for the footprints and the security footage. Here they are steps, so nobody is left without a lead.
    start: { played: ['zoe', 'freya', 'montegro', 'gerald-case', 'alvin', 'marcus', 'alex'].map((w) => `${w}:where`) },
    done: { flags: ['evidence-given'] },
    steps: [...EVIDENCE.map((e) => ({ ...e, nudge: true })), { label: 'Show Gerald my notebook', done: { flags: ['evidence-given'] }, sign: { to: 'c:gerald', label: 'Gerald, by the painting' } }],
  },
  { id: 'juice', title: 'Get a juice', start: { flags: ['night-walk'] }, done: { flags: ['has-juice'] }, sign: { to: 'juce', label: 'JUCE' } },
  {
    id: 'dig',
    title: 'Dig further into the case',
    sign: { to: 'juce', label: 'JUCE' },
    start: { flags: ['has-juice'] },
    done: { flags: ['case-dug'] },
    steps: [
      { label: 'Sit down and look at the evidence', done: { flags: ['sat-down'] } },
      { label: 'Find out where Alvin went after JUCE', done: { solved: [pairId('closet')] } },
      { label: 'Find out who sent the smoothie messages', done: { solved: [pairId('messages'), pairId('laptop')] } },
      { label: 'Find out who’s been driving the robo vacuum', done: { solved: [pairId('closet')] } },
      { label: 'Find out whose feather was in the broken glass', done: { solved: [pairId('robe')] } },
    ],
  },
  {
    id: 'm-key',
    title: 'Find the door the M key opens',
    start: { flags: ['case-dug'] },
    done: { words: ['secret-room'] },
    sign: { to: 'luxe-hallway', label: 'Montegro’s hallway' },
  },
];
