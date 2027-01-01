// Minimalist characters holding the weapons each player uses, and where they face.
import { COLORS, PROF_COLORS } from '../constants.ts';
import { sample } from '../fight/fight.ts';
import { teamCol } from '../fight/sides.ts';
import { classIcon } from '../fight/skills.ts';
import { cam } from './camera2d.ts';
import { ctx } from './canvas.ts';
import { darker, valAt } from './tokens.ts';
import { P3 } from '../render3d/camera3d.ts';
import { opt, state } from '../state.ts';
import type { Agent, LifeState, Sample, ScreenPoint, WeaponSet } from '../types.ts';

export const TWO_H = new Set([
  'Greatsword',
  'Hammer',
  'Longbow',
  'Shortbow',
  'Rifle',
  'Staff',
  'Spear',
  'Trident',
  'Speargun',
  'Harpoon',
]);

export function buildWeapons() {
  if (!state.fight) return;
  for (const a of state.players) {
    const ev: [time: number, weapon: string, slot: number][] = [];
    const add = (t: number, sk: number) => {
      const s = state.skills[sk];
      if (!s || !s.wt || s.wt === 'None' || !/^Weapon_[1-5]$/.test(s.slot || '')) return;
      ev.push([t, s.wt, +s.slot!.slice(7)]);
    };
    for (const h of state.fight.hits) if (h.own === a && h.s === a) add(h.t, h.sk);
    for (const m of state.fight.missiles) if (m.own === a && m.s === a) add(m.t0, m.sk);
    for (const c of state.fight.casts) if (c.s === a) add(c.t, c.sk);
    ev.sort((x, y) => x[0] - y[0]);
    const setAt = (t: number) => valAt(a.ws, t, -1);
    const sets = new Map<number, WeaponSet>();
    const tl: NonNullable<Agent['wtl']> = [];
    for (const [t, wt, slot] of ev) {
      const set = setAt(t);
      const cur = { ...(sets.get(set) || { main: null, off: null }) };
      if (TWO_H.has(wt)) {
        cur.main = wt;
        cur.off = null;
      } else if (slot <= 3) {
        if (TWO_H.has(cur.main!)) cur.off = null;
        cur.main = wt;
      } else {
        if (TWO_H.has(cur.main!)) cur.main = null;
        cur.off = wt;
      }
      sets.set(set, cur);
      tl.push({ t, set, ...cur });
    }
    a.wsets = sets;
    a.wtl = tl;
  }
}

export function weaponAt(a: Agent, t: number) {
  if (!a.wsets || !a.wsets.size) return null;
  const set = valAt(a.ws, t, -1);
  let best = null;
  for (const w of a.wtl!) {
    if (w.t > t) break;
    if (w.set === set) best = w;
  }
  if (best) return best;
  const s = a.wsets.get(set);
  if (s) return s;
  return a.wtl![0] || null;
}

export function facingAt(a: Agent, t: number) {
  return valAt(a.fc, t, null);
}

const FACE_RANGE = 900;

function faceDir(a: Agent) {
  if (opt.facing === 'off') return null;
  const f = facingAt(a, state.time);
  if (!f) return null;
  const l = Math.hypot(f[0], f[1]);
  if (!(l > 0.2)) return null;
  return [f[0] / l, f[1] / l];
}

// 2D: outlined arrow on the token; for the selected player also a ~900 range cone
export function drawFace2D(a: Agent, sx: number, sy: number, R: number, st: LifeState) {
  if (st === 'dead') return;
  const f = faceDir(a);
  if (!f) return;
  const an = Math.atan2(f[1], f[0]);
  const col = teamCol(a.t);
  ctx.save();
  if (a === state.selected && opt.facing === 'cone') {
    const L = Math.max(R + 30, FACE_RANGE * cam.z);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, L, an - 0.6, an + 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(an - 0.6) * (R + 4), sy + Math.sin(an - 0.6) * (R + 4));
    ctx.lineTo(sx + Math.cos(an - 0.6) * L, sy + Math.sin(an - 0.6) * L);
    ctx.moveTo(sx + Math.cos(an + 0.6) * (R + 4), sy + Math.sin(an + 0.6) * (R + 4));
    ctx.lineTo(sx + Math.cos(an + 0.6) * L, sy + Math.sin(an + 0.6) * L);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const r0 = R + 1.5;
  const tip = R + Math.max(8, R * 0.95);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(sx + Math.cos(an) * tip, sy + Math.sin(an) * tip);
  ctx.lineTo(sx + Math.cos(an + 0.6) * r0, sy + Math.sin(an + 0.6) * r0);
  ctx.lineTo(sx + Math.cos(an - 0.6) * r0, sy + Math.sin(an - 0.6) * r0);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#000000c0';
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.restore();
}

