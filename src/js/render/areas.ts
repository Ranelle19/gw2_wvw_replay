// Skill areas on the ground: wells, domes, walls, cones and pulses.
import { PROF_COLORS } from '../constants.ts';
import { sample } from '../fight/fight.ts';
import { fx, skillVisible } from '../fight/skill-settings.ts';
import { drawIcon, icon, skName } from '../fight/skills.ts';
import { AREA_LIB, FIELD_COL } from './area-library.ts';
import { W2S, cam } from './camera2d.ts';
import { ctx } from './canvas.ts';
import { facingAt } from './figures.ts';
import { shotFilter } from './shots.ts';
import { P3, fogA } from '../render3d/camera3d.ts';
import { groundAt } from '../render3d/terrain.ts';
import { opt, state } from '../state.ts';
import type { Agent, Area, AreaShape, AreaSpec, Point, ScreenPoint } from '../types.ts';

export function apiArea(sk: number): (Omit<AreaSpec, 'col'> & { col: string | null }) | null {
  const s = state.skills[sk];
  if (!s || !s.facts) return null;
  let r = null;
  let dur = null;
  let field: string | null = null;
  for (const f of s.facts) {
    const t = (f.text || '').toLowerCase();
    if (f.type === 'Radius' || t === 'radius') r = Number(f.value);
    else if ((f.type === 'Duration' || f.type === 'Time') && /duration|field/.test(t)) {
      dur = Number(f.duration ?? f.value);
    } else if (f.type === 'ComboField') field = f.field_type ?? null;
  }
  if (!r) return null;
  const d = (s.desc || '').toLowerCase();
  const shape: AreaShape = /\b(dome|bubble)\b/.test(d)
    ? 'dome'
    : /\bwall\b|\bline\b/.test(d)
      ? 'wall'
      : /\bcone\b/.test(d)
        ? 'cone'
        : field || /\b(well|symbol|field|mark|area|zone|circle)\b/.test(d)
          ? 'circle'
          : /\bshout\b|\baround you\b|\bnearby\b/.test(d)
            ? 'ring'
            : 'circle';
  const at = /around you|your location|nearby allies|centered on you/.test(d)
    ? 'self'
    : shape === 'wall'
      ? 'front'
      : 'target';
  return {
    shape,
    r,
    dur: dur || (shape === 'ring' ? 0.8 : field ? 4 : 1.2),
    col: field ? (FIELD_COL[field] ?? null) : null,
    at,
    pulse: !!field,
  };
}

export function areaSpec(sk: number, a: Agent): AreaSpec | null {
  const f = fx.skills[sk] && fx.skills[sk].area;
  const name = skName(sk);
  let base: ReturnType<typeof apiArea> = AREA_LIB[name] || AREA_LIB[state.fight!.skills[sk]] || apiArea(sk);
  if (f && f.shape === 'none') return null;
  if (f && f.shape && f.shape !== 'auto') {
    base = { ...(base || { r: 240, dur: 3, at: 'target', col: null }), shape: f.shape as AreaShape };
  }
  if (!base) return null;
  const col = (fx.skills[sk] && fx.skills[sk].col) || base.col || PROF_COLORS[a.pr] || '#cccccc';
  return { ...base, r: (f && Number(f.r)) || base.r, col };
}

/** Hits of one skill by one player, close together in time. */
interface Use {
  t: number;
  a: Agent;
  sk: number;
  tg: Agent[];
  span: number;
}

export function buildAreas() {
  if (!state.fight) return;
  const out: Area[] = [];
  const uses = new Map<string, Use[]>();
  const push = (t: number, a: Agent, sk: number, targets: Agent[] | null) => {
    const k = a.id + '|' + sk;
    let L = uses.get(k);
    if (!L) {
      L = [];
      uses.set(k, L);
    }
    const last = L[L.length - 1];
    if (last && t - last.t < (last.span || 1500)) {
      if (targets) last.tg.push(...targets);
      return;
    }
    L.push({ t, a, sk, tg: targets ? [...targets] : [], span: 1500 });
  };
  for (const h of state.fight.hits) if (h.own.p && h.s === h.own) push(h.t, h.own, h.sk, [h.d]);
  for (const b of state.fight.sba || []) push(b.t, b.own, b.id, null);
  for (const L of uses.values()) {
    for (const u of L) {
      const spec = areaSpec(u.sk, u.a);
      if (!spec) continue;
      u.span = spec.dur * 1000 * 0.9;
      const c = sample(u.a, u.t);
      if (!c) continue;
      let x = c[1];
      let y = c[2];
      let h = c[3];
      if (spec.at === 'target' && u.tg.length) {
        const P_ = u.tg.map(d => sample(d, u.t)).filter(s => s !== null);
        if (P_.length) {
          x = P_.reduce((v, p) => v + p[1], 0) / P_.length;
          y = P_.reduce((v, p) => v + p[2], 0) / P_.length;
          h = P_.reduce((v, p) => v + p[3], 0) / P_.length;
        }
      }
      const fc = facingAt(u.a, u.t);
      const ang = fc ? Math.atan2(fc[1], fc[0]) : 0;
      if (spec.at === 'front') {
        x = c[1] + Math.cos(ang) * 200;
        y = c[2] + Math.sin(ang) * 200;
      }
      out.push({ t0: u.t, t1: u.t + spec.dur * 1000, x, y, h, ang, own: u.a, sk: u.sk, ...spec });
    }
  }
  out.sort((p, q) => p.t0 - q.t0);
  state.fight.areas = out;
}

