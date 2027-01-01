// Commander pressure: 5 s window ending at the cursor, tag against squadmates facing the same enemies.
import { cmdLogged } from './analysis.js';
import { lifeState, lowerBound, sample } from './fight.js';
import { tagFocus } from '../render/overlays2d.js';
import { opt, state } from '../state.js';
import { readSetting } from '../util/dom.js';
import { median } from '../util/format.js';

export const PRESS = { win: 5000, step: 500, band: 300, gate: 1200, front: 5, group: 300 };

// which hit results count: strikes that landed, and contacts the target defended. Crowd-control rows, downs, kills and other outcomes are left out.
const STRIKE_R = new Set([0, 1, 2]);

const DEF_R = new Set([3, 4, 6, 7]);

const contact = h => STRIKE_R.has(h.r) || DEF_R.has(h.r);

// time ranges where player c held the squad tag (a manual pick counts for the whole fight)
function tagSpans(c) {
  if (state.manualCommander) return c === state.manualCommander ? [[0, Infinity]] : [];
  const S = [];
  let on = null;
  for (const [tt, r, o] of state.fight.cmd) {
    if (r !== c) continue;
    if (o) {
      if (on == null) on = tt;
    } else if (on != null) {
      S.push([on, tt]);
      on = null;
    }
  }
  if (on != null) S.push([on, Infinity]);
  return S;
}

const inSpans = (S, t) => S.some(([a, b]) => t >= a && t < b);

const stBefore = (a, t) => lifeState(a, t - 1);

// position for the step [s0,s1): at its midpoint, or, if the player died before the midpoint, just before the death
function livePos(a, s0, s1) {
  const ts = (s0 + s1) / 2;
  let t = ts;
  if (lifeState(a, ts) === 'dead') {
    let d = null;
    for (const e of a.ev) {
      if (e[0] > ts) break;
      if (e[0] > s0 && e[1] === 'dead') d = e[0];
    }
    if (d == null) return null;
    t = d - 1;
  }
  const s = sample(a, t);
  if (!s || t - s[0] > 2000) return null;
  return s;
}

// share of [s0,s1) that player a spent standing (not downed or dead)
function standFrac(a, s0, s1) {
  let st = lifeState(a, s0);
  let t = s0;
  let up = 0;
  for (const e of a.ev) {
    if (e[0] <= s0) continue;
    if (e[0] >= s1) break;
    if (st === 'ok') up += e[0] - t;
    t = e[0];
    st = e[1] === 'up' ? 'ok' : e[1];
  }
  if (st === 'ok') up += s1 - t;
  return up / (s1 - s0);
}

function freshPos(a, t) {
  const s = sample(a, t);
  if (!s || t - s[0] > 2000 || lifeState(a, t) === 'dead') return null;
  return s;
}

