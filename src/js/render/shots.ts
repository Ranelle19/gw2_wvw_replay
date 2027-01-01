// Skill shots, projectiles and casts in 2D.
import { COLORS } from '../constants.ts';
import { MISS } from '../core/game-data.ts';
import { lowerBound, sample } from '../fight/fight.ts';
import { isUs, teamCol } from '../fight/sides.ts';
import { BIG, fx, projStyle, skillCol, skillVisible } from '../fight/skill-settings.ts';
import { drawIcon, icon, skName } from '../fight/skills.ts';
import { W2S, cam } from './camera2d.ts';
import { ctx } from './canvas.ts';
import { outF } from './focus.ts';
import { renderHit, renderProjHead } from './hit-effects.ts';
import { mPos } from './projectile-path.ts';
import { SPF } from './spotlight.ts';
import { opt, state } from '../state.ts';
import { fmtN } from '../util/format.ts';
import type { Agent, Hit } from '../types.ts';

/** A hit, or something aimed at a place. */
type Shot = Pick<Hit, 'own'> & { d: Agent | null } & Partial<Pick<Hit, 'sk' | 'v' | 'r'>>;

export function shotFilter(h: Shot, kind = 'hit') {
  const k = state.shots;
  if (k === 'none') return false;
  if (SPF) {
    const sp = state.spotlight.has(h.own) || (!!h.d && state.spotlight.has(h.d));
    if (SPF === 'spot' ? !sp : sp) return false;
  }
  const us = isUs(h.own);
  if (kind === 'proj' ? !(us ? fx.usProj : fx.enProj) : !(us ? fx.usHit : fx.enHit)) {
    return false;
  }
  if (k === 'all') return true;
  if (k === 'sel') return !!state.selected && (h.own === state.selected || h.d === state.selected);
  if (k === 'party') {
    if (!state.selected) return true;
    const inP = (a: Agent | null) => !!a && a.sq && a.g === state.selected!.g;
    return inP(h.own) || inP(h.d) || h.own === state.selected || h.d === state.selected;
  }
  if (k === 'big') {
    if (h.v !== undefined) return h.v >= 1500 || h.r === 8 || h.r === 9 || BIG.has(h.sk!);
    return h.sk !== undefined ? BIG.has(h.sk) : true;
  }
  return true;
}

export const SHOT = 550;

export function drawShots() {
  const H = state.fight!.hits;
  let i = lowerBound(H, state.time - SHOT);
  for (; i < H.length && H[i].t <= state.time; i++) {
    const h = H[i];
    if (!shotFilter(h) || !skillVisible(h.sk)) continue;
    const miss = MISS.has(h.r);
    if (miss && !opt.misses) continue;
    const a = sample(h.s, h.t) || sample(h.own, h.t);
    const b = sample(h.d, h.t);
    if (!a || !b) continue;
    if (state.focusCircle && outF(a[1], a[2]) && outF(b[1], b[2])) continue;
    const r = renderHit(h, W2S(a[1], a[2]), W2S(b[1], b[2]), cam.z, 1);
    if (!r || r.dup) continue;
    const { hx, hy, fly, age, col } = r;
    ctx.globalAlpha = 1 - age;
    if (
      fly >= 1 &&
      opt.icons &&
      (cam.z >= 0.22 || h.own === state.selected) &&
      (h.v >= 800 || h.own === state.selected || miss)
    ) {
      const im = icon(h.sk);
      if (im) drawIcon(im, hx - 10, hy - 14 - 12 * age, 14, miss ? COLORS.mute : col, 1 - age);
    }
    if (fly >= 1 && !miss && (h.v >= 3000 || (h.r === 1 && h.v >= 2000)) && cam.z >= 0.1) {
      ctx.font = '700 12px Bahnschrift,"Arial Narrow",sans-serif';
      ctx.fillStyle = h.r === 1 ? COLORS.eb : COLORS.ink;
      ctx.fillText(fmtN(h.v), hx + 5, hy - 6 - 12 * age);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawMissiles() {
  if (!opt.proj || state.shots === 'none') return;
  const M = state.fight!.missiles;
  let lo = 0;
  let hi = M.length;
  const from = state.time - 12000;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (M[m].t0 < from) lo = m + 1;
    else hi = m;
  }
  for (let i = lo; i < M.length && M[i].t0 <= state.time; i++) {
    const m = M[i];
    if (state.time > m.t1 + 400) continue;
    if (!shotFilter({ own: m.own, d: null, sk: m.sk }, 'proj') || !skillVisible(m.sk) || projStyle(m.sk) === 'hide') {
      continue;
    }
    const col = skillCol(m.sk, teamCol(m.own.t));
    if (state.time > m.t1) {
      const f = (state.time - m.t1) / 400;
      // short fading streak of the whole flight path, so very fast projectiles are still visible
      if (m.kf.length > 1) {
        ctx.globalAlpha = (1 - f) * 0.45;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        m.kf.forEach((k, j) => {
          const [px, py] = W2S(k[1], k[2]);
          j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        });
        ctx.stroke();
      }
      const [sx, sy] = W2S(m.end[0], m.end[1]);
      ctx.globalAlpha = 1 - f;
      ctx.strokeStyle = m.hit ? col : COLORS.mute;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 3 + 9 * f, 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    const g = mPos(m, state.time);
    if (!g) continue;
    const x = g[0];
    const y = g[1];
    const ux = g[3];
    const uy = g[4];
    const d = g[6];
    const [sx, sy] = W2S(x, y);
    const [bx, by] = W2S(x - ux * Math.min(d, 260), y - uy * Math.min(d, 260));
    const grad = ctx.createLinearGradient(bx, by, sx, sy);
    grad.addColorStop(0, col + '00');
    grad.addColorStop(1, col);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    renderProjHead(m, sx, sy, ux, uy, col, cam.z >= 0.4 ? 20 : 15, 1, !(cam.z >= 0.18 || m.own === state.selected));
    if (m.own === state.selected && cam.z >= 0.15) {
      ctx.font = '600 11px "Segoe UI",system-ui,sans-serif';
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(skName(m.sk), sx + 5, sy - 5);
    }
  }
}

export function drawCasts(R: number) {
  const Cs = state.fight!.casts;
  if (!Cs.length || state.shots === 'none') return;
  let i = lowerBound(Cs, state.time - 6000);
  for (; i < Cs.length && Cs[i].t <= state.time; i++) {
    const c = Cs[i];
    if (state.time > c.t + c.dur) continue;
    if (!shotFilter({ own: c.s, d: null, sk: c.sk }, 'fx')) continue;
    if (!c.s.cur) continue;
    const [sx, sy] = W2S(c.s.cur.s[1], c.s.cur.s[2]);
    const f = (state.time - c.t) / c.dur;
    ctx.strokeStyle = teamCol(c.s.t);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, sy, R + 4, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
    ctx.stroke();
    if (c.s !== state.selected && cam.z < 0.35) continue;
    const im = opt.icons ? icon(c.sk) : null;
    if (im) drawIcon(im, sx, sy - R - 16, 20, teamCol(c.s.t));
    if (c.s === state.selected) {
      ctx.font = '600 12px "Segoe UI",system-ui,sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#12171ad0';
      const lab = skName(c.sk);
      ctx.strokeText(lab, sx + R + 6, sy + R + 12);
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(lab, sx + R + 6, sy + R + 12);
    }
  }
}
