// Per-player rings and notes chosen in the player menu.
import { teamCol } from '../fight/sides.ts';
import { W2S, cam } from './camera2d.ts';
import { ctx } from './canvas.ts';
import { skipA } from './spotlight.ts';
import { P3 } from '../render3d/camera3d.ts';
import { groundAt } from '../render3d/terrain.ts';
import type { Agent } from '../types.ts';

/** What the player menu turned on for someone. */
interface PlayerMarks {
  path: boolean;
  /** Radii. */
  rings: Set<number>;
  noname: boolean;
}

export const playerMarks = new Map<Agent, PlayerMarks>();

export const uiOf = (a: Agent) => {
  let u = playerMarks.get(a);
  if (!u) {
    u = { path: false, rings: new Set<number>(), noname: false };
    playerMarks.set(a, u);
  }
  return u;
};

export function drawPlayerUI2D() {
  for (const [a, u] of playerMarks) {
    if ((!u.path && !u.rings.size) || skipA(a)) continue;
    const col = teamCol(a.t);
    if (u.path && a.tr.length > 1) {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      a.tr.forEach((s, i) => {
        const [x, y] = W2S(s[1], s[2]);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }
    if (u.rings.size && a.cur) {
      const [x, y] = W2S(a.cur.s[1], a.cur.s[2]);
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 5]);
      ctx.font = '600 11px "Segoe UI",system-ui,sans-serif';
      ctx.fillStyle = col;
      for (const r of [...u.rings].sort((p, q) => p - q)) {
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(x, y, r * cam.z, 0, 7);
        ctx.stroke();
        ctx.fillText(String(r), x + r * cam.z * 0.71 + 3, y - r * cam.z * 0.71 - 3);
      }
      ctx.restore();
    }
  }
}

export function drawPlayerUI3D() {
  for (const [a, u] of playerMarks) {
    if ((!u.path && !u.rings.size) || skipA(a)) continue;
    const col = teamCol(a.t);
    if (u.path && a.tr.length > 1) {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      let pen = false;
      const st = Math.max(1, Math.floor(a.tr.length / 400));
      for (let i = 0; i < a.tr.length; i += st) {
        const s = a.tr[i];
        const p = P3(s[1], s[3] + 15, s[2]);
        if (!p) {
          pen = false;
          continue;
        }
        pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
        pen = true;
      }
      ctx.stroke();
      ctx.restore();
    }
    if (u.rings.size && a.cur) {
      const s = a.cur.s;
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 5]);
      ctx.globalAlpha = 0.85;
      for (const r of u.rings) {
        ctx.beginPath();
        let pen = false;
        for (let k = 0; k <= 40; k++) {
          const an = (k / 40) * Math.PI * 2;
          const x = s[1] + Math.cos(an) * r;
          const y = s[2] + Math.sin(an) * r;
          const g = groundAt(x, y) ?? s[3];
          const p = P3(x, g + 12, y);
          if (!p) {
            pen = false;
            continue;
          }
          pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
          pen = true;
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
