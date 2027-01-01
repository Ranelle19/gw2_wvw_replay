// Merges a second log of the same fight into the open one.
import { prep } from './fight.ts';
import { flipRaw } from './flip.ts';
import { loadNotes } from './notes.ts';
import { readLog } from '../logs/open.ts';
import { draw } from '../render/draw.ts';
import { state } from '../state.ts';
import { alertBox, errorText } from '../toast.ts';
import type { Agent, Hit, MissilePoint, Sample } from '../types.ts';

export function trackAt(tr: Sample[], t: number) {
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

function matchScore(a: Agent, b: Agent, off: number, smooth = false) {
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

export async function mergeFile(f: File) {
  try {
    alertBox('Merging ' + f.name + '…');
    const fight = state.fight!;
    const D2 = await readLog(f);
    if (!!D2.flipped !== !!fight.flipped) flipRaw(D2);
    if (D2.mapid !== fight.mapid) throw new Error('it is from a different map');
    // 1. time offset: server clock, refined with squad members seen in both logs
    let off = D2.serverTs && fight.serverTs ? (D2.serverTs - fight.serverTs) * 1000 : 0;
    const byAcc = new Map(fight.agents.filter(a => a.sq).map(a => [a.ac, a]));
    const pairs = D2.agents.filter(b => b.sq && byAcc.has(b.ac)).map(b => [byAcc.get(b.ac)!, b] as const);
    if (!pairs.length && !(D2.serverTs && fight.serverTs)) {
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
    const shift = (t: number) => t + off; // D2 time -> D time
    for (const b of D2.agents) {
      b.tr = b.tr.map(s => [shift(s[0]), s[1], s[2], s[3]]);
      b.ev = b.ev.map(e => [shift(e[0]), e[1]]);
      b.sp_ = b.sp_.map(e => [shift(e[0]), e[1]]);
    }
    // 2. match agents
    const map = new Map<Agent, Agent>();
    let added = 0;
    let filled = 0;
    const used = new Set<Agent>();
    for (const b of D2.agents) {
      let a: Agent | null = null;
      if (b.sq) a = byAcc.get(b.ac) || null;
      else {
        let bs = 0.6;
        for (const c of fight.agents) {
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
        const near = (t: number) => {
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
        b.id = fight.agents.length;
        fight.agents.push(b);
        map.set(b, b);
        added++;
        if (b.bf) for (const id in b.bf) b.bf[id] = b.bf[id].map(([s, e]) => [shift(s), shift(e)]);
      }
    }
    // 3. bring over hits / projectiles that involve players the main log did not have
    const isNew = (a: Agent) => map.get(a) === a;
    const key = (h: Hit) => Math.round(h.t / 200) + '|' + h.own.id + '|' + h.d.id + '|' + h.sk + '|' + h.v;
    const seen = new Set(fight.hits.map(key));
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
      fight.hits.push(nh_);
      nh++;
    }
    fight.hits.sort((a, b) => a.t - b.t);
    for (const m of D2.missiles) {
      const o = map.get(m.own);
      const s = map.get(m.s);
      if (!o || !s || !isNew(m.own)) continue;
      fight.missiles.push({
        ...m,
        own: o,
        s,
        t0: shift(m.t0),
        t1: shift(m.t1),
        segs: m.segs.map(g => ({ ...g, t: shift(g.t) })),
        kf: m.kf.map(k => k.with(0, shift(k[0])) as MissilePoint),
      });
    }
    fight.missiles.sort((a, b) => a.t0 - b.t0);
    fight.merged =
      (fight.merged ? fight.merged + ' ' : '') +
      `Merged ${f.name}: clocks lined up (${(off / 1000).toFixed(1)} s apart), ${added} new players added, ${filled} players' movement filled in, ${nh} extra hits.`;
    // a new object, so that the panels start over
    state.fight = { ...fight };
    state.agents = fight.agents;
    prep();
    loadNotes();
    state.tab = 'compare';
    draw();
    alertBox('Merged ' + f.name + '.');
  } catch (e) {
    alertBox('Could not merge ' + f.name + ': ' + errorText(e));
  }
}
