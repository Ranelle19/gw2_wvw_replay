// 2D overlays: commander tag, squad markers and rings.
import { BN, MISS } from '../core/game-data.ts';
import { boonAt, cmdAt } from '../fight/analysis.ts';
import { lifeState } from '../fight/fight.ts';
import { pressEps, pressSeries } from '../fight/pressure.ts';
import { teamCol } from '../fight/sides.ts';
import { groundPoly } from './areas.ts';
import { W2S, cam } from './camera2d.ts';
import { ctx } from './canvas.ts';
import { shotFilter } from './shots.ts';
import { SPF, skipA } from './spotlight.ts';
import { groundAt } from '../render3d/terrain.ts';
import { opt, state } from '../state.ts';
import type { Agent, Ctx, Fight, GroundMarker } from '../types.ts';

// GW2-style commander tag: an upside-down pin with a light core
const CMDC = '#c46cff';

export function drawCmdTag(g: Ctx, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  const pulse = 1 + 0.06 * Math.sin(performance.now() / 260);
  g.scale(pulse, pulse);
  g.shadowColor = CMDC;
  g.shadowBlur = 10;
  g.fillStyle = CMDC;
  g.strokeStyle = '#1a0b24';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-s * 0.25, -s * 0.35, -s * 0.62, -s * 0.62, -s * 0.62, -s * 1.02);
  g.arc(0, -s * 1.02, s * 0.62, Math.PI, 0);
  g.bezierCurveTo(s * 0.62, -s * 0.62, s * 0.25, -s * 0.35, 0, 0);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  g.stroke();
  g.fillStyle = '#f3e2ff';
  g.beginPath();
  g.arc(0, -s * 1.02, s * 0.26, 0, 7);
  g.fill();
  g.restore();
}

export const GMK = ['➤', '●', '♥', '■', '★', '✹', '▲', '✖'];

const TAGR = 600;

/** A stretch in which the enemy hit the commander more than their share. */
interface FocusEpisode {
  t0: number;
  t1: number;
  peak: number;
  /** Attackers. */
  att: number;
  dmg: number;
}

interface TagFocus {
  d: Fight;
  cm: Agent | null;
  /** Per second, over the last 5: times the fair share, and attackers. */
  r5: (number | null)[];
  att5: Uint16Array;
  ep: FocusEpisode[];
  /** Who did the damage, most first. */
  by: [Agent, number][];
  overall: number | null;
  share: number;
  /** Squad size. */
  n: number;
}

// commander focus: how much of the enemy damage on the squad lands on the tag (1× = fair share)
let tagFocusCache: TagFocus | null = null;

export function tagFocus() {
  if (!state.fight) return null;
  if (tagFocusCache && tagFocusCache.d === state.fight && tagFocusCache.cm === state.manualCommander) {
    return tagFocusCache;
  }
  const n = Math.ceil(state.fight.dur / 1000) + 1;
  const tagD = new Float64Array(n);
  const sqD = new Float64Array(n);
  const who: Set<Agent>[] = [];
  const by = new Map<Agent, number>();
  for (const h of state.fight.hits) {
    if (!h.d || !h.d.sq || !(h.v > 0) || MISS.has(h.r) || !h.own || h.own.t === h.d.t) continue;
    const s = Math.min(n - 1, Math.floor(h.t / 1000));
    sqD[s] += h.v;
    const c = cmdAt(h.t);
    if (c && h.d === c) {
      tagD[s] += h.v;
      (who[s] ??= new Set()).add(h.own);
      by.set(h.own, (by.get(h.own) || 0) + h.v);
    }
  }
  const sq = state.players.filter(a => a.sq);
  const alive = new Float32Array(n);
  for (let s = 0; s < n; s++) {
    let k = 0;
    for (const a of sq) if (lifeState(a, s * 1000) !== 'dead') k++;
    alive[s] = k;
  }
  const r5: (number | null)[] = new Array(n).fill(null);
  const att5 = new Uint16Array(n);
  const t5 = new Float64Array(n);
  for (let s = 0; s < n; s++) {
    let a = 0;
    let b = 0;
    const ws = new Set<Agent>();
    for (let k = Math.max(0, s - 4); k <= s; k++) {
      a += tagD[k];
      b += sqD[k];
      if (who[k]) for (const x of who[k]) ws.add(x);
    }
    t5[s] = a;
    att5[s] = ws.size;
    if (b >= 15000 && alive[s] > 1 && cmdAt(s * 1000)) r5[s] = (a / b) * alive[s];
  }
  const ep: FocusEpisode[] = [];
  let cur: FocusEpisode | null = null;
  for (let s = 0; s < n; s++) {
    const r = r5[s];
    const hot = r !== null && r >= 3 && t5[s] >= 12000;
    if (hot) {
      if (!cur) cur = { t0: Math.max(0, s - 4) * 1000, t1: s * 1000, peak: r, att: att5[s], dmg: 0 };
      else {
        cur.t1 = s * 1000;
        cur.peak = Math.max(cur.peak, r);
        cur.att = Math.max(cur.att, att5[s]);
      }
    } else if (cur && s * 1000 - cur.t1 > 2000) {
      ep.push(cur);
      cur = null;
    }
  }
  if (cur) ep.push(cur);
  for (const e of ep) {
    let d = 0;
    for (let s = e.t0 / 1000; s <= e.t1 / 1000; s++) d += tagD[s] || 0;
    e.dmg = d;
  }
  let TT = 0;
  let SS = 0;
  for (let s = 0; s < n; s++) {
    TT += tagD[s];
    SS += sqD[s];
  }
  tagFocusCache = {
    d: state.fight,
    cm: state.manualCommander,
    r5,
    att5,
    ep,
    by: [...by].sort((a, b) => b[1] - a[1]),
    overall: SS > 0 && TT > 0 ? (TT / SS) * sq.length : null,
    share: SS > 0 ? TT / SS : 0,
    n: sq.length,
  };
  return tagFocusCache;
}

