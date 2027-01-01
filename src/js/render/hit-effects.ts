// Draws hits and projectile heads in the style chosen per skill.
import { COLORS } from '../constants.ts';
import { MISS } from '../core/game-data.ts';
import { teamCol } from '../fight/sides.ts';
import { hitStyle, projStyle, skillCol } from '../fight/skill-settings.ts';
import { drawIcon, icon } from '../fight/skills.ts';
import { ctx } from './canvas.ts';
import { SHOT } from './shots.ts';
import { state } from '../state.ts';
import type { Hit, Missile, Point, ScreenPoint } from '../types.ts';

export const HIT_STYLES = {
  auto: 'Auto',
  line: 'Line',
  beam: 'Beam',
  bolt: 'Bolt',
  slash: 'Slash (melee arc)',
  burst: 'Impact burst',
  circle: 'Ground circle',
  strike: 'Lightning strike',
  hide: 'Hidden',
};

export const PROJ_STYLES = {
  auto: 'Auto',
  icon: 'Skill icon',
  orb: 'Glowing orb',
  arrow: 'Arrow',
  dot: 'Dot',
  hide: 'Hidden',
};

export function renderHit(h: Hit, p: Point | ScreenPoint, q: Point | ScreenPoint, k: number, alpha: number) {
  const style = hitStyle(h.sk);
  if (style === 'hide') return null;
  if (style === 'slash' || style === 'circle') {
    const key = h.own.id + '|' + h.sk + '|' + Math.round(h.t / 200);
    if (state.effectsSeen.has(key)) {
      return {
        hx: q[0],
        hy: q[1],
        fly: 1,
        age: (state.time - h.t) / SHOT,
        miss: MISS.has(h.r),
        col: skillCol(h.sk, teamCol(h.own.t)),
        dup: true,
      };
    }
    state.effectsSeen.add(key);
  }
  const miss = MISS.has(h.r);
  const age = (state.time - h.t) / SHOT;
  const fly = Math.min(1, (state.time - h.t) / 160);
  const col = miss ? COLORS.mute : skillCol(h.sk, teamCol(h.own.t));
  const wgt = miss ? 1 : Math.max(1, Math.min(4, Math.log10(Math.max(10, h.v)) - 1));
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const L = Math.hypot(dx, dy) || 1;
  const hx = p[0] + dx * fly;
  const hy = p[1] + dy * fly;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineCap = 'round';
  if (style === 'line') {
    ctx.globalAlpha = alpha * (1 - age) * (miss ? 0.4 : 0.6);
    ctx.lineWidth = wgt;
    if (miss) ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = alpha * (1 - age);
    ctx.fillStyle = miss ? COLORS.mute : h.r === 1 ? '#fff' : col;
    ctx.beginPath();
    ctx.arc(hx, hy, fly < 1 ? 2.5 : miss ? 2 : 3 + 3 * (1 - age), 0, 7);
    ctx.fill();
  } else if (style === 'beam') {
    const f = 1 - age;
    ctx.globalAlpha = alpha * f * 0.28;
    ctx.lineWidth = wgt * 3 + 4;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
    ctx.globalAlpha = alpha * f * 0.95;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, wgt * 0.7);
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  } else if (style === 'bolt') {
    if (fly < 1) {
      const tl = Math.min(36, L * fly);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = wgt + 1;
      ctx.beginPath();
      ctx.moveTo(hx - (dx / L) * tl, hy - (dy / L) * tl);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(hx, hy, 2.5, 0, 7);
      ctx.fill();
    } else {
      ctx.globalAlpha = alpha * (1 - age);
      ctx.beginPath();
      ctx.arc(q[0], q[1], 3 + 5 * age, 0, 7);
      ctx.stroke();
    }
  } else if (style === 'slash') {
    const r = Math.max(10, Math.min(L + 6, 170 * k + 6));
    const ang = Math.atan2(dy, dx);
    const sw = 0.6;
    const f = 1 - age;
    ctx.globalAlpha = alpha * f * 0.18;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.arc(p[0], p[1], r, ang - sw, ang + sw);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = alpha * f * 0.8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p[0], p[1], r, ang - sw, ang + sw);
    ctx.stroke();
  } else if (style === 'burst') {
    if (fly >= 1 || L < 20) {
      const f = 1 - age;
      const rr = 4 + 18 * age;
      ctx.globalAlpha = alpha * f;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q[0], q[1], rr, 0, 7);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const an = (i / 6) * Math.PI * 2 + (h.t % 7);
        ctx.beginPath();
        ctx.moveTo(q[0] + Math.cos(an) * rr * 0.6, q[1] + Math.sin(an) * rr * 0.6);
        ctx.lineTo(q[0] + Math.cos(an) * (rr + 5), q[1] + Math.sin(an) * (rr + 5));
        ctx.stroke();
      }
    }
  } else if (style === 'circle') {
    const rr = Math.max(8, 180 * k * (0.7 + 0.3 * age));
    const f = 1 - age;
    ctx.globalAlpha = alpha * f * 0.06;
    ctx.beginPath();
    ctx.ellipse(q[0], q[1], rr, rr * (state.view3d ? 0.45 : 1), 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = alpha * f * 0.45;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (style === 'strike') {
    const f = 1 - age;
    ctx.globalAlpha = alpha * f;
    ctx.lineWidth = wgt + 1;
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    let x = q[0];
    let y = q[1] - 70;
    ctx.moveTo(x, y);
    for (let i = 1; i <= 5; i++) {
      x = q[0] + (i % 2 ? 7 : -7) * (1 - i / 5);
      y = q[1] - 70 + i * 14;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.globalAlpha = alpha * f * 0.5;
    ctx.lineWidth = wgt + 5;
    ctx.stroke();
  }
  ctx.restore();
  return {
    hx: style === 'line' || style === 'bolt' ? hx : q[0],
    hy: style === 'line' || style === 'bolt' ? hy : q[1],
    fly: style === 'line' || style === 'bolt' ? fly : 1,
    age,
    miss,
    col,
  };
}

/* projectile head drawn in the chosen style */
export function renderProjHead(
  m: Missile,
  sx: number,
  sy: number,
  ux: number,
  uy: number,
  col: string,
  size: number,
  alpha: number,
  small: boolean,
) {
  const st = projStyle(m.sk);
  if (st === 'hide') return false;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (st === 'icon' && !small) {
    const im = icon(m.sk);
    if (im) {
      drawIcon(im, sx, sy, size, col, alpha);
      ctx.restore();
      return true;
    }
  }
  if (st === 'orb') {
    const r = size * 0.55;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.3, col);
    g.addColorStop(1, col + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 2, 0, 7);
    ctx.fill();
  } else if (st === 'arrow') {
    const an = Math.atan2(uy, ux);
    const s = size * 0.6;
    ctx.translate(sx, sy);
    ctx.rotate(an);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#0b0f11';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s, 0);
    ctx.lineTo(-s * 0.7, s * 0.55);
    ctx.lineTo(-s * 0.35, 0);
    ctx.lineTo(-s * 0.7, -s * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.6, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  return true;
}