export function pressureAt(T) {
  if (!state.fight) return { none: true };
  const c = cmdLogged(T);
  if (!c) return { none: true, main: state.fight.mainCmd || null };
  const t1 = T;
  const t0 = Math.max(0, T - PRESS.win);
  const N = Math.max(1, Math.round((t1 - t0) / PRESS.step));
  const dt = PRESS.step / 1000;
  const mates = state.players.filter(a => a.sq && a !== c);
  const foes = state.players.filter(a => a.t !== c.t);
  const TS = tagSpans(c);
  const tagged = t => inSpans(TS, t);
  // a step counts when the tag is up and an enemy is close; its weight is the share of the step the player was standing
  const eng = new Uint8Array(N);
  const up = new Float32Array(N);
  const elig = new Map();
  for (let i = 0; i < N; i++) {
    const ts = t0 + (i + 0.5) * PRESS.step;
    const s0 = t0 + i * PRESS.step;
    const s1 = Math.min(t1, s0 + PRESS.step);
    if (!tagged(s0) || !tagged(s1 - 1)) continue;
    const tp = livePos(c, s0, s1);
    if (!tp) continue;
    up[i] = standFrac(c, s0, s1);
    const ep = [];
    for (const e of foes) {
      const q = freshPos(e, ts);
      if (q) ep.push([Math.hypot(q[1] - tp[1], q[2] - tp[2]), q]);
    }
    if (!ep.length) continue;
    ep.sort((x, y) => x[0] - y[0]);
    if (ep[0][0] > PRESS.gate) continue;
    eng[i] = 1;
    const fr = ep.slice(0, PRESS.front).map(x => x[1]);
    const dist = p => fr.reduce((s, q) => s + Math.hypot(q[1] - p[1], q[2] - p[2]), 0) / fr.length;
    const dTag = dist(tp);
    for (const m of mates) {
      const mp = livePos(m, s0, s1);
      if (!mp) continue;
      const f = standFrac(m, s0, s1);
      if (!f) continue;
      if (Math.abs(dist(mp) - dTag) <= PRESS.band) {
        let E = elig.get(m);
        if (!E) {
          E = new Float32Array(N);
          elig.set(m, E);
        }
        E[i] = f;
      }
    }
  }
  const E = eng.reduce((s, v, i) => s + v * up[i], 0);
  // attackers: enemy players only (summons are already credited to their owner); unresolved NPCs are left out
  const isFoe = h => h.own && h.own.p && h.own.t !== c.t;
  const stepOf = t => Math.min(N - 1, Math.max(0, Math.floor((t - t0) / PRESS.step)));
  // single observed recipient: no other squad member got a contact from the same attacker and skill within 300 ms either side
  const grp = new Map();
  const Hh = state.fight.hits;
  const G = PRESS.group;
  for (let i = lowerBound(Hh, t0 - G); i < Hh.length && Hh[i].t <= t1 + G; i++) {
    const h = Hh[i];
    if (!h.d || !h.d.sq || !isFoe(h) || !contact(h)) continue;
    const k = h.own.id + '|' + h.sk;
    let g = grp.get(k);
    if (!g) {
      g = [];
      grp.set(k, g);
    }
    g.push(h);
  }
  const single = h => {
    const g = grp.get(h.own.id + '|' + h.sk) || [];
    return !g.some(o => o.d !== h.d && Math.abs(o.t - h.t) <= G);
  };
  let tag = 0;
  let tagDef = 0;
  let tagSingle = 0;
  let tagDownN = 0;
  const tagAtk = new Set();
  const pS = new Map();
  const pAtk = new Map();
  for (let i = lowerBound(Hh, t0); i < Hh.length && Hh[i].t <= t1; i++) {
    const h = Hh[i];
    if (!h.d || !isFoe(h) || !contact(h)) continue;
    const st = stepOf(h.t);
    if (h.d === c) {
      if (!tagged(h.t)) continue;
      const s = stBefore(c, h.t);
      if (s === 'down') {
        tagDownN++;
        continue;
      }
      if (s !== 'ok' || !eng[st]) continue;
      tag++;
      if (DEF_R.has(h.r)) tagDef++;
      tagAtk.add(h.own);
      if (single(h)) tagSingle++;
    } else {
      const el = elig.get(h.d);
      if (!el || !el[st] || stBefore(h.d, h.t) !== 'ok') continue;
      pS.set(h.d, (pS.get(h.d) || 0) + 1);
      let A = pAtk.get(h.d);
      if (!A) {
        A = new Set();
        pAtk.set(h.d, A);
      }
      A.add(h.own);
    }
  }
  // recorded targets (cast animations and missiles aimed at someone)
  let tagA = 0;
  let tagM = 0;
  const pA = new Map();
  const pM = new Map();
  const AM = state.fight.aims || [];
  for (let i = lowerBound(AM, t0); i < AM.length && AM[i].t <= t1; i++) {
    const x = AM[i];
    if (!x.own || !x.own.p || x.own.t === c.t) continue;
    const st = stepOf(x.t);
    if (x.d === c) {
      if (tagged(x.t) && eng[st] && stBefore(c, x.t) === 'ok') {
        if (x.k === 'a') tagA++;
        else tagM++;
      }
    } else {
      const el = elig.get(x.d);
      if (el && el[st]) {
        const M = x.k === 'a' ? pA : pM;
        M.set(x.d, (M.get(x.d) || 0) + 1);
      }
    }
  }
  // peers: per-second rates over the time each one qualified (at least 1 s)
  const peers = [];
  for (const [m, el] of elig) {
    const e = el.reduce((s, v) => s + v, 0);
    if (e * dt < 1) continue;
    const sec = e * dt;
    peers.push({
      m,
      sec,
      str: (pS.get(m) || 0) / sec,
      atk: (pAtk.get(m) || new Set()).size,
      an: (pA.get(m) || 0) / sec,
      mi: (pM.get(m) || 0) / sec,
    });
  }
  const tsec = E * dt;
  const r = {
    c,
    manual: !!state.manualCommander,
    t0,
    t1,
    tsec,
    engaged: E > 0,
    peers: peers.length,
    tag,
    tagDef,
    tagSingle,
    tagDownN,
    tagAtk: tagAtk.size,
    tagA,
    tagM,
    tagRate: tsec ? tag / tsec : 0,
    base: median(peers.map(p => p.str)),
    baseAtk: median(peers.map(p => p.atk)),
    baseA: median(peers.map(p => p.an)) * tsec,
    baseM: median(peers.map(p => p.mi)) * tsec,
    dmgShare: (tagFocus() || { r5: [] }).r5[Math.floor(T / 1000)] ?? null,
    peerList: peers.sort((a, b) => b.str - a.str),
  };
  r.ratio = r.peers >= 3 && tsec >= 1 ? (r.tagRate + 0.2) / (r.base + 0.2) : null;
  return r;
}

let pressureSeries = null;

export function pressSeries() {
  if (!state.fight || !opt.press) return null;
  if (pressureSeries && pressureSeries.d === state.fight && pressureSeries.cm === state.manualCommander) {
    return pressureSeries;
  }
  const n = Math.ceil(state.fight.dur / 1000) + 1;
  const r = new Float32Array(n).fill(NaN);
  const atk = new Uint16Array(n);
  for (let s = 1; s < n; s++) {
    const p = pressureAt(s * 1000);
    if (p.none || !p.engaged || p.ratio == null) continue;
    r[s] = p.ratio;
    atk[s] = p.tagAtk;
  }
  pressureSeries = { d: state.fight, cm: state.manualCommander, r, atk, th: null, ep: null };
  return pressureSeries;
}

export function pressEps() {
  const S = pressSeries();
  if (!S) return [];
  if (S.th === opt.pressTh) return S.ep;
  const ep = [];
  let cur = null;
  for (let s = 0; s < S.r.length; s++) {
    const v = S.r[s];
    if (!(v >= opt.pressTh)) continue;
    if (cur && s - cur.s1 <= 2) {
      cur.s1 = s;
      if (v > cur.peak) cur.peak = v;
    } else {
      cur = { s0: s, s1: s, peak: v };
      ep.push(cur);
    }
  }
  S.th = opt.pressTh;
  S.ep = ep;
  return ep;
}

export function initPressure() {
  opt.press = readSetting('gw2r_press', '0') === '1';
  opt.pressTh = +readSetting('gw2r_pth', '3') || 3;
  opt.facing = ['off', 'arrows', 'cone'].includes(readSetting('gw2r_facing', ''))
    ? readSetting('gw2r_facing', '')
    : 'cone';
}
