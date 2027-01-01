// Finds dodges, blocks and invulnerability.
import { MISS } from '../core/game-data.ts';
import { opt, state } from '../state.ts';
import type { Agent, Defense, DefenseKind, HitResult } from '../types.ts';

const DEFK: Partial<Record<HitResult, DefenseKind>> = { 4: 'evade', 3: 'block', 6: 'invuln', 7: 'miss' };

export const DEFC = { evade: '#5ff3ff', dodge: '#5ff3ff', block: '#ffd23f', invuln: '#ffffff', miss: '#b8c0c6' };

export const DEFL = { evade: 'EVADE', dodge: 'DODGE', block: 'BLOCK', invuln: 'INVULN', miss: 'MISS' };

function buildDefs() {
  const fight = state.fight!;
  const raw: [Agent, DefenseKind, number][] = [];
  for (const h of fight.hits) if (MISS.has(h.r) && h.d.p && h.own !== h.d) raw.push([h.d, DEFK[h.r]!, h.t]);
  for (const c of fight.casts || []) {
    if (c.s && c.s.p && (c.sk === 65001 || c.sk === 23275 || /^Dodge$/i.test(fight.skills[c.sk] || ''))) {
      raw.push([c.s, 'dodge', c.t]);
    }
  }
  raw.sort((p, q) => p[2] - q[2]);
  const open = new Map<string, Defense>();
  const out: Defense[] = [];
  for (const [a, k, t] of raw) {
    const id = a.id + k;
    const o = open.get(id);
    if (o && t - o.t1 < 600 && t - o.t0 < 900) {
      o.t1 = t;
      o.n++;
      continue;
    }
    const d: Defense = { a, k, t0: t, t1: t, n: 1 };
    open.set(id, d);
    out.push(d);
  }
  // a logged dodge swallows the evades it caused
  for (const d of out) {
    if (d.k === 'evade' && out.some(x => x.k === 'dodge' && x.a === d.a && d.t0 >= x.t0 - 100 && d.t0 <= x.t0 + 900)) {
      d.sub = true;
    }
  }
  fight.defs = out;
  fight._defsN = fight.hits.length;
}

export function defsNow() {
  const fight = state.fight!;
  if (!fight.defs || fight._defsN !== fight.hits.length) buildDefs();
  const L = 1100;
  const out: Defense[] = [];
  for (const d of fight.defs!) {
    if (d.t0 > state.time) break;
    if (state.time - d.t1 < L && !d.sub) out.push(d);
  }
  return out;
}

export function defVisible(a: Agent) {
  return a.cur && (opt.npcs || a.p);
}
