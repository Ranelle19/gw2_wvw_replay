// What hit a player, by skill and by attacker.
import { MISS } from '../core/game-data.ts';
import type { Agent, Fight, Hit, HitResult } from '../types.ts';

/** Hits on a player after t0, up to and including t1. */
export const takenBy = (fight: Fight, a: Agent, t0: number, t1: number) =>
  fight.hits.filter(h => h.d === a && h.own !== a && h.t > t0 && h.t <= t1);

export interface SkillTaken {
  skill: number;
  hits: number;
  crits: number;
  damage: number;
  /** Most damage first. */
  from: Agent[];
}

const byDamage = (m: Map<Agent, number>) => [...m].sort((a, b) => b[1] - a[1]);

export function sumHits(hits: Hit[]) {
  const skills = new Map<number, Omit<SkillTaken, 'from'> & { from: Map<Agent, number> }>();
  const attackers = new Map<Agent, number>();
  const missed = new Map<HitResult, number>();
  let damage = 0;
  let landed = 0;
  let crits = 0;
  for (const h of hits) {
    if (MISS.has(h.r)) {
      missed.set(h.r, (missed.get(h.r) ?? 0) + 1);
      continue;
    }
    let s = skills.get(h.sk);
    if (!s) skills.set(h.sk, (s = { skill: h.sk, hits: 0, crits: 0, damage: 0, from: new Map() }));
    const crit = h.r === 1 ? 1 : 0;
    landed++;
    damage += h.v;
    crits += crit;
    s.hits++;
    s.damage += h.v;
    s.crits += crit;
    s.from.set(h.own, (s.from.get(h.own) ?? 0) + h.v);
    attackers.set(h.own, (attackers.get(h.own) ?? 0) + h.v);
  }
  return {
    damage,
    landed,
    crits,
    missed: [...missed],
    attackers: byDamage(attackers),
    skills: [...skills.values()]
      .sort((a, b) => b.damage - a.damage)
      .map((s): SkillTaken => ({ ...s, from: byDamage(s.from).map(([a]) => a) })),
  };
}
