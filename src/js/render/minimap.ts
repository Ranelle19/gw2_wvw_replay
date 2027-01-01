// Minimap.
import { COLORS } from '../constants.ts';
import { cmdAt } from '../fight/analysis.ts';
import { teamCol } from '../fight/sides.ts';
import { corsImg, imgOf } from '../fight/skills.ts';
import { c2g } from '../map/map-info.ts';
import { objColour } from '../map/objectives.ts';
import { rec } from '../playback/recorder.ts';
import { S2W, cam } from './camera2d.ts';
import { canvas, context2d } from './canvas.ts';
import { draw } from './draw.ts';
import { sectorOwnerCol } from './objectives.ts';
import { panelW, safeB } from './layout.ts';
import { drawCmdTag } from './overlays2d.ts';
import { QDPR } from './quality.ts';
import { c3 } from '../render3d/camera3d.ts';
import { groundAt, terrain } from '../render3d/terrain.ts';
import { opt, state } from '../state.ts';
import type { Box, Point } from '../types.ts';

let mini: HTMLCanvasElement | undefined;

export function attachMinimap(c: HTMLCanvasElement) {
  mini = c;
}

/** How the map rectangle was last placed on the canvas. */
let placed: { b: Box; k: number; ox: number; oy: number } | null = null;

function miniBounds(): Box | null {
  if (state.map) {
    const x0 = state.map.mr[0][0];
    const x1 = state.map.mr[1][0];
    const y0 = state.flipped ? -state.map.mr[1][1] : state.map.mr[0][1];
    const y1 = state.flipped ? -state.map.mr[0][1] : state.map.mr[1][1];
    return [x0, y0, x1, y1];
  }
  if (terrain) {
    return [terrain.x0, terrain.y0, terrain.x0 + terrain.nx * terrain.G, terrain.y0 + terrain.ny * terrain.G];
  }
  return null;
}

