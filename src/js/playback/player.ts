// Play, pause and the frame loop.
import { stopRec } from './recorder.ts';
import { draw } from '../render/draw.ts';
import { perfTick } from '../render/quality.ts';
import { tourTick } from '../render3d/camera-modes.ts';
import { state } from '../state.ts';

export function jump(t: number) {
  state.time = Math.max(0, Math.min(state.fight!.dur, t));
  draw();
}

let last = 0;

export function togglePlay() {
  if (!state.fight) return;
  state.playing = !state.playing;
  if (state.playing && state.time >= state.fight.dur) state.time = state.fight.t0 || 0;
  if (state.playing) {
    last = performance.now();
    requestAnimationFrame(loop);
  }
}

function loop(now: number) {
  if (!state.playing || !state.fight) return;
  perfTick(now - last);
  state.time += (now - last) * state.speed;
  last = now;
  tourTick();
  if (state.time >= state.fight.dur) {
    state.time = state.fight.dur;
    state.playing = false;
    state.tour = null;
    stopRec();
  }
  draw();
  requestAnimationFrame(loop);
}
