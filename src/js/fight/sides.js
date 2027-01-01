// Which side an agent is on, and how that side is named and coloured.
import { COLORS } from '../constants.js';
import { wvwColour } from '../map/objectives.js';
import { opt, state } from '../state.js';

/** @type {(team: number) => string} */
export const teamCol = t =>
  opt.wvwcol && wvwColour(t)
    ? wvwColour(t)
    : state.teams[t] === 'us'
      ? COLORS.us
      : state.teams[t] === 'ea'
        ? COLORS.ea
        : state.teams[t] === 'eb'
          ? COLORS.eb
          : COLORS.mute;

export const teamName = t =>
  t === -1
    ? 'Enemies'
    : state.teams[t] === 'us'
      ? 'Your side'
      : state.teams[t] === 'ea'
        ? 'Enemy A'
        : state.teams[t] === 'eb'
          ? 'Enemy B'
          : 'Neutral';

export const isUs = a => state.teams[a.t] === 'us';