export function drawMini() {
  const c = mini;
  if (!c || !state.minimap || !state.fight) return;
  const b = miniBounds();
  if (!b) return;
  const S = c.clientWidth;
  const dpr = QDPR();
  if (c.width !== Math.round(S * dpr)) {
    c.width = c.height = Math.round(S * dpr);
  }
  const m = context2d(c);
  m.setTransform(dpr, 0, 0, dpr, 0, 0);
  m.fillStyle = '#0e1316';
  m.fillRect(0, 0, S, S);
  const span = Math.max(b[2] - b[0], b[3] - b[1]);
  const k = S / span;
  const ox = (S - (b[2] - b[0]) * k) / 2;
  const oy = (S - (b[3] - b[1]) * k) / 2;
  const M2 = (x: number, y: number): Point => [ox + (x - b[0]) * k, oy + (y - b[1]) * k];
  placed = { b, k, ox, oy };
  if (state.map && state.map.online && opt.map) {
    const z = Math.max(1, Math.min(state.map.maxZ, Math.round(state.map.maxZ - Math.log2((span * state.map.sx) / S))));
    const T_ = 256 * 2 ** (state.map.maxZ - z);
    for (let tx_ = Math.floor(state.map.cr[0][0] / T_); tx_ * T_ < state.map.cr[1][0]; tx_++) {
      for (let ty = Math.floor(state.map.cr[0][1] / T_); ty * T_ < state.map.cr[1][1]; ty++) {
        const key = z + '/' + tx_ + '/' + ty;
        let im = state.map.tiles.get(key);
        if (!im) {
          im = corsImg(`https://tiles.guildwars2.com/${state.map.cont}/${state.map.floor}/${key}.jpg`, () => {
            if (!state.playing) drawMini();
          });
          state.map.tiles.set(key, im);
        }
        const img = imgOf(im);
        if (!img) continue;
        if (im.tainting && rec) continue;
        const [p, q] = M2(...c2g(tx_ * T_, ty * T_));
        const [r, s_] = M2(...c2g((tx_ + 1) * T_, (ty + 1) * T_));
        m.drawImage(img, Math.min(p, r), Math.min(q, s_), Math.abs(r - p) + 0.5, Math.abs(s_ - q) + 0.5);
      }
    }
    m.fillStyle = '#0e131655';
    m.fillRect(0, 0, S, S);
  }
  if (state.map && state.map.sectors && opt.terr) {
    for (const sec of state.map.sectors) {
      const col = sectorOwnerCol(sec) || COLORS.mute;
      m.beginPath();
      sec.bounds.forEach(([X, Y], i) => {
        const [x, y] = M2(...c2g(X, Y));
        i ? m.lineTo(x, y) : m.moveTo(x, y);
      });
      m.closePath();
      m.globalAlpha = 0.12;
      m.fillStyle = col;
      m.fill();
      m.globalAlpha = 0.5;
      m.strokeStyle = col;
      m.lineWidth = 1;
      m.stroke();
      m.globalAlpha = 1;
    }
  }
  for (const o of state.objectives) {
    if (o.k === 'Spawn') continue;
    const { col } = objColour(o);
    const [x, y] = M2(o.x, o.y);
    const r = o.k === 'Keep' ? 4.5 : o.k === 'Tower' ? 3.5 : 3;
    m.save();
    m.translate(x, y);
    m.rotate(Math.PI / 4);
    m.fillStyle = col;
    m.fillRect(-r, -r, 2 * r, 2 * r);
    m.strokeStyle = '#0b0f11';
    m.lineWidth = 1;
    m.strokeRect(-r, -r, 2 * r, 2 * r);
    m.restore();
  }
  for (const a of state.players) {
    if (!a.cur || a.cur.st === 'dead') continue;
    const [x, y] = M2(a.cur.s[1], a.cur.s[2]);
    m.fillStyle = teamCol(a.t);
    m.fillRect(x - 1.2, y - 1.2, a === state.selected ? 4 : 2.4, a === state.selected ? 4 : 2.4);
  }
  {
    const c = cmdAt(state.time);
    if (c && c.cur) {
      const [x, y] = M2(c.cur.s[1], c.cur.s[2]);
      drawCmdTag(m, x, y - 2, 9);
    }
  }
  // current view
  m.strokeStyle = '#ffffffd0';
  m.lineWidth = 1.5;
  if (state.view3d) {
    const [x, y] = M2(c3.tx, c3.tz);
    m.beginPath();
    m.arc(x, y, 4, 0, 7);
    m.stroke();
    const fx = -Math.sin(c3.yaw);
    const fz = -Math.cos(c3.yaw);
    const L = Math.max(8, c3.dist * k * 0.6);
    m.beginPath();
    m.moveTo(x, y);
    m.lineTo(x + fx * L, y + fz * L);
    m.stroke();
  } else {
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    const [ax, ay] = S2W(panelW(), 0);
    const [bx, by] = S2W(W, H - safeB());
    const [p, q] = M2(ax, ay);
    const [r, s_] = M2(bx, by);
    m.strokeRect(p, q, r - p, s_ - q);
  }
}

/** Moves the camera to the spot under the mouse. */
export function miniJump(e: PointerEvent) {
  if (!placed || !mini) return;
  const r = mini.getBoundingClientRect();
  const { b, k, ox, oy } = placed;
  const x = b[0] + (e.clientX - r.left - ox) / k;
  const y = b[1] + (e.clientY - r.top - oy) / k;
  state.selected = null;
  if (state.view3d) {
    c3.tx = x;
    c3.tz = y;
    const g = groundAt(x, y);
    if (g !== null) c3.ty = g * state.heightScale;
  } else {
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    cam.x = x + (W / 2 - (panelW() + W) / 2) / cam.z;
    cam.y = y + (H / 2 - (H - safeB()) / 2) / cam.z;
  }
  draw();
}
