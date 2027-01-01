// Running downs and kills per side.
import { MISS } from '../core/game-data.js';
import { drawn, state } from '../state.js';

export function buildScore() {
  state.score = [];
  drawn.score = '';
  if (!state.fight) return;
  const H = state.fight.hits;
  const byT = new Map();
  for (const h of H) {
    if (!h.d || !h.own || MISS.has(h.r)) continue;
    let L = byT.get(h.d);
    if (!L) byT.set(h.d, (L = []));
    L.push(h);
  }
  const credit = (a, t0, t1) => {
    const L = byT.get(a);
    if (!L) return { by: null };
    const dmg = new Map();
    const pd = new Map();
    let lastSide = null;
    let big = null;
    for (const h of L) {
      if (h.t < t0) continue;
      if (h.t > t1) break;
      if (h.own.t === a.t) continue;
      const w = h.r === 8 || h.r === 9 ? 1e9 : Math.max(1, h.v || 0);
      dmg.set(h.own.t, (dmg.get(h.own.t) || 0) + w);
      pd.set(h.own, (pd.get(h.own) || 0) + w);
      lastSide = h.own.t;
      if (!big || (h.v || 0) > (big.v || 0)) big = h;
    }
    let best = null;
    let bv = 0;
    for (const [k, v] of dmg) {
      if (v > bv) {
        bv = v;
        best = k;
      }
    }
    best = best ?? lastSide;
    let who = null;
    let wv = 0;
    for (const [k, v] of pd) {
      if (k.t === best && v > wv) {
        wv = v;
        who = k;
      }
    }
    return { by: best, who: who && who.p ? who : null, sk: big ? big.sk : null };
  };
  for (const a of state.players) {
    let downAt = null;
    for (const e of a.ev) {
      const t = e[0];
      if (e[1] === 'down') {
        downAt = t;
        state.score.push({ t, k: 'd', a, vic: a.t, ...credit(a, t - 3000, t + 300) });
      } else if (e[1] === 'up') downAt = null;
      else if (e[1] === 'dead') {
        const from = downAt !== null && t - downAt < 90000 ? downAt - 3000 : t - 3000;
        state.score.push({ t, k: 'k', a, vic: a.t, ...credit(a, from, t + 300) });
        downAt = null;
      }
    }
  }
  state.score.sort((x, y) => x.t - y.t);
}
