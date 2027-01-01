// Merges a second log of the same fight into the open one.
import { prep } from './fight.js';
import { flipRaw } from './flip.js';
import { readLog } from '../logs/open.js';
import { draw } from '../render/draw.js';
import { state } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { loadNotes } from '../ui/notes-tab.js';
import { setup } from '../ui/setup.js';
import { renderTab } from '../ui/tabs.js';

export function trackAt(tr, t) {
  if (!tr.length || t < tr[0][0] - 500 || t > tr[tr.length - 1][0] + 500) return null;
  let lo = 0;
  let hi = tr.length - 1;
  if (t <= tr[0][0]) return tr[0];
  if (t >= tr[hi][0]) return tr[hi];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (tr[m][0] <= t) lo = m;
    else hi = m;
  }
  const p = tr[lo];
  const q = tr[hi];
  if (q[0] - p[0] > 3000) return null;
  const f = (t - p[0]) / (q[0] - p[0]);
  return [t, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f, p[3] + (q[3] - p[3]) * f];
}

function matchScore(a, b, off, smooth) {
  let n = 0;
  let close = 0;
  const tr = b.tr;
  const step = Math.max(1, Math.floor(tr.length / 40));
  for (let i = 0; i < tr.length; i += step) {
    const s = tr[i];
    const p = trackAt(a.tr, s[0] - off);
    if (!p) continue;
    n++;
    const d = Math.hypot(p[1] - s[1], p[2] - s[2]);
    close += smooth ? Math.exp(-d / 120) : d < 300 ? 1 : 0;
  }
  return n >= Math.min(4, tr.length) && n > 0 ? close / n : 0;
}

export async function mergeFile(f) {
  try {
    if (state.fight.file === f.name && !confirmMerge(f)) return;
    alertBox('Merging ' + f.name + '…');
    const D2 = await readLog(f);
    if (!!D2.flipped !== !!state.fight.flipped) flipRaw(D2);
    if (D2.mapid !== state.fight.mapid) throw new Error('it is from a different map');
    // 1. time offset: server clock, refined with squad members seen in both logs
    let off = D2.serverTs && state.fight.serverTs ? (D2.serverTs - state.fight.serverTs) * 1000 : 0;
    const byAcc = new Map(state.fight.agents.filter(a => a.sq).map(a => [a.ac, a]));
    const pairs = D2.agents.filter(b => b.sq && byAcc.has(b.ac)).map(b => [byAcc.get(b.ac), b]);
    if (!pairs.length && !(D2.serverTs && state.fight.serverTs)) {
      throw new Error('no shared squad members to line the logs up');
    }
    if (pairs.length) {
      let best = off;
      let bs = -1;
      for (let o = off - 3000; o <= off + 3000; o += 50) {
        let sc = 0;
        for (const [a, b] of pairs) sc += matchScore(a, b, -o, true);
        if (sc > bs + 1e-9 || (Math.abs(sc - bs) < 1e-9 && Math.abs(o - off) < Math.abs(best - off))) {
          bs = sc;
          best = o;
        }
      }
      off = best;
    }
    const shift = t => t + off; // D2 time -> D time
    for (const b of D2.agents) {
      b.tr = b.tr.map(s => [shift(s[0]), s[1], s[2], s[3]]);
      b.ev = b.ev.map(e => [shift(e[0]), e[1]]);
      b.sp_ = b.sp_.map(e => [shift(e[0]), e[1]]);
    }
    // 2. match agents
    const map = new Map();
    let added = 0;
    let filled = 0;
    const used = new Set();
    for (const b of D2.agents) {
      let a = null;
      if (b.sq) a = byAcc.get(b.ac) || null;
      else {
        let bs = 0.6;
        for (const c of state.fight.agents) {
          if (used.has(c) || c.p !== b.p || c.t !== b.t || (b.p && c.sp !== b.sp) || (!b.p && c.n !== b.n)) continue;
          const sc = matchScore(c, b, 0);
          if (sc > bs) {
            bs = sc;
            a = c;
          }
        }
      }
      if (a) {
        used.add(a);
        map.set(b, a);
        const have = a.tr.length;
        const merged = [...a.tr];
        const near = t => {
          const tr = a.tr;
          let lo = 0;
          let hi = tr.length - 1;
          while (lo < hi) {
            const m = (lo + hi) >> 1;
            if (tr[m][0] < t) lo = m + 1;
            else hi = m;
          }
          return Math.min(Math.abs(tr[lo][0] - t), lo ? Math.abs(tr[lo - 1][0] - t) : 1e9) < 250;
        };
        for (const s of b.tr) {
          if (!near(s[0]) && !trackAt(a.tr, s[0])) merged.push(s);
        }
        merged.sort((x, y) => x[0] - y[0]);
        if (merged.length > have) filled++;
        a.tr = merged;
        for (const e of b.ev) if (!a.ev.some(x => x[1] === e[1] && Math.abs(x[0] - e[0]) < 800)) a.ev.push(e);
        a.ev.sort((x, y) => x[0] - y[0]);
        if (b.p && !a.bf && b.bf) {
          a.bf = {};
          for (const id in b.bf) a.bf[id] = b.bf[id].map(([s, e]) => [shift(s), shift(e)]);
        }
      } else {
        b.id = state.fight.agents.length;
        state.fight.agents.push(b);
        map.set(b, b);
        added++;
        if (b.bf) for (const id in b.bf) b.bf[id] = b.bf[id].map(([s, e]) => [shift(s), shift(e)]);
      }
    }
    // 3. bring over hits / projectiles that involve players the main log did not have
    const isNew = a => map.get(a) === a;
    const key = h => Math.round(h.t / 200) + '|' + h.own.id + '|' + h.d.id + '|' + h.sk + '|' + h.v;
    const seen = new Set(state.fight.hits.map(key));
    let nh = 0;
    for (const h of D2.hits) {
      const s = map.get(h.s);
      const d = map.get(h.d);
      const o = map.get(h.own);
      if (!s || !d || !o) continue;
      if (!(isNew(h.s) || isNew(h.d) || isNew(h.own))) continue;
      const nh_ = { ...h, t: shift(h.t), s, d, own: o };
      if (seen.has(key(nh_))) continue;
      seen.add(key(nh_));
      state.fight.hits.push(nh_);
      nh++;
    }
    state.fight.hits.sort((a, b) => a.t - b.t);
    for (const m of D2.missiles) {
      const o = map.get(m.own);
      const s = map.get(m.s);
      if (!o || !s || !isNew(m.own)) continue;
      state.fight.missiles.push({
        ...m,
        own: o,
        s,
        t0: shift(m.t0),
        t1: shift(m.t1),
        segs: m.segs.map(g => ({ ...g, t: shift(g.t) })),
        kf: m.kf.map(k => [shift(k[0]), ...k.slice(1)]),
      });
    }
    state.fight.missiles.sort((a, b) => a.t0 - b.t0);
    state.fight.merged =
      (state.fight.merged ? state.fight.merged + ' ' : '') +
      `Merged ${f.name}: clocks lined up (${(off / 1000).toFixed(1)} s apart), ${added} new players added, ${filled} players' movement filled in, ${nh} extra hits.`;
    // a new object, so that the panels start over
    state.fight = { ...state.fight };
    state.agents = state.fight.agents;
    prep();
    setup();
    loadNotes();
    state.tab = 'compare';
    renderTab();
    draw();
    alertBox('Merged ' + f.name + '.');
  } catch (e) {
    alertBox('Could not merge ' + f.name + ': ' + e.message);
  }
}

function confirmMerge() {
  return true;
}
