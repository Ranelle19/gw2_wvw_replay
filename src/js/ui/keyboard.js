// Playback and camera keys.
import { togglePlay } from '../playback/player.js';
import { draw } from '../render/draw.js';
import { c3 } from '../render3d/camera3d.js';
import { groundAt } from '../render3d/terrain.js';
import { state } from '../state.js';
import { $ } from '../util/dom.js';

export function initKeyboard() {
  $('#play').onclick = togglePlay;
  document.addEventListener('keydown', e => {
    if (!state.fight || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (state.view3d && /^[wasdqe]$/i.test(e.key)) {
      const k = e.key.toLowerCase();
      const st = c3.dist * 0.06;
      const fx = -Math.sin(c3.yaw);
      const fz = -Math.cos(c3.yaw);
      state.selected = null;
      if (k === 'w') {
        c3.tx += fx * st;
        c3.tz += fz * st;
      }
      if (k === 's') {
        c3.tx -= fx * st;
        c3.tz -= fz * st;
      }
      if (k === 'a') {
        c3.tx += fz * st;
        c3.tz -= fx * st;
      }
      if (k === 'd') {
        c3.tx -= fz * st;
        c3.tz += fx * st;
      }
      if (k === 'q') c3.yaw += 0.08;
      if (k === 'e') c3.yaw -= 0.08;
      const g = groundAt(c3.tx, c3.tz);
      if (g !== null) c3.ty += (g * state.heightScale - c3.ty) * 0.5;
      if (!state.playing) draw();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    }
    if (e.key === 'ArrowRight') {
      state.time = Math.min(state.fight.dur, state.time + 5000);
      draw();
    }
    if (e.key === 'ArrowLeft') {
      state.time = Math.max(0, state.time - 5000);
      draw();
    }
    if (e.key === '.') {
      state.time = Math.min(state.fight.dur, state.time + 200);
      draw();
    }
    if (e.key === ',') {
      state.time = Math.max(0, state.time - 200);
      draw();
    }
  });
}