function areaVisible(A_: Area) {
  return opt.areas && skillVisible(A_.sk) && shotFilter({ own: A_.own, d: null, sk: A_.sk }, 'fx');
}

export function drawAreas2D() {
  const fight = state.fight!;
  if (!fight.areas) return;
  const L = fight.areas;
  let i = 0;
  while (i < L.length && L[i].t0 < state.time - 30000) i++;
  for (; i < L.length && L[i].t0 <= state.time; i++) {
    const A_ = L[i];
    if (state.time > A_.t1 || !areaVisible(A_)) continue;
    const [sx, sy] = W2S(A_.x, A_.y);
    const r = A_.r * cam.z;
    const life = (state.time - A_.t0) / (A_.t1 - A_.t0);
    const fade = Math.min(1, (A_.t1 - state.time) / 400, (state.time - A_.t0) / 150 + 0.2);
    const col = A_.col;
    ctx.save();
    ctx.globalAlpha = fade;
    if (A_.shape === 'circle') {
      ctx.fillStyle = col + '2e';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, 7);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      if (A_.pulse) {
        const ph = ((state.time - A_.t0) % 1000) / 1000;
        ctx.globalAlpha = fade * (1 - ph) * 0.7;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, r * ph, 0, 7);
        ctx.stroke();
      }
      ctx.globalAlpha = fade * 0.8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 4, -Math.PI / 2, -Math.PI / 2 + (1 - life) * Math.PI * 2);
      ctx.stroke();
    } else if (A_.shape === 'dome') {
      const g = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, r * 0.1, sx, sy, r);
      g.addColorStop(0, col + '10');
      g.addColorStop(0.75, col + '38');
      g.addColorStop(1, col + '90');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, 7);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.globalAlpha = fade * 0.6;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.82, Math.PI * 1.1, Math.PI * 1.45);
      ctx.stroke();
    } else if (A_.shape === 'wall') {
      const px = -Math.sin(A_.ang);
      const py = Math.cos(A_.ang);
      const L2 = A_.r * cam.z;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(4, 30 * cam.z);
      ctx.lineCap = 'round';
      ctx.globalAlpha = fade * 0.35;
      ctx.beginPath();
      ctx.moveTo(sx - px * L2, sy - py * L2);
      ctx.lineTo(sx + px * L2, sy + py * L2);
      ctx.stroke();
      ctx.globalAlpha = fade;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (A_.shape === 'cone') {
      const [ox, oy] = W2S(A_.own.cur ? A_.own.cur.s[1] : A_.x, A_.own.cur ? A_.own.cur.s[2] : A_.y);
      ctx.fillStyle = col + '40';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, r, A_.ang - 0.6, A_.ang + 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (A_.shape === 'ring') {
      const ph = Math.min(1, life * 1.4);
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.globalAlpha = fade * (1 - ph);
      ctx.beginPath();
      ctx.arc(sx, sy, r * ph, 0, 7);
      ctx.stroke();
    }
    if (cam.z >= 0.12 && life < 0.85) {
      const im = icon(A_.sk);
      if (im) drawIcon(im, sx, sy, 16, col, fade * 0.9);
    }
    ctx.restore();
  }
}

export function groundPoly(x: number, y: number, r: number, h: number) {
  const pts: ScreenPoint[] = [];
  for (let k = 0; k < 32; k++) {
    const an = (k / 32) * Math.PI * 2;
    const px = x + Math.cos(an) * r;
    const py = y + Math.sin(an) * r;
    const g = groundAt(px, py) ?? h;
    const p = P3(px, g + 8, py);
    if (!p) return null;
    pts.push(p);
  }
  return pts;
}

