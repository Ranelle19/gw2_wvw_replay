// Shapes of signature skill areas.

import type { AreaSpec } from '../types.ts';

export const FIELD_COL: Record<string, string | undefined> = {
  Fire: '#ff7a2e',
  Water: '#3fa9ff',
  Dark: '#a15cff',
  Light: '#ffe680',
  Poison: '#7fdc4a',
  Ice: '#8fe9ff',
  Lightning: '#c68cff',
  Smoke: '#9aa3a8',
  Ethereal: '#ff7ad9',
};

// curated looks for well-known WvW skills (shape, colour, radius, seconds, where it sits)
export const AREA_LIB: Record<string, AreaSpec | undefined> = {
  'Well of Corruption': { shape: 'circle', col: '#4fdc6a', r: 240, dur: 5, at: 'target', pulse: true },
  'Well of Suffering': { shape: 'circle', col: '#3fbf6a', r: 240, dur: 5, at: 'target', pulse: true },
  'Well of Darkness': { shape: 'circle', col: '#7a5cff', r: 240, dur: 5, at: 'target', pulse: true },
  'Well of Blood': { shape: 'circle', col: '#ff4d6d', r: 240, dur: 5, at: 'target', pulse: true },
  'Well of Calamity': { shape: 'circle', col: '#56d18a', r: 240, dur: 5, at: 'target', pulse: true },
  Meteor: { shape: 'circle', col: '#ff6a2e', r: 180, dur: 1, at: 'target' },
  'Well of Power': { shape: 'circle', col: '#c46cff', r: 240, dur: 5, at: 'target', pulse: true },
  'Well of Action': { shape: 'circle', col: '#b679d5', r: 240, dur: 3, at: 'target', pulse: true },
  'Well of Recall': { shape: 'circle', col: '#b679d5', r: 240, dur: 3, at: 'target', pulse: true },
  'Well of Eternity': { shape: 'circle', col: '#b679d5', r: 240, dur: 3, at: 'target', pulse: true },
  'Winds of Disenchantment': { shape: 'dome', col: '#ffd23f', r: 360, dur: 5, at: 'self' },
  Feedback: { shape: 'dome', col: '#c46cff', r: 240, dur: 6, at: 'target' },
  Sanctuary: { shape: 'dome', col: '#8fd8ff', r: 240, dur: 4, at: 'self' },
  'Shield of the Avenger': { shape: 'dome', col: '#8fd8ff', r: 240, dur: 5, at: 'self' },
  Veil: { shape: 'wall', col: '#c46cff', r: 300, dur: 6, at: 'front' },
  'Line of Warding': { shape: 'wall', col: '#8fd8ff', r: 300, dur: 5, at: 'front' },
  'Wall of Reflection': { shape: 'wall', col: '#8fd8ff', r: 300, dur: 10, at: 'front' },
  'Meteor Shower': { shape: 'circle', col: '#ff6a2e', r: 360, dur: 9, at: 'target', pulse: true },
  'Static Field': { shape: 'circle', col: '#c68cff', r: 240, dur: 4, at: 'target' },
  'Lava Font': { shape: 'circle', col: '#ff7a2e', r: 180, dur: 4, at: 'target', pulse: true },
  Bubble: { shape: 'dome', col: '#3fa9ff', r: 240, dur: 3, at: 'self' },
};

export const AREA_SHAPES = {
  auto: 'Auto',
  none: 'None',
  circle: 'Ground circle',
  dome: 'Dome / bubble',
  wall: 'Wall',
  cone: 'Cone',
  ring: 'Pulse ring',
};