// 3D: a wedge on the ground at the feet, and the cone for the selected player
export function drawFace3D(a: Agent, s: Sample, gz: number | null, st: LifeState) {
  if (st === 'dead') return;
  const f = faceDir(a);
  if (!f) return;
  const z = gz != null ? gz : s[3];
  const col = teamCol(a.t);
  const pt = (ang: number, len: number) => {
    const c = Math.cos(ang);
    const si = Math.sin(ang);
    return P3(s[1] + (f[0] * c - f[1] * si) * len, z, s[2] + (f[0] * si + f[1] * c) * len);
  };
  ctx.save();
  if (a === state.selected && opt.facing === 'cone') {
    const c0 = P3(s[1], z, s[2]);
    const ps = [];
    for (let k = -6; k <= 6; k++) {
      const q = pt(k * 0.1, FACE_RANGE);
      if (q) ps.push(q);
    }
    if (c0 && ps.length > 2) {
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(c0[0], c0[1]);
      for (const q of ps) ctx.lineTo(q[0], q[1]);
      ctx.closePath();
      ctx.fill();
    }
  }
  const t = pt(0, 120);
  const l = pt(0.65, 48);
  const r = pt(-0.65, 48);
  if (t && l && r) {
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(t[0], t[1]);
    ctx.lineTo(l[0], l[1]);
    ctx.lineTo(r[0], r[1]);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000000b0';
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.fill();
  }
  ctx.restore();
}

const METAL = '#cfd6dc';

const WOOD = '#8a6a46';

const GOLD = '#e2b74b';

function drawWeapon(wt: string | null, x: number, y: number, ang: number, s: number, glow: string) {
  if (!wt) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const L = (f: number) => s * f;
  const line = (x1: number, y1: number, x2: number, y2: number, w: number, c: string) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const lw = Math.max(1.5, s * 0.035);
  switch (wt) {
    case 'Sword':
      line(0, 0, 0, -L(0.42), lw * 1.4, METAL);
      line(-L(0.07), -L(0.02), L(0.07), -L(0.02), lw, GOLD);
      break;
    case 'Greatsword':
      line(0, L(0.05), 0, -L(0.68), lw * 2, METAL);
      line(-L(0.1), -L(0.02), L(0.1), -L(0.02), lw * 1.2, GOLD);
      break;
    case 'Dagger':
      line(0, 0, 0, -L(0.22), lw * 1.2, METAL);
      line(-L(0.04), 0, L(0.04), 0, lw, GOLD);
      break;
    case 'Axe':
      line(0, L(0.04), 0, -L(0.4), lw, WOOD);
      ctx.fillStyle = METAL;
      ctx.beginPath();
      ctx.moveTo(0, -L(0.38));
      ctx.quadraticCurveTo(L(0.16), -L(0.4), L(0.14), -L(0.24));
      ctx.lineTo(0, -L(0.28));
      ctx.fill();
      break;
    case 'Mace':
      line(0, L(0.04), 0, -L(0.34), lw, WOOD);
      ctx.fillStyle = METAL;
      ctx.beginPath();
      ctx.arc(0, -L(0.36), L(0.06), 0, 7);
      ctx.fill();
      break;
    case 'Hammer':
      line(0, L(0.1), 0, -L(0.6), lw * 1.2, WOOD);
      ctx.fillStyle = METAL;
      ctx.fillRect(-L(0.12), -L(0.68), L(0.24), L(0.12));
      break;
    case 'Scepter':
      line(0, L(0.03), 0, -L(0.32), lw, GOLD);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -L(0.35), L(0.045), 0, 7);
      ctx.fill();
      break;
    case 'Staff':
      line(0, L(0.25), 0, -L(0.75), lw * 1.1, WOOD);
      ctx.shadowColor = glow;
      ctx.shadowBlur = 8;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -L(0.78), L(0.06), 0, 7);
      ctx.fill();
      break;
    case 'Spear':
    case 'Trident':
    case 'Harpoon':
      line(0, L(0.25), 0, -L(0.75), lw, WOOD);
      ctx.fillStyle = METAL;
      ctx.beginPath();
      ctx.moveTo(0, -L(0.92));
      ctx.lineTo(L(0.05), -L(0.74));
      ctx.lineTo(-L(0.05), -L(0.74));
      ctx.closePath();
      ctx.fill();
      break;
    case 'Longbow':
    case 'Shortbow': {
      const h = wt === 'Longbow' ? 0.42 : 0.32;
      ctx.strokeStyle = WOOD;
      ctx.lineWidth = lw * 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -L(h));
      ctx.quadraticCurveTo(L(0.16), 0, 0, L(h));
      ctx.stroke();
      line(0, -L(h), 0, L(h), 1, '#e6ece9');
      break;
    }
    case 'Rifle':
    case 'Speargun':
      line(0, 0, 0, -L(0.6), lw * 1.8, '#5b5f63');
      line(0, L(0.02), L(0.06), L(0.12), lw * 2, WOOD);
      break;
    case 'Pistol':
      line(0, 0, 0, -L(0.18), lw * 1.6, '#5b5f63');
      line(0, 0, L(0.05), L(0.06), lw * 1.6, WOOD);
      break;
    case 'Focus':
      ctx.shadowColor = glow;
      ctx.shadowBlur = 10;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -L(0.04), L(0.07), 0, 7);
      ctx.fill();
      break;
    case 'Torch':
      line(0, L(0.04), 0, -L(0.22), lw, WOOD);
      ctx.fillStyle = '#ffb347';
      ctx.shadowColor = '#ff7a1a';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(0, -L(0.27), L(0.04), L(0.07), 0, 0, 7);
      ctx.fill();
      break;
    case 'Warhorn':
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(L(0.05), -L(0.12), L(0.02), -L(0.24));
      ctx.lineTo(L(0.12), -L(0.22));
      ctx.quadraticCurveTo(L(0.08), -L(0.08), L(0.03), L(0.02));
      ctx.fill();
      break;
    case 'Shield':
      ctx.fillStyle = METAL;
      ctx.strokeStyle = '#6b7378';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-L(0.1), -L(0.14));
      ctx.lineTo(L(0.1), -L(0.14));
      ctx.lineTo(L(0.1), L(0.04));
      ctx.quadraticCurveTo(0, L(0.16), -L(0.1), L(0.04));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    default:
      line(0, 0, 0, -L(0.3), lw, METAL);
  }
  ctx.restore();
}

