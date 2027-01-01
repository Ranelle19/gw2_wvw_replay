// Which side an agent is on, and how that side is named and coloured.
import { COLORS } from '../constants.ts';
import { wvwColour } from '../map/objectives.ts';
import { opt, state } from '../state.ts';
import type { Agent } from '../types.ts';

export const teamCol = (t: number): string => (opt.wvwcol && wvwColour(t)) || COLORS[state.teams[t] ?? 'mute'];

export const teamName = (t: number) =>
  t === -1
    ? 'Enemies'
    : state.teams[t] === 'us'
      ? 'Your side'
      : state.teams[t] === 'ea'
        ? 'Enemy A'
        : state.teams[t] === 'eb'
          ? 'Enemy B'
          : 'Neutral';

export const isUs = (a: Agent) => state.teams[a.t] === 'us';
