// Colours and names shared by several views.

import type { Profession } from './types.ts';

export const PROF_COLORS: Partial<Record<Profession, string>> = {
  Guardian: '#72c1d9',
  Warrior: '#ffd166',
  Engineer: '#d09c59',
  Ranger: '#8cdc82',
  Thief: '#c08f95',
  Elementalist: '#f68a87',
  Mesmer: '#b679d5',
  Necromancer: '#52a76f',
  Revenant: '#d16e5a',
};

export const RESULT_NAMES = {
  0: 'hit',
  1: 'crit',
  2: 'glance',
  3: 'blocked',
  4: 'evaded',
  5: 'interrupt',
  6: 'invulnerable',
  7: 'blinded',
  8: 'killing blow',
  9: 'downed',
};

export const COLORS = {
  bg: '#12171a',
  line: '#2a343a',
  ink: '#e6ece9',
  mute: '#a3b1b0',
  us: '#3fd0c0',
  ea: '#ff5f5a',
  eb: '#f0b43c',
};

export const MAPNAMES: Record<number, string | undefined> = {
  38: 'Eternal Battlegrounds',
  95: 'Green Alpine BL',
  96: 'Blue Alpine BL',
  1099: 'Red Desert BL',
  1102: 'Green Desert BL',
  1143: 'Blue Desert BL',
  899: 'Obsidian Sanctum',
  968: 'Edge of the Mists',
  1315: 'Armistice Bastion',
  1651: 'Seared Borderlands',
  1652: 'Seared Borderlands',
  1654: 'Seared Borderlands',
};

/** Change it to show the What's new dialog again. */
export const NEWS_VERSION = '2026-12-13';
