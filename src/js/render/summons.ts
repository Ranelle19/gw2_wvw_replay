// Draws summons, siege and gadgets with the hand-drawn models.
import { COLORS } from '../constants.ts';
import { MISS } from '../core/game-data.ts';
import { lifeState, lowerBound, sample } from '../fight/fight.ts';
import { teamCol } from '../fight/sides.ts';
import { mdDraw, mdHeight, mdKind } from '../models/index.ts';
import { groundPoly } from './areas.ts';
import { W2S, cam } from './camera2d.ts';
import { canvas, context2d, ctx } from './canvas.ts';
import { fiPos } from './fight-info.ts';
import { weaponAt } from './figures.ts';
import { skipA } from './spotlight.ts';
import { hpAt, label } from './tokens.ts';
import { P3, c3 } from '../render3d/camera3d.ts';
import { groundAt } from '../render3d/terrain.ts';
import { opt, state } from '../state.ts';
import type { Agent, Fight, Hit, Point, Sample, ScreenPoint } from '../types.ts';

/* siege and other placed gadgets (gates and walls show up here too when a fight happens at them) */
export const SIEGE =
  /catapult|trebuchet|ballista|arrow cart|flame ram|ram$|shield generator|cannon|mortar|oil|gate|wall|golem/i;

export const GADUNK = (n: string) => /^it\d+(-\d+)?$/i.test(n || '');

export function gadgetName(a: Agent) {
  const n = a.n || '';
  if (GADUNK(n)) return `Unnamed object (game id ${n.match(/\d+/)![0]})`;
  return n || 'Object';
}

export function gadgetLabel(a: Agent) {
  const n = a.n || '';
  if (GADUNK(n)) return '?';
  const m: Record<string, string> = {
    'battle standard': 'STD',
    'banner of tactics': 'TAC',
    'banner of strength': 'STR',
    'banner of discipline': 'DIS',
    'banner of defense': 'DEF',
    'spirit banner': 'SPB',
    'guild heroes banner': 'GLD',
    'continuum rift': 'RFT',
    catapult: 'CAT',
    trebuchet: 'TRB',
    ballista: 'BAL',
    'arrow cart': 'AC',
    'flame ram': 'RAM',
    'shield generator': 'SG',
    cannon: 'CAN',
    mortar: 'MOR',
    oil: 'OIL',
    gate: 'GATE',
    wall: 'WALL',
    golem: 'GOL',
    banner: 'BAN',
    standard: 'BAN',
    portal: 'POR',
    tablet: 'TAB',
    'black hole': 'BH',
    'first aid': 'AID',
  };
  for (const k in m) if (n.toLowerCase().includes(k)) return m[k];
  return n.slice(0, 3).toUpperCase();
}

/** Drawn summons, and how far down the feet are. */
const SPR = new Map<string, { c: HTMLCanvasElement; gy: number }>();

export function sumKind(a: Agent) {
  if (a._mk === undefined) a._mk = mdKind(a.n) || null;
  return a._mk;
}

export function sumOn(a: Agent) {
  const k = sumKind(a);
  return opt.summons && !!k && (k !== 'siege' || opt.siege);
}

export function sumFacing(a: Agent, s: Sample) {
  const q = sample(a, state.time - 300);
  if (q) {
    const dx = s[1] - q[1];
    if (Math.abs(dx) > 4) a._fl = dx < 0;
  }
  return !!a._fl;
}

function sumSprite(a: Agent, px: number, flip: boolean) {
  const k = sumKind(a);
  const b = Math.max(12, Math.min(220, Math.round(px / 4) * 4));
  const fr = Math.floor(state.time / 125) & 15;
  const own = a.own;
  const prof = (own && own.pr) || '';
  const key = a.n + '|' + b + '|' + (flip ? 1 : 0) + '|' + fr + '|' + prof;
  const known = SPR.get(key);
  if (known) return known;
  const W = Math.ceil(b * 2.1);
  const H = Math.ceil(b * 1.35);
  const gy = Math.round(b * 1.2);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = context2d(c);
  const sc = b / mdHeight(k, a.n);
  g.translate(W / 2, gy);
  g.scale(sc, sc);
  const weapon = k === 'clone' && own ? weaponAt(own, state.time)?.main?.toLowerCase() : null;
  mdDraw(g, a.n, fr * 0.125, { flip, prof: prof || 'Mesmer', weapon });
  const sprite = { c, gy };
  SPR.set(key, sprite);
  if (SPR.size > 600) {
    let i = 0;
    for (const kk of SPR.keys()) {
      SPR.delete(kk);
      if (++i > 150) break;
    }
  }
  return sprite;
}