export const focusCol = (f: number) => (f >= 3 ? '#ff5f5a' : f >= 1.8 ? '#f0b43c' : '#9aa4ad');

function tagInfo() {
  if (opt.tagring === false || SPF === 'spot') return null;
  const c = cmdAt(state.time);
  if (!c || !c.cur || c.cur.st === 'dead') return null;
  const x = c.cur.s[1];
  const y = c.cur.s[2];
  let on = 0;
  let n = 0;
  for (const a of state.players) {
    if (!a.sq || a === c || !a.cur || a.cur.st === 'dead' || skipA(a)) continue;
    n++;
    if (Math.hypot(a.cur.s[1] - x, a.cur.s[2] - y) <= TAGR) on++;
  }
  return n ? { c, x, y, h: c.cur.s[3], on, n } : null;
}

function tagLabel(t: NonNullable<ReturnType<typeof tagInfo>>, sx: number, sy: number) {
  tagLabel0(t, sx, sy);
  if (opt.press) {
    pressPill(sx, sy);
    return;
  }
  const tf = tagFocus();
  const s = Math.floor(state.time / 1000);
  const f = tf?.r5[s];
  if (!tf || f == null || f < 1.2) return;
  const txt = `Focus ${f.toFixed(1)}× · ${tf.att5[s]} enem${tf.att5[s] === 1 ? 'y' : 'ies'}`;
  const col = focusCol(f);
  ctx.save();
  ctx.font = '800 12px "Segoe UI",system-ui,sans-serif';
  const w = ctx.measureText(txt).width + 12;
  ctx.fillStyle = '#120c0ce0';
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(sx - w / 2, sy + 22, w, 19, 9) : ctx.rect(sx - w / 2, sy + 22, w, 19);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.fillText(txt, sx, sy + 36);
  ctx.restore();
}

function pressPill(sx: number, sy: number) {
  const S = pressSeries();
  if (!S) return;
  const s = Math.min(S.r.length - 1, Math.round(state.time / 1000));
  const v = S.r[s];
  if (!(v >= opt.pressTh)) return;
  const ep = pressEps().find(e => s >= e.s0 && s <= e.s1);
  const fresh = ep && state.time / 1000 - ep.s0 < 2;
  const a = S.atk[s];
  const txt = `${fresh ? '⚠ ' : ''}Tag under pressure ${v.toFixed(1)}× · ${a} enem${a === 1 ? 'y' : 'ies'}`;
  const col = focusCol(v);
  ctx.save();
  ctx.font = '800 12px "Segoe UI",system-ui,sans-serif';
  const w = ctx.measureText(txt).width + 12;
  const y = sy + 22;
  const box = () => {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(sx - w / 2, y, w, 19, 9) : ctx.rect(sx - w / 2, y, w, 19);
  };
  if (fresh) {
    ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(state.time / 140));
    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    box();
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#120c0ce8';
  ctx.strokeStyle = col;
  ctx.lineWidth = fresh ? 2 : 1.4;
  box();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.fillText(txt, sx, y + 14);
  ctx.restore();
}

