// Play, pause and the frame loop.
import { stopRec } from './recorder.js';
import { draw } from '../render/draw.js';
import { perfTick } from '../render/quality.js';
import { tourTick } from '../render3d/camera-modes.js';
import { drawn, state } from '../state.js';
import { $ } from '../util/dom.js';

export function jump(t) {
  state.time = Math.max(0, Math.min(state.fight.dur, t));
  drawn.feed = drawn.roster = '';
  draw();
}

let last = 0;

export const togglePlay = () => {
  if (!state.fight) return;
  state.playing = !state.playing;
  if (state.playing && state.time >= state.fight.dur) state.time = state.fight.t0 || 0;
  $('#play').textContent = state.playing ? '❚❚ Pause' : '▶ Play';
  if (state.playing) {
    last = performance.now();
    requestAnimationFrame(loop);
  }
};

function loop(now) {
  if (!state.playing) return;
  perfTick(now - last);
  state.time += (now - last) * +$('#speed').value;
  last = now;
  tourTick();
  if (state.time >= state.fight.dur) {
    state.time = state.fight.dur;
    state.playing = false;
    $('#play').textContent = '▶ Play';
    state.tour = null;
    stopRec();
  }
  draw();
  requestAnimationFrame(loop);
}
