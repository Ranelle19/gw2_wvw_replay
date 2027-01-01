// Fight analysis: boons, spikes, commander, cohesion and phases.
import { BN } from '../core/game-data.ts';
import { lifeState, sample } from './fight.ts';
import { isUs } from './sides.ts';
import { state } from '../state.ts';
import { avg } from '../util/format.ts';
import type { Agent, LifeEvent, Sample } from '../types.ts';

const STEP = 250;

export const boonAt = (a: Agent, id: number, t: number) => {
  const c = a.bc && a.bc[id];
  return c ? c[Math.max(0, Math.min(c.length - 1, Math.floor(t / STEP)))] : 0;
};

const ourTag = (r: Agent) => !!r.sq;

export function cmdLogged(t: number) {
  if (state.manualCommander) return state.manualCommander;
  let c = null;
  for (const [tt, r, on] of state.fight!.cmd) {
    if (tt > t) break;
    if (!ourTag(r)) continue;
    if (on) c = r;
    else if (c === r) c = null;
  }
  return c;
}

export function cmdAt(t: number) {
  const fight = state.fight!;
  if (state.manualCommander) return state.manualCommander;
  let c = null;
  for (const [tt, r, on] of fight.cmd) {
    if (tt > t) break;
    if (!ourTag(r)) continue;
    if (on) c = r;
    else if (c === r) c = null;
  }
  return c || fight.mainCmd || null;
}

