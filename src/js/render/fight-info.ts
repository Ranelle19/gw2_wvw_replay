// Big hits, downs, kills and spikes shown on the map.
import { MISS } from '../core/game-data.ts';
import { lifeState, lowerBound, sample } from '../fight/fight.ts';
import { isUs, teamCol } from '../fight/sides.ts';
import { W2S, cam } from './camera2d.ts';
import { canvas, ctx } from './canvas.ts';
import { skipA } from './spotlight.ts';
import { drawSumExtras } from './summons.ts';
import { P3, c3 } from '../render3d/camera3d.ts';
import { opt, state } from '../state.ts';
import { kfmt } from '../util/format.ts';
import type { Agent, ScreenPoint } from '../types.ts';

export function fiPos(a: Agent, t: number, lift: number, is3d: boolean): ScreenPoint | null {
  const s = sample(a, t);
  if (!s) return null;
  if (is3d) {
    const p = P3(s[1], s[3] + lift, s[2]);
    return p;
  }
  const q = W2S(s[1], s[2]);
  return [q[0], q[1] - lift * Math.min(1, cam.z * 6), 0];
}

export function drawFightInfo(is3d: boolean) {
  drawSumExtras(is3d);
  if (!state.fight || !opt.fightinfo) return;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const on = (p: ScreenPoint | null): p is ScreenPoint =>
    !!p && p[0] > -60 && p[0] < W + 60 && p[1] > -60 && p[1] < H + 60;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // spikes: damage a player took in the last 2 s
  const Hh = state.fight.hits;
  const dmg = new Map();
  for (let i = lowerBound(Hh, state.time - 2000); i < Hh.length && Hh[i].t <= state.time; i++) {
    const h = Hh[i];
    if (!h.d || !h.d.p || MISS.has(h.r) || !(h.v > 0)) continue;
    dmg.set(h.d, (dmg.get(h.d) || 0) + h.v);
  }
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 120);
  for (const [a, v] of dmg) {
    if (v < opt.spikeMin || skipA(a)) continue;
    const st = lifeState(a, state.time);
    if (st === 'dead') continue;
    const p = fiPos(a, state.time, is3d ? 140 : 0, is3d);
    if (!on(p)) continue;
    const R = is3d ? Math.max(10, Math.min(26, (c3.F * 90) / p[2])) : Math.max(10, Math.min(22, 140 * cam.z));
    const us = isUs(a);
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    ctx.strokeStyle = us ? '#ff4d4d' : '#ffb347';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p[0], is3d ? p[1] + R * 0.6 : p[1], R + 6 + pulse * 4, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = '800 13px Bahnschrift,"Arial Narrow",sans-serif';
    const tx = `−${kfmt(v)}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0b0f12';
    ctx.strokeText(tx, p[0], p[1] - R - 14);
    ctx.fillStyle = us ? '#ff6b6b' : '#ffc266';
    ctx.fillText(tx, p[0], p[1] - R - 14);
  }
  // downs and kills where they happened, fading over 6 s
  if (state.score) {
    for (let i = state.score.length - 1; i >= 0; i--) {
      const e = state.score[i];
      if (e.t > state.time) continue;
      if (e.t < state.time - 6000) break;
      const a = e.a;
      if (!a || skipA(a)) continue;
      const p = fiPos(a, e.t, is3d ? 60 : 0, is3d);
      if (!on(p)) continue;
      const age = (state.time - e.t) / 6000;
      const k = e.k === 'k';
      const col = e.by != null ? teamCol(e.by) : '#9aa4ad';
      ctx.globalAlpha = Math.max(0, 1 - age);
      const r = k ? 13 : 11;
      ctx.fillStyle = '#0b0f12d0';
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, 7);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.fillStyle = k ? '#ff5f5a' : '#f0b43c';
      ctx.font = '800 14px "Segoe UI",system-ui,sans-serif';
      ctx.fillText(k ? '✖' : '▼', p[0], p[1] + 1);
    }
  }
  // floating numbers for big hits (last 1.1 s), biggest first
  if (is3d || cam.z >= 0.05) {
    const L = [];
    for (let i = lowerBound(Hh, state.time - 1100); i < Hh.length && Hh[i].t <= state.time; i++) {
      const h = Hh[i];
      if (!h.d || MISS.has(h.r) || !(h.v >= opt.ctMin)) continue;
      L.push(h);
    }
    L.sort((x, y) => y.v - x.v);
    let n = 0;
    for (const h of L) {
      if (n >= 12) break;
      if (skipA(h.d)) continue;
      const p = fiPos(h.d, h.t, is3d ? 190 : 0, is3d);
      if (!on(p)) continue;
      n++;
      const age = (state.time - h.t) / 1100;
      const y = p[1] - 22 - age * 30;
      const inc = isUs(h.d);
      const big = h.v >= opt.ctMin * 3;
      ctx.globalAlpha = Math.max(0, 1 - age * age);
      ctx.font = `800 ${big ? 17 : 13}px Bahnschrift,"Arial Narrow",sans-serif`;
      const tx = kfmt(h.v) + (h.r === 1 ? '!' : '');
      const jx = ((h.t * 7) % 23) - 11;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0b0f12';
      ctx.strokeText(tx, p[0] + jx, y);
      ctx.fillStyle = inc ? '#ff7a7a' : h.r === 1 ? '#ffe066' : '#ffffff';
      ctx.fillText(tx, p[0] + jx, y);
    }
  }
  ctx.restore();
}