// draw one summon: (x,y) = its feet on screen, px = its height on screen
export function drawSumm(a: Agent, x: number, y: number, px: number, flip: boolean) {
  const col = teamCol(a.t);
  const mine = state.selected && a.own === state.selected;
  ctx.save();
  const rw = Math.max(6, px * 0.32);
  ctx.beginPath();
  ctx.ellipse(x, y, rw, rw * 0.36, 0, 0, 7);
  ctx.fillStyle = col + '33';
  ctx.fill();
  ctx.lineWidth = mine ? 2.4 : 1.4;
  ctx.strokeStyle = mine ? '#ffffff' : col;
  ctx.stroke();
  const { c, gy } = sumSprite(a, px, flip);
  ctx.drawImage(c, x - c.width / 2, y - gy);
  const hp = hpAt(a, state.time);
  if (hp > 0 && hp < 99.5 && px >= 18) {
    const w = Math.max(16, px * 0.5);
    ctx.fillStyle = '#000000b0';
    ctx.fillRect(x - w / 2, y - px - 6, w, 3);
    ctx.fillStyle = hp > 60 ? '#5bd46b' : hp > 30 ? '#f0b43c' : '#ff5f5a';
    ctx.fillRect(x - w / 2, y - px - 6, (w * hp) / 100, 3);
  }
  const at = mine ? a.own?.cur : null;
  if (at) {
    const os = state.view3d ? a.own!.scr : W2S(at.s[1], at.s[2]);
    if (os) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y - px * 0.4);
      ctx.lineTo(os[0], os[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (sumKind(a) === 'siege' && px < 34) {
    const l = gadgetLabel(a);
    ctx.font = '700 9px "Segoe UI",system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000c';
    ctx.strokeText(l, x, y + 11);
    ctx.fillStyle = col;
    ctx.fillText(l, x, y + 11);
  }
  ctx.restore();
  state.gadgets.push([a, x, y - px * 0.45, Math.max(8, px * 0.4), Math.max(8, px * 0.55)]);
}

/** Summons of one team. */
export interface SummonCounts {
  pets: number;
  illus: number;
  spirit: number;
  other: number;
  siege: number;
}

const SUMGRP: Record<string, keyof SummonCounts | undefined> = {
  pet: 'pets',
  clone: 'illus',
  phantasm: 'illus',
  rspirit: 'spirit',
  nature: 'spirit',
  sweapon: 'spirit',
  siege: 'siege',
  fire: 'other',
  air: 'other',
  water: 'other',
  earth: 'other',
  ice: 'other',
  hound: 'other',
  minion: 'other',
  turret: 'other',
  gyro: 'other',
  mech: 'other',
};

let SUMC: { k: number; d: Fight | null; c: Record<number, SummonCounts> } = { k: -1, d: null, c: {} };

function sumAlive(a: Agent, t: number) {
  const tr = a.tr;
  if (!tr || !tr.length || tr[0][0] > t || tr[tr.length - 1][0] < t - 1500) return false;
  return lifeState(a, t) !== 'dead';
}

/** Summons alive now, by team. */
export function sumCounts() {
  const fight = state.fight!;
  const k = Math.floor(state.time / 500);
  if (SUMC.k === k && SUMC.d === fight) return SUMC.c;
  const c: Record<number, SummonCounts> = {};
  for (const a of fight.agents) {
    if (a.p) continue;
    const g = SUMGRP[sumKind(a) ?? ''];
    if (!g || !sumAlive(a, state.time)) continue;
    const t = a.own ? a.own.t : a.t;
    (c[t] ??= { pets: 0, illus: 0, spirit: 0, other: 0, siege: 0 })[g]++;
  }
  SUMC = { k, d: fight, c };
  return c;
}

function siegeRange(n: string) {
  n = String(n || '').toLowerCase();
  if (/arrow cart/.test(n)) return 2500;
  if (/ballista/.test(n)) return /superior/.test(n) ? 4000 : 3000;
  if (/catapult/.test(n)) return 4000;
  if (/trebuchet/.test(n)) return 10000;
  if (/ram/.test(n)) return 360;
  if (/shield generator/.test(n)) return /guild/.test(n) ? 3750 : /superior/.test(n) ? 3300 : 2200;
  if (/golem/.test(n)) return 300;
  return 0;
}

// the siege engine a hit came from: the source itself, or the siege the attacker stands at when it is a siege skill
// arcdps credits siege damage to the siege engine itself (checked on real keep fights)
function siegeOf(h: Hit) {
  return h.s && !h.s.p && sumKind(h.s) === 'siege' ? h.s : null;
}

let summonEnds: { d: Fight; L: { t: number; a: Agent }[] } | null = null;

function sumEnds() {
  const fight = state.fight!;
  if (summonEnds?.d === fight) return summonEnds.L;
  const L: { t: number; a: Agent }[] = [];
  for (const a of fight.agents) {
    if (a.p || !sumKind(a) || !a.tr || !a.tr.length) continue;
    let t = null;
    for (const e of a.ev || []) {
      if (e[1] === 'dead') {
        t = e[0];
        break;
      }
    }
    if (t == null) {
      const lt = Math.max(a.tr[a.tr.length - 1][0], a.ls != null ? a.ls + 1000 : 0);
      if (lt < fight.dur - 500) t = lt;
    }
    if (t != null) L.push({ t, a });
  }
  L.sort((x, y) => x.t - y.t);
  summonEnds = { d: fight, L };
  return L;
}

export function drawSumExtras(is3d: boolean) {
  if (!state.fight || !opt.summons) return;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const on = (p: Point | ScreenPoint | null): p is ScreenPoint =>
    !!p && p[0] > -80 && p[0] < W + 80 && p[1] > -80 && p[1] < H + 80;
  ctx.save();
  // siege at work: a line from the engine to what it hit, fading over 1.5 s
  if (opt.siege) {
    const Hh = state.fight.hits;
    let n = 0;
    for (let i = lowerBound(Hh, state.time - 1500); i < Hh.length && Hh[i].t <= state.time && n < 80; i++) {
      const h = Hh[i];
      if (!h.d || MISS.has(h.r) || skipA(h.d)) continue;
      const sg = siegeOf(h);
      if (!sg) continue;
      const a = fiPos(sg, h.t, is3d ? 60 : 0, is3d);
      const b = fiPos(h.d, h.t, is3d ? 60 : 0, is3d);
      if (!a || !b || (!on(a) && !on(b))) continue;
      n++;
      const age = (state.time - h.t) / 1500;
      const col = teamCol(sg.own ? sg.own.t : sg.t);
      ctx.globalAlpha = 0.75 * (1 - age);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1 - age;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(b[0], b[1], 3 + age * 7, 0, 7);
      ctx.fill();
    }
  }
  // range of the siege under the mouse
  if (state.hoveredSummon && sumKind(state.hoveredSummon) === 'siege' && state.hoveredSummon.cur) {
    const r = siegeRange(state.hoveredSummon.n);
    const s = state.hoveredSummon.cur.s;
    if (r) {
      const col = teamCol(state.hoveredSummon.own ? state.hoveredSummon.own.t : state.hoveredSummon.t);
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([10, 6]);
      if (is3d) {
        const pts = groundPoly(s[1], s[2], r, groundAt(s[1], s[2]) ?? s[3]);
        if (pts) {
          ctx.beginPath();
          pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
          ctx.closePath();
          ctx.stroke();
          ctx.globalAlpha = 0.06;
          ctx.fillStyle = col;
          ctx.fill();
        }
      } else {
        const [x, y] = W2S(s[1], s[2]);
        ctx.beginPath();
        ctx.arc(x, y, r * cam.z, 0, 7);
        ctx.stroke();
        ctx.globalAlpha = 0.06;
        ctx.fillStyle = col;
        ctx.fill();
      }
      ctx.setLineDash([]);
    }
  }
  // a puff where a summon died or vanished (1.2 s)
  const L = sumEnds();
  for (let i = lowerBound(L, state.time - 1200); i < L.length && L[i].t <= state.time; i++) {
    const { t, a } = L[i];
    if (skipA(a)) continue;
    const p = fiPos(a, t, is3d ? 40 : 0, is3d);
    if (!on(p)) continue;
    const age = (state.time - t) / 1200;
    const k = sumKind(a);
    const ill = k === 'clone' || k === 'phantasm';
    const col = ill ? '#ff8ae8' : k === 'siege' ? '#b8b0a0' : teamCol(a.own ? a.own.t : a.t);
    const R =
      (is3d ? Math.max(8, Math.min(30, (c3.F * 60) / p[2])) : Math.max(8, Math.min(26, 90 * cam.z))) * (0.6 + age);
    ctx.globalAlpha = (1 - age) * 0.8;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p[0], p[1], R, 0, 7);
    ctx.stroke();
    for (let j = 0; j < 7; j++) {
      const an = j * 0.9 + (a.id || 0);
      const d = R * (0.5 + age * 0.9);
      ctx.fillStyle = ill ? '#ffd0f6' : col;
      ctx.globalAlpha = (1 - age) * 0.9;
      if (ill) {
        ctx.beginPath();
        ctx.moveTo(p[0] + Math.cos(an) * d, p[1] + Math.sin(an) * d - 3);
        ctx.lineTo(p[0] + Math.cos(an) * d + 3, p[1] + Math.sin(an) * d + 2);
        ctx.lineTo(p[0] + Math.cos(an) * d - 3, p[1] + Math.sin(an) * d + 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p[0] + Math.cos(an) * d, p[1] + Math.sin(an) * d - age * 8, 2.4 * (1 - age) + 1, 0, 7);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export function sumPx2D(a: Agent) {
  return Math.max(18, Math.min(84, mdHeight(sumKind(a), a.n) * cam.z * 1.5));
}

export function drawGadget(a: Agent, x: number, y: number, R: number) {
  if (sumOn(a) && a.cur) {
    const s = a.cur.s;
    if (state.view3d) {
      const top = P3(s[1], s[3] + mdHeight(sumKind(a), a.n) * 1.1, s[2]);
      const ft = P3(s[1], s[3], s[2]);
      if (top && ft) {
        const px = Math.max(10, Math.min(260, ft[1] - top[1]));
        if (px >= 10) {
          drawSumm(a, ft[0], ft[1], px, false);
          return;
        }
      }
    } else {
      const [sx, sy] = W2S(s[1], s[2]);
      drawSumm(a, sx, sy, sumPx2D(a), false);
      return;
    }
  }
  const siege = SIEGE.test(a.n);
  const col = teamCol(a.t);
  const hp = hpAt(a, state.time);
  const w = R * 2.6;
  const h = R * 1.5;
  state.gadgets.push([a, x, y, w / 2 + 3, h / 2 + 3]);
  ctx.fillStyle = siege ? '#2a2f33' : '#1d2326';
  ctx.strokeStyle = col;
  ctx.lineWidth = siege ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, 3) : ctx.rect(x - w / 2, y - h / 2, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = siege ? '#ffd27a' : COLORS.mute;
  ctx.font = `800 ${Math.max(8, Math.round(h * 0.6))}px Bahnschrift,"Arial Narrow",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(gadgetLabel(a), x, y + 0.5);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
  if (hp < 99.5 && hp > 0) {
    ctx.fillStyle = '#000000b0';
    ctx.fillRect(x - w / 2, y + h / 2 + 2, w, 3);
    ctx.fillStyle = hp > 60 ? '#5bd46b' : hp > 30 ? '#f0b43c' : '#ff5f5a';
    ctx.fillRect(x - w / 2, y + h / 2 + 2, (w * hp) / 100, 3);
  }
  if (siege && (R >= 6 || a === state.selected)) {
    label(a.n + (hp < 99.5 ? ` ${Math.round(hp)}%` : ''), x + w / 2 + 4, y + 4);
  }
}