function tagLabel0(t: NonNullable<ReturnType<typeof tagInfo>>, sx: number, sy: number) {
  const txt = `On tag ${t.on}/${t.n}`;
  ctx.save();
  ctx.font = '700 12px "Segoe UI",system-ui,sans-serif';
  const w = ctx.measureText(txt).width + 12;
  ctx.fillStyle = '#1a0b24d9';
  ctx.strokeStyle = CMDC;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(sx - w / 2, sy, w, 19, 9) : ctx.rect(sx - w / 2, sy, w, 19);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f3e2ff';
  ctx.textAlign = 'center';
  ctx.fillText(txt, sx, sy + 14);
  ctx.restore();
}

export function drawTagRing2D() {
  const t = tagInfo();
  if (!t) return;
  const [sx, sy] = W2S(t.x, t.y);
  const r = TAGR * cam.z;
  if (r < 6) return;
  ctx.save();
  ctx.strokeStyle = CMDC;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, 7);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = CMDC;
  ctx.fill();
  ctx.restore();
  tagLabel(t, sx, sy + r + 4);
}

export function drawTagRing3D() {
  const t = tagInfo();
  if (!t) return;
  const g = groundAt(t.x, t.y) ?? t.h;
  const pts = groundPoly(t.x, t.y, TAGR, g);
  if (!pts) return;
  ctx.save();
  ctx.strokeStyle = CMDC;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = CMDC;
  ctx.fill();
  ctx.restore();
  let lo = pts[0];
  for (const p of pts) if (p[1] > lo[1]) lo = p;
  tagLabel(t, lo[0], lo[1] + 4);
}

export function drawOverlays2D() {
  const fight = state.fight!;
  if (opt.aoe) {
    const F = fight.fx;
    let i = 0;
    while (i < F.length && F[i].t < state.time - 30000) i++;
    for (; i < F.length && F[i].t <= state.time; i++) {
      const f = F[i];
      if (state.time > f.t1) continue;
      if (!shotFilter({ own: f.own, d: null }, 'fx')) continue;
      const [sx, sy] = W2S(f.x, f.y);
      const r = f.r * cam.z;
      if (r < 2) continue;
      const col = teamCol(f.own.t);
      const fade = Math.min(1, (f.t1 - state.time) / 400);
      ctx.globalAlpha = 0.06 * fade;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 0.45 * fade;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
  if (opt.marks && SPF !== 'others') {
    const last = new Map<number, GroundMarker>();
    for (const g of fight.gm) {
      if (g.t > state.time) break;
      last.set(g.i, g);
    }
    for (const g of last.values()) {
      if (g.rm) continue;
      const [sx, sy] = W2S(g.x, g.y);
      ctx.font = '700 20px sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#000a';
      ctx.strokeText(GMK[g.i] || '◆', sx - 8, sy + 7);
      ctx.fillStyle = '#ff7ad9';
      ctx.fillText(GMK[g.i] || '◆', sx - 8, sy + 7);
    }
  }
}

export function drawPlayerExtras2D(a: Agent, sx: number, sy: number, R: number) {
  if (opt.boons && a.bc && a.cur?.st !== 'dead' && ((state.view3d ? R >= 6 : cam.z >= 0.1) || a === state.selected)) {
    const st = boonAt(a, 1122, state.time);
    if (st) {
      ctx.strokeStyle = BN[1122][1];
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, R + 3.5, -Math.PI / 2, -Math.PI / 2 + Math.min(1, st / 10) * Math.PI * 2);
      ctx.stroke();
    }
    let k = 0;
    for (const id of [743, 26980, 1187]) {
      if (boonAt(a, id, state.time)) {
        ctx.fillStyle = BN[id][1];
        ctx.fillRect(sx + R + 2, sy - R + 1 + k * 5, 4, 4);
      }
      k++;
    }
  }
  if (a === cmdAt(state.time)) drawCmdTag(ctx, sx, sy - R - 6, state.view3d ? 15 : 13);
}