/* draws a small upright figure; foot/head = screen points, side = +1 facing right / -1 left */
export function drawFigure(a: Agent, foot: ScreenPoint, head: ScreenPoint, st: LifeState, alpha: number) {
  const s = foot[1] - head[1];
  if (s < 16) return false;
  a.hb = [foot[0] - s * 0.28, head[1] - s * 0.12, foot[0] + s * 0.28, foot[1] + s * 0.05];
  const x = foot[0];
  const y = foot[1];
  const team = teamCol(a.t);
  const at = a.cur!.s;
  const pc = PROF_COLORS[a.pr] || '#aaaaaa';
  const dead = st === 'dead';
  const down = st === 'down';
  const f = facingAt(a, state.time);
  let side = 1;
  if (f) {
    const q = P3(at[1] + f[0] * 60, at[3], at[2] + f[1] * 60);
    const p = P3(at[1], at[3], at[2]);
    if (q && p) side = q[0] >= p[0] ? 1 : -1;
  }
  const prev = sample(a, state.time - 250);
  const moving = !down && !dead && prev && Math.hypot(prev[1] - at[1], prev[2] - at[2]) > 20;
  const walk = moving ? Math.sin(state.time / 90 + a.id) * s * 0.08 : 0;
  const swing =
    !down &&
    !dead &&
    state.fight!.hits.some(h => h.own === a && h.s === a && h.t <= state.time && h.t > state.time - 260)
      ? Math.sin(((state.time % 260) / 260) * Math.PI) * 0.9
      : 0;
  ctx.save();
  ctx.globalAlpha = alpha * (dead ? 0.4 : 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // ground ring in team colour (pulsing amber when downed)
  if (down) {
    const pu = 0.5 + 0.5 * Math.sin(performance.now() / 180);
    ctx.strokeStyle = COLORS.eb;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = alpha * (0.5 + 0.5 * pu);
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.34 + pu * 3, s * 0.13 + pu, 0, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }
  ctx.strokeStyle = team;
  ctx.lineWidth = a.sq ? 2.5 : 1.6;
  ctx.fillStyle = '#0006';
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.26, s * 0.095, 0, 0, 7);
  ctx.fill();
  ctx.stroke();
  if (dead) {
    // lying flat, small, no weapon
    const L = s * 0.55;
    ctx.translate(x, y - s * 0.04);
    ctx.rotate(side > 0 ? -0.08 : 0.08);
    ctx.fillStyle = '#4a5156';
    ctx.strokeStyle = team;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect
      ? ctx.roundRect(-L * 0.45, -s * 0.06, L * 0.75, s * 0.12, s * 0.05)
      : ctx.rect(-L * 0.45, -s * 0.06, L * 0.75, s * 0.12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b7276';
    ctx.beginPath();
    ctx.arc(side * L * 0.42, 0, s * 0.07, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return true;
  }
  const k = down ? 0.58 : 1; // kneeling when downed
  const hip = y - s * 0.42 * k;
  const sh = y - s * 0.74 * k;
  const hr = s * 0.1;
  const hy = y - s * 0.87 * k - (down ? s * 0.02 : 0);
  ctx.strokeStyle = darker(pc, 0.35);
  ctx.lineWidth = Math.max(2, s * 0.07);
  if (down) {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.05, hip);
    ctx.lineTo(x - s * 0.13, y - s * 0.08);
    ctx.lineTo(x - s * 0.03, y - 1);
    ctx.moveTo(x + s * 0.05, hip);
    ctx.lineTo(x + s * 0.14, y - s * 0.06);
    ctx.lineTo(x + s * 0.06, y - 1);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.05, hip);
    ctx.lineTo(x - s * 0.06 + walk, y - 1);
    ctx.moveTo(x + s * 0.05, hip);
    ctx.lineTo(x + s * 0.06 - walk, y - 1);
    ctx.stroke();
  }
  const bw = s * 0.24;
  ctx.fillStyle = pc;
  ctx.strokeStyle = team;
  ctx.lineWidth = Math.max(1.2, s * 0.025);
  ctx.beginPath();
  ctx.roundRect
    ? ctx.roundRect(x - bw / 2, sh, bw, hip - sh + s * 0.04, s * 0.06)
    : ctx.rect(x - bw / 2, sh, bw, hip - sh + s * 0.04);
  ctx.fill();
  ctx.stroke();
  const im = opt.cls ? classIcon(a) : null;
  if (im && s >= 34 && !down) {
    const z = bw * 0.8;
    ctx.drawImage(im, x - z / 2, sh + s * 0.04, z, z);
  }
  ctx.fillStyle = '#e3d3c0';
  ctx.beginPath();
  ctx.arc(x, hy, hr, 0, 7);
  ctx.fill();
  ctx.strokeStyle = team;
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.stroke();
  ctx.fillStyle = '#1d2326';
  ctx.beginPath();
  ctx.arc(x + side * hr * 0.45, hy - hr * 0.1, Math.max(0.8, hr * 0.14), 0, 7);
  ctx.fill();
  const armW = Math.max(1.6, s * 0.05);
  if (down) {
    // arms propped on the ground, weapons dropped
    ctx.strokeStyle = darker(pc, 0.6);
    ctx.lineWidth = armW;
    ctx.beginPath();
    ctx.moveTo(x + bw * 0.4, sh + s * 0.04);
    ctx.lineTo(x + s * 0.2, y - s * 0.04);
    ctx.moveTo(x - bw * 0.4, sh + s * 0.04);
    ctx.lineTo(x - s * 0.2, y - s * 0.04);
    ctx.stroke();
    if (s >= 22) {
      ctx.font = '800 10px Bahnschrift,"Arial Narrow",sans-serif';
      const w = ctx.measureText('DOWN').width + 6;
      ctx.fillStyle = COLORS.eb;
      ctx.fillRect(x - w / 2, hy - hr - 16, w, 12);
      ctx.fillStyle = '#1a1200';
      ctx.fillText('DOWN', x - w / 2 + 3, hy - hr - 7);
    }
    ctx.restore();
    return true;
  }
  const w = weaponAt(a, state.time);
  const glow = pc;
  const ws = s * 0.74;
  const mh = [x + side * s * 0.15, sh + s * 0.21];
  const oh = [x - side * s * 0.12, sh + s * 0.22];
  ctx.strokeStyle = darker(pc, 0.6);
  ctx.lineWidth = armW;
  ctx.beginPath();
  ctx.moveTo(x + side * bw * 0.4, sh + s * 0.04);
  ctx.lineTo(mh[0], mh[1]);
  ctx.moveTo(x - side * bw * 0.4, sh + s * 0.04);
  ctx.lineTo(oh[0], oh[1]);
  ctx.stroke();
  if (w) {
    const two = TWO_H.has(w.main!);
    const bow = /bow/i.test(w.main || '');
    const ang = bow ? 0 : side * (two ? 0.3 : 0.45) - side * swing;
    if (w.off && !two) {
      drawWeapon(
        w.off,
        oh[0],
        oh[1],
        w.off === 'Shield' || w.off === 'Focus' || w.off === 'Warhorn' ? 0 : -side * 0.35,
        ws * 0.9,
        glow,
      );
    }
    if (w.main) drawWeapon(w.main, mh[0], mh[1], ang, ws, glow);
  }
  ctx.restore();
  return true;
}
