// Updates the panels after each drawn frame.
import { drawn, state } from '../state.js';
import { tickClocks } from './clock.ts';
import { renderKillFeed } from './kill-feed.js';
import { renderPress } from './pressure-panel.js';
import { renderScore } from './scoreboard.js';
import { renderHud } from './squad-frames.js';

export function updPanels() {
  tickClocks();
  renderScore();
  renderKillFeed();
  renderHud();
  if (state.tab === 'spikes' && Math.floor(state.time / 250) !== drawn.pressure) renderPress();
}