export function drawAreas3D() {
  const fight = state.fight!;
  if (!fight.areas) return;
  const L = fight.areas;
  let i = 0;
  while (i < L.length && L[i].t0 < state.time - 30000) i++;
  for (; i < L.length && L[i].t0 <= state.time; i++) {
    const A_ = L[i];
    if (state.time > A_.t1 || !areaVisible(A_)) continue;
    const life = (state.time - A_.t0) / (A_.t1 - A_.t0);
    const fade = Math.min(1, (A_.t1 - state.time) / 400, (state.time - A_.t0) / 150 + 0.2);
    const col = A_.col;
    const g0 = groundAt(A_.x, A_.y) ?? A_.h;
    const c = P3(A_.x, g0, A_.y);
    if (!c) continue;
    ctx.save();
    ctx.globalAlpha = fade * fogA(c[2]);
    const ring = (rr: number, fill: string | null, lw: number) => {
      const pts = groundPoly(A_.x, A_.y, rr, g0);
      if (!pts) return null;
      ctx.beginPath();
      pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.stroke();
      return pts;
    };
    if (A_.shape === 'circle') {
      ring(A_.r, col + '30', 2.2);
      if (A_.pulse) {
        const ph = ((state.time - A_.t0) % 1000) / 1000;
        const a0 = ctx.globalAlpha;
        ctx.globalAlpha = a0 * (1 - ph) * 0.8;
        ring(Math.max(10, A_.r * ph), null, 2);
        ctx.globalAlpha = a0;
      }
    } else if (A_.shape === 'dome') {
      const top = P3(A_.x, g0 + A_.r / state.heightScale, A_.y);
      const pts = groundPoly(A_.x, A_.y, A_.r, g0);
      if (top && pts) {
        let mnx = 1e9;
        let mxx = -1e9;
        for (const p of pts) {
          mnx = Math.min(mnx, p[0]);
          mxx = Math.max(mxx, p[0]);
        }
        const w = (mxx - mnx) / 2;
        const hgt = c[1] - top[1];
        const g = ctx.createRadialGradient(
          c[0] - w * 0.3,
          c[1] - hgt * 0.7,
          w * 0.05,
          c[0],
          c[1] - hgt * 0.4,
          Math.max(w, hgt),
        );
        g.addColorStop(0, '#ffffff40');
        g.addColorStop(0.5, col + '30');
        g.addColorStop(1, col + '85');
        ctx.fillStyle = g;
        ctx.beginPath();
        if (w > 1 && hgt > 1) {
          ctx.ellipse(c[0], c[1], w, Math.max(4, w * 0.32), 0, 0, Math.PI);
          ctx.ellipse(c[0], c[1], w, hgt, 0, Math.PI, 0);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.stroke();
        ring(A_.r, null, 1.5);
      }
    } else if (A_.shape === 'wall') {
      const px = -Math.sin(A_.ang);
      const py = Math.cos(A_.ang);
      const a1: Point = [A_.x - px * A_.r, A_.y - py * A_.r];
      const a2: Point = [A_.x + px * A_.r, A_.y + py * A_.r];
      const gA = groundAt(...a1) ?? g0;
      const gB = groundAt(...a2) ?? g0;
      const hh = 160 / state.heightScale;
      const q = [P3(a1[0], gA, a1[1]), P3(a2[0], gB, a2[1]), P3(a2[0], gB + hh, a2[1]), P3(a1[0], gA + hh, a1[1])];
      if (q.every(p => p !== null)) {
        ctx.fillStyle = col + '45';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        q.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (A_.shape === 'cone') {
      const o = A_.own.cur ? A_.own.cur.s : [0, A_.x, A_.y, g0];
      const pts = [P3(o[1], o[3] + 8, o[2])];
      for (let k = 0; k <= 10; k++) {
        const an = A_.ang - 0.6 + (1.2 * k) / 10;
        const px = o[1] + Math.cos(an) * A_.r;
        const py = o[2] + Math.sin(an) * A_.r;
        pts.push(P3(px, (groundAt(px, py) ?? o[3]) + 8, py));
      }
      if (pts.every(p => p !== null)) {
        ctx.fillStyle = col + '40';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (A_.shape === 'ring') {
      const ph = Math.min(1, life * 1.4);
      const a0 = ctx.globalAlpha;
      ctx.globalAlpha = a0 * (1 - ph);
      ring(Math.max(10, A_.r * ph), null, 3);
      ctx.globalAlpha = a0;
    }
    ctx.restore();
  }
}
