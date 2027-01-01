// Finds dodges, blocks and invulnerability.
import { MISS } from '../core/game-data.js';
import { opt, state } from '../state.js';

const DEFK = { 4: 'evade', 3: 'block', 6: 'invuln', 7: 'miss' };

export const DEFC = { evade: '#5ff3ff', dodge: '#5ff3ff', block: '#ffd23f', invuln: '#ffffff', miss: '#b8c0c6' };

export const DEFL = { evade: 'EVADE', dodge: 'DODGE', block: 'BLOCK', invuln: 'INVULN', miss: 'MISS' };

function buildDefs() {
  const raw = [];
  for (const h of state.fight.hits) if (MISS.has(h.r) && h.d.p && h.own !== h.d) raw.push([h.d, DEFK[h.r], h.t]);
  for (const c of state.fight.casts || []) {
    if (c.s && c.s.p && (c.sk === 65001 || c.sk === 23275 || /^Dodge$/i.test(state.fight.skills[c.sk] || ''))) {
      raw.push([c.s, 'dodge', c.t]);
    }
  }
  raw.sort((p, q) => p[2] - q[2]);
  const open = new Map();
  const out = [];
  for (const [a, k, t] of raw) {
    const id = a.id + k;
    const o = open.get(id);
    if (o && t - o.t1 < 600 && t - o.t0 < 900) {
      o.t1 = t;
      o.n++;
      continue;
    }
    const d = { a, k, t0: t, t1: t, n: 1 };
    open.set(id, d);
    out.push(d);
  }
  // a logged dodge swallows the evades it caused
  for (const d of out) {
    if (d.k === 'evade' && out.some(x => x.k === 'dodge' && x.a === d.a && d.t0 >= x.t0 - 100 && d.t0 <= x.t0 + 900)) {
      d.k = 'evade';
      d.sub = 1;
    }
  }
  state.fight.defs = out;
  state.fight._defsN = state.fight.hits.length;
}

export function defsNow() {
  if (!state.fight.defs || state.fight._defsN !== state.fight.hits.length) buildDefs();
  const L = 1100;
  const out = [];
  for (const d of state.fight.defs) {
    if (d.t0 > state.time) break;
    if (state.time - d.t1 < L && !d.sub) out.push(d);
  }
  return out;
}

export function defVisible(a) {
  return a.cur && a.cur.st !== 'gone' && (opt.npcs || a.p);
}
