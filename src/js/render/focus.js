// Fight focus: only the area around the squad is drawn.
import { lifeState, sample } from '../fight/fight.js';
import { groundPoly } from './areas.js';
import { W2S, cam } from './camera2d.js';
import { canvas, ctx } from './canvas.js';
import { draw } from './draw.js';
import { c3 } from '../render3d/camera3d.js';
import { groundAt } from '../render3d/terrain.js';
import { opt, state } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { $ } from '../util/dom.js';

let FOCP = null;

export function focusNow() {
  const m = opt.focus;
  if (!m || m === 'off' || !state.fight) return null;
  const r = +opt.focusR || 6000;
  if (m === 'pin') {
    if (!FOCP || FOCP[2] !== state.fight.mapid) return null;
    return { x: FOCP[0], y: FOCP[1], r };
  }
  const xs = [];
  const ys = [];
  for (const a of state.players) {
    if (!a.sq) continue;
    const s = sample(a, state.time);
    if (!s || lifeState(a, state.time) === 'dead') continue;
    xs.push(s[1]);
    ys.push(s[2]);
  }
  if (!xs.length) {
    for (const a of state.players) {
      const s = sample(a, state.time);
      if (s && lifeState(a, state.time) !== 'dead') {
        xs.push(s[1]);
        ys.push(s[2]);
      }
    }
  }
  if (!xs.length) return state.focusSmooth ? { x: state.focusSmooth.x, y: state.focusSmooth.y, r } : null;
  xs.sort((a, b) => a - b);
  ys.sort((a, b) => a - b);
  const tx = xs[xs.length >> 1];
  const ty = ys[ys.length >> 1];
  if (
    !state.focusSmooth ||
    Math.abs(state.focusSmooth.t - state.time) > 1500 ||
    Math.hypot(tx - state.focusSmooth.x, ty - state.focusSmooth.y) > r * 0.8
  ) {
    state.focusSmooth = { x: tx, y: ty, t: state.time };
  } else {
    state.focusSmooth.x += (tx - state.focusSmooth.x) * 0.12;
    state.focusSmooth.y += (ty - state.focusSmooth.y) * 0.12;
    state.focusSmooth.t = state.time;
  }
  return { x: state.focusSmooth.x, y: state.focusSmooth.y, r };
}

export const outF = (x, y, m = 0) =>
  state.focusCircle && Math.hypot(x - state.focusCircle.x, y - state.focusCircle.y) > state.focusCircle.r + m;

export function drawFocus2D() {
  if (!state.focusCircle) return;
  const [sx, sy] = W2S(state.focusCircle.x, state.focusCircle.y);
  const r = state.focusCircle.r * cam.z;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,13,.62)';
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(sx, sy, r, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.strokeStyle = '#ffd36acc';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, 7);
  ctx.stroke();
  ctx.restore();
}

export function drawFocus3D() {
  if (!state.focusCircle) return;
  const g = groundAt(state.focusCircle.x, state.focusCircle.y) ?? 0;
  const pts = groundPoly(state.focusCircle.x, state.focusCircle.y, state.focusCircle.r, g);
  if (!pts) return;
  ctx.save();
  ctx.strokeStyle = '#ffd36acc';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function setFocus(m, quiet) {
  if (m === 'pin' && state.fight) {
    const c = state.view3d ? [c3.tx, c3.tz] : [cam.x, cam.y];
    FOCP = [c[0], c[1], state.fight.mapid];
  }
  opt.focus = m;
  state.focusSmooth = null;
  const s = $('#focusSel');
  if (s) s.value = m;
  const b = $('#focusBtn');
  if (b) b.setAttribute('aria-pressed', m !== 'off');
  if (!quiet && m !== 'off') {
    alertBox(
      m === 'pin'
        ? 'Fight focus pinned here: only this circle is drawn. Change the size in Layers.'
        : 'Fight focus on: only the area around your squad is drawn (F to turn off).',
    );
  }
  if (!state.playing) draw();
}
