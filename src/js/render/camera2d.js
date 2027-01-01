// 2D camera: map to screen and back.
import { canvas } from './canvas.js';
import { state } from '../state.js';
import { overlay, panelW, safeB } from '../ui/minimap.js';
import { $ } from '../util/dom.js';

export const cam = { x: 0, y: 0, z: 0.05 };

export function fit() {
  const pts = state.players.flatMap(a => a.tr);
  if (!pts.length) return;
  const xs = pts.map(p => p[1]).sort((a, b) => a - b);
  const ys = pts.map(p => p[2]).sort((a, b) => a - b);
  const q = (r, f) => r[Math.floor(r.length * f)];
  const xa = q(xs, 0.03);
  const xb = q(xs, 0.97);
  const ya = q(ys, 0.03);
  const yb = q(ys, 0.97);
  const pw = panelW();
  const sb = safeB();
  const top = overlay() ? $('header.top').offsetHeight + 50 : 0;
  const W = canvas.clientWidth - pw;
  const H = canvas.clientHeight - sb - top;
  cam.z = Math.min(W / ((xb - xa) * 1.25 + 400), H / ((yb - ya) * 1.25 + 400));
  cam.x = (xa + xb) / 2 - pw / 2 / cam.z;
  cam.y = (ya + yb) / 2 + (sb / 2 - top / 2) / cam.z;
}

export const W2S = (x, y) => [
  (x - cam.x) * cam.z + canvas.clientWidth / 2,
  (y - cam.y) * cam.z + canvas.clientHeight / 2,
];

export const S2W = (sx, sy) => [
  (sx - canvas.clientWidth / 2) / cam.z + cam.x,
  (sy - canvas.clientHeight / 2) / cam.z + cam.y,
];