export function analyze() {
  const fight = state.fight!;
  const nS = Math.ceil(fight.dur / STEP) + 2;
  for (const a of state.players) {
    a.bc = {};
    if (!a.bf) continue;
    for (const id in a.bf) {
      const d = new Int16Array(nS + 1);
      for (const [s, e] of a.bf[id]) {
        const i = Math.max(0, Math.floor(s / STEP));
        const j = Math.min(nS, Math.ceil(Math.min(e, fight.dur) / STEP));
        if (j > i) {
          d[i]++;
          d[j]--;
        }
      }
      const c = new Uint8Array(nS);
      let v = 0;
      for (let i = 0; i < nS; i++) {
        v += d[i];
        c[i] = Math.max(0, Math.min(255, v));
      }
      a.bc[id] = c;
    }
  }
  // main commander = longest tagged
  const tagLen = (ok: (a: Agent) => boolean) => {
    const tag = new Map();
    const cur = new Map();
    for (const [t, r, on] of fight.cmd) {
      if (!ok(r)) continue;
      if (on) {
        if (!cur.has(r)) cur.set(r, t);
      } else if (cur.has(r)) {
        tag.set(r, (tag.get(r) || 0) + t - cur.get(r));
        cur.delete(r);
      }
    }
    for (const [r, t] of cur) tag.set(r, (tag.get(r) || 0) + fight.dur - t);
    return [...tag.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  };
  fight.mainCmd = tagLen(ourTag) || tagLen((r: Agent) => isUs(r));
  fight.mainCmdSquad = !!(fight.mainCmd && fight.mainCmd.sq);
  const secs = Math.ceil(fight.dur / 1000) + 1;
  const sq = state.players.filter(a => a.sq);
  const dps = new Float64Array(secs);
  const edps = new Float64Array(secs);
  const coh = new Array(secs).fill(null);
  const tagd = new Array(secs).fill(null);
  for (const h of fight.hits) {
    if (h.v > 0) {
      const i = Math.floor(h.t / 1000);
      if (i < secs) {
        if (isUs(h.own)) dps[i] += h.v;
        else edps[i] += h.v;
      }
    }
  }
  for (const c of fight.cdmg) {
    const i = Math.floor(c.t / 1000);
    if (i < secs) {
      if (isUs(c.own)) dps[i] += c.v;
      else edps[i] += c.v;
    }
  }
  const up: Record<number, Record<string, number>> = {};
  const tagSum = new Map<Agent, number>();
  const tagN = new Map<Agent, number>();
  for (const a of sq) {
    up[a.id] = { n: 0 };
    for (const id in BN) up[a.id][id] = 0;
  }
  for (let i = 0; i < secs; i++) {
    const t = i * 1000;
    const pts: [Agent, Sample][] = [];
    for (const a of sq) {
      const s = sample(a, t);
      if (!s || lifeState(a, t) === 'dead') continue;
      pts.push([a, s]);
      const u = up[a.id];
      u.n++;
      for (const id in BN) {
        const c = boonAt(a, +id, t);
        u[id] += +id === 740 ? c : c > 0 ? 1 : 0;
      }
    }
    if (pts.length >= 2) {
      const mx = pts.reduce((v, p) => v + p[1][1], 0) / pts.length;
      const my = pts.reduce((v, p) => v + p[1][2], 0) / pts.length;
      coh[i] = pts.reduce((v, p) => v + Math.hypot(p[1][1] - mx, p[1][2] - my), 0) / pts.length;
    }
    const c = cmdAt(t);
    const cs = c && sample(c, t);
    if (cs) {
      let tot = 0;
      let n = 0;
      for (const [a, s] of pts) {
        if (a === c) continue;
        const dd = Math.hypot(s[1] - cs[1], s[2] - cs[2]);
        tot += dd;
        n++;
        tagSum.set(a, (tagSum.get(a) || 0) + dd);
        tagN.set(a, (tagN.get(a) || 0) + 1);
      }
      if (n) tagd[i] = tot / n;
    }
  }
  for (const a of sq) {
    const u = up[a.id];
    a.up = {};
    for (const id in BN) a.up[id] = u.n ? u[id] / u.n : 0;
    a.tagAvg = tagN.has(a) ? tagSum.get(a)! / tagN.get(a)! : null;
  }
  // downs without stability / aegis
  const downs = [];
  for (const a of sq) {
    for (const e of a.ev) {
      if (e[1] === 'down') {
        downs.push({
          t: e[0],
          a,
          stab: boonAt(a, 1122, e[0] - 100),
          aegis: boonAt(a, 743, e[0] - 100) > 0,
          tag: (() => {
            const c = cmdAt(e[0]);
            const cs = c && sample(c, e[0]);
            const s = sample(a, e[0]);
            return cs && s && c !== a ? Math.hypot(s[1] - cs[1], s[2] - cs[2]) : null;
          })(),
        });
      }
    }
  }
  downs.sort((x, y) => x.t - y.t);
  const stabStrips = fight.rem.filter(r => r.k === 'strip' && r.id === 1122 && isUs(r.v));
  // spikes: clusters of enemy downs/deaths
  const kills = [];
  for (const a of state.players) {
    if (!isUs(a)) for (const e of a.ev) if (e[1] === 'down' || e[1] === 'dead') kills.push({ t: e[0], a, k: e[1] });
  }
  kills.sort((x, y) => x.t - y.t);
  const spikes = [];
  let cur = null;
  for (const k of kills) {
    if (cur && k.t - cur.t0 <= 5000) {
      cur.t1 = k.t;
      cur.ev.push(k);
    } else {
      if (cur) spikes.push(cur);
      cur = { t0: k.t, t1: k.t, ev: [k] };
    }
  }
  if (cur) spikes.push(cur);
  const SP = spikes
    .filter(s => s.ev.length >= 3)
    .map(s => {
      const w0 = s.t0 - 4000;
      const w1 = s.t1 + 500;
      const sk = new Map();
      let tot = 0;
      for (const h of fight.hits) {
        if (h.t < w0) continue;
        if (h.t > w1) break;
        if (h.v > 0 && isUs(h.own) && !isUs(h.d)) {
          sk.set(h.sk, (sk.get(h.sk) || 0) + h.v);
          tot += h.v;
        }
      }
      const first = fight.hits.find(h => h.t >= w0 && h.t <= w1 && h.v > 0 && isUs(h.own) && !isUs(h.d));
      const lost = sq.reduce((v, a) => v + a.ev.filter(e => e[1] === 'dead' && e[0] >= w0 && e[0] <= w1).length, 0);
      return {
        t0: s.t0,
        t1: s.t1,
        downs: s.ev.filter(e => e.k === 'down').length,
        deaths: s.ev.filter(e => e.k === 'dead').length,
        dmg: tot,
        top: [...sk.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
        first,
        lost,
        coh: coh[Math.floor(s.t0 / 1000)],
        tag: tagd[Math.floor(s.t0 / 1000)],
      };
    });
  // phases: engaged stretches of squad + enemy damage
  const both = Array.from(dps, (v, i) => v + edps[i]);
  const mx = Math.max(1, ...both);
  const on = both.map(v => v > mx * 0.06);
  const ph = [];
  let st = null;
  let lastOn = -99;
  for (let i = 0; i < secs; i++) {
    if (on[i]) {
      if (st === null) st = i;
      lastOn = i;
    } else if (st !== null && i - lastOn > 6) {
      if (lastOn - st >= 4) ph.push([st, lastOn + 1]);
      st = null;
    }
  }
  if (st !== null && lastOn - st >= 4) ph.push([st, lastOn + 1]);
  const phases = ph.map(([a, b], n) => {
    const t0 = a * 1000;
    const t1 = b * 1000;
    const inR = (t: number) => t >= t0 && t < t1;
    let sd = 0;
    let ed = 0;
    for (let i = a; i < b && i < secs; i++) {
      sd += dps[i];
      ed += edps[i];
    }
    const evs = (f: (a: Agent) => boolean, k: LifeEvent) =>
      state.players.filter(f).reduce((v, x) => v + x.ev.filter(e => e[1] === k && inR(e[0])).length, 0);
    return {
      n: n + 1,
      t0,
      t1,
      sd,
      ed,
      eDowns: evs(x => !isUs(x), 'down'),
      eDeaths: evs(x => !isUs(x), 'dead'),
      sDowns: evs(isUs, 'down'),
      sDeaths: evs(isUs, 'dead'),
      strips: fight.rem.filter(r => r.k === 'strip' && isUs(r.by) && inR(r.t)).length,
      cleanses: fight.rem.filter(r => r.k === 'cleanse' && isUs(r.by) && inR(r.t)).length,
      coh: avg(coh.slice(a, b)),
      tag: avg(tagd.slice(a, b)),
    };
  });
  state.analysis = { dps, edps, coh, tagd, downs, stabStrips, spikes: SP, phases, secs };
}
