// Draws objectives and territories.
import { COLORS } from '../constants.ts';
import { imgOf } from '../fight/skills.ts';
import { c2g } from '../map/map-info.ts';
import { objColour, ownerAt, wvwColour, wvwName } from '../map/objectives.ts';
import { rec } from '../playback/recorder.ts';
import { W2S } from './camera2d.ts';
import { ctx } from './canvas.ts';
import { P3 } from '../render3d/camera3d.ts';
import { GL } from '../render3d/gl.ts';
import { groundNear } from '../render3d/terrain.ts';
import { groundAt } from '../render3d/terrain.ts';
import { opt, state } from '../state.ts';
import type { Objective, Sector } from '../types.ts';

export function drawObjective2D(o: Objective, sx: number, sy: number) {
  const { ow, col } = objColour(o);
  const r = o.k === 'Keep' ? 11 : o.k === 'Tower' ? 9 : o.k === 'Camp' ? 8 : 6;
  const recent = state.fight!.caps.find(c => c.id === o.id && state.time >= c.t && state.time - c.t < 6000);
  if (recent) {
    const f = (state.time - recent.t) / 6000;
    ctx.strokeStyle = col;
    ctx.globalAlpha = 1 - f;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 8 + f * 30, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = ow != null ? col : '#12171ab0';
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.strokeStyle = '#0b0f11';
  ctx.lineWidth = 2;
  ctx.strokeRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
  const im = o.marker ? imgOf(o.markerImg) : null;
  if (im && !(o.markerImg!.tainting && rec)) ctx.drawImage(im, sx - r * 0.85, sy - r * 0.85, r * 1.7, r * 1.7);
  else {
    ctx.fillStyle = '#0b0f11';
    ctx.font = `800 ${r}px Bahnschrift,"Arial Narrow",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((o.k || '?')[0], sx, sy + 0.5);
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }
  const lab = o.n + (ow != null && wvwName(ow) ? ' · ' + wvwName(ow) : '');
  ctx.font = '700 13px Bahnschrift,"Arial Narrow",sans-serif';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#12171ad0';
  ctx.strokeText(lab, sx + r + 8, sy + 4);
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(lab, sx + r + 8, sy + 4);
}

// how high the building at an objective is, so its flag stands on top
function bldTop(o: Objective) {
  if (!opt.bld) return 0;
  return o.k === 'Keep' ? 820 : o.k === 'Tower' ? 900 : o.k === 'Camp' ? 260 : o.k === 'Ruins' ? 260 : 0;
}

export function drawObjective3D(o: Objective) {
  const g = groundNear(o.x, o.y) ?? o.h;
  const bt = GL.ok ? bldTop(o) : 0;
  const base = P3(o.x, g + bt / state.heightScale, o.y);
  const top = P3(
    o.x,
    bt
      ? g + (bt + 380) / state.heightScale
      : g + (o.k === 'Keep' ? 900 : o.k === 'Tower' ? 700 : 500) / state.heightScale + 250,
    o.y,
  );
  if (!base || !top) return;
  const { ow, col } = objColour(o);
  ctx.strokeStyle = '#e6ece9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(base[0], base[1]);
  ctx.lineTo(top[0], top[1]);
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  ctx.lineTo(top[0] + 22, top[1] + 7);
  ctx.lineTo(top[0], top[1] + 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0b0f11';
  ctx.lineWidth = 1;
  ctx.stroke();
  const im = o.marker ? imgOf(o.markerImg) : null;
  if (im && !(o.markerImg!.tainting && rec)) {
    ctx.fillStyle = '#12171ad0';
    ctx.fillRect(top[0] - 11, top[1] - 24, 22, 22);
    ctx.drawImage(im, top[0] - 10, top[1] - 23, 20, 20);
  }
  const recent = state.fight!.caps.find(c => c.id === o.id && state.time >= c.t && state.time - c.t < 6000);
  if (recent) {
    const f = (state.time - recent.t) / 6000;
    ctx.strokeStyle = col;
    ctx.globalAlpha = 1 - f;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(base[0], base[1], 20 + f * 60, (20 + f * 60) * 0.4, 0, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const lab = o.n + (ow != null && wvwName(ow) ? ' · ' + wvwName(ow) : '');
  ctx.font = '700 13px Bahnschrift,"Arial Narrow",sans-serif';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#12171ad0';
  ctx.strokeText(lab, top[0] + 26, top[1] + 12);
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(lab, top[0] + 26, top[1] + 12);
}

export function sectorOwnerCol(sec: Sector) {
  const o = state.objectives.find(o => o.sec === sec.id);
  if (!o || o.id == null) return null;
  const ow = ownerAt(o.id, state.time);
  return ow != null ? wvwColour(ow) : null;
}

export function drawTerritories2D() {
  if (!opt.terr || !state.map || !state.map.sectors) return;
  for (const sec of state.map.sectors) {
    const col = sectorOwnerCol(sec) || COLORS.mute;
    ctx.beginPath();
    sec.bounds.forEach(([X, Y], i) => {
      const [x, y] = c2g(X, Y);
      const [sx, sy] = W2S(x, y);
      i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
    });
    ctx.closePath();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = col;
    ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
}

export function drawTerritories3D() {
  if (!opt.terr || !state.map || !state.map.sectors) return;
  for (const sec of state.map.sectors) {
    const col = sectorOwnerCol(sec) || COLORS.mute;
    const B = sec.bounds;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i < B.length; i++) {
      const [X0, Y0] = B[i];
      const [X1, Y1] = B[(i + 1) % B.length];
      const [x0, y0] = c2g(X0, Y0);
      const [x1, y1] = c2g(X1, Y1);
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 250));
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n;
        const y = y0 + ((y1 - y0) * k) / n;
        const g = groundAt(x, y);
        const p = g === null ? null : P3(x, g + 25, y);
        if (!p) {
          pen = false;
          continue;
        }
        pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
        pen = true;
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
}
