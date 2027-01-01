// Follow cameras and the spike tour.
import { sample } from '../fight/fight.ts';
import { togglePlay } from '../playback/player.ts';
import { c3 } from './camera3d.ts';
import { state } from '../state.ts';
import type { Agent } from '../types.ts';

export function camFollow(a: Agent | null) {
  if (!a || !a.cur) return;
  const s = a.cur.s;
  const p = sample(a, Math.max(0, state.time - 600)) || s;
  const dx = s[1] - p[1];
  const dy = s[2] - p[2];
  if (Math.hypot(dx, dy) > 40) {
    const want = Math.atan2(dx, dy) + Math.PI;
    let d = want - c3.yaw;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    c3.yaw += d * 0.06;
  }
  c3.tx += (s[1] - c3.tx) * 0.2;
  c3.tz += (s[2] - c3.tz) * 0.2;
  c3.ty += ((s[3] + 120) * state.heightScale - c3.ty) * 0.2;
  c3.pitch += (0.32 - c3.pitch) * 0.1;
  c3.dist += (1100 - c3.dist) * 0.08;
}

export function startTour() {
  if (!state.analysis || !state.analysis.spikes.length) return;
  state.tour = { i: 0, L: state.analysis.spikes.map(s => [Math.max(0, s.t0 - 4000), s.t1 + 2500]) };
  state.time = state.tour.L[0][0];
  if (!state.playing) togglePlay();
}

export function tourTick() {
  if (!state.tour) return;
  const [, b] = state.tour.L[state.tour.i];
  if (state.time > b) {
    state.tour.i++;
    if (state.tour.i >= state.tour.L.length) {
      state.tour = null;
      if (state.playing) togglePlay();
      return;
    }
    state.time = state.tour.L[state.tour.i][0];
  }
}
