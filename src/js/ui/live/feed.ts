// Picks the hits and casts for the skill feed and joins repeats of a skill into one row.
import { MISS } from '../../core/game-data.ts';
import { lowerBound } from '../../fight/fight.ts';
import { isUs } from '../../fight/sides.ts';
import type { Agent, Cast, FeedFilter, Fight, Hit } from '../../types.ts';

const MAX_ROWS = 12;
/** A longer pause than this between two uses starts a new row. */
const JOIN_MS = 1500;
/** How far back the feed looks for the followed player, and for the whole squad. */
const PLAYER_MS = 15000;
const SQUAD_MS = 4000;

interface Row {
  /** Stays the same while the row grows. */
  key: string;
  skill: number;
  count: number;
  /** When the earliest use in the row was. */
  since: number;
}

export interface CastRow extends Row {
  kind: 'cast';
  /** When the latest use was. */
  time: number;
}

export interface HitRow extends Row {
  kind: 'hit';
  /** The latest hit in the row. */
  hit: Hit;
  /** The followed player was hit, rather than hitting. */
  incoming: boolean;
  missed: boolean;
  crit: boolean;
  damage: number;
  targets: Set<Agent>;
}

export type FeedRow = CastRow | HitRow;

/** The part of a time-sorted list in the `ms` before `time`. */
function recent<T extends Hit | Cast>(list: T[], time: number, ms: number): T[] {
  return list
    .slice(lowerBound(list, time - ms), lowerBound(list, time + 1))
    .filter(e => e.t > time - ms && e.t <= time);
}

const isTaken = (h: Hit, player: Agent) => h.d === player && h.own !== player;

export function feedRows(fight: Fight, player: Agent | null, filter: FeedFilter, time: number): FeedRow[] {
  const hits = player
    ? recent(fight.hits, time, PLAYER_MS).filter(
        h => (filter !== 'in' && h.own === player) || (filter !== 'out' && isTaken(h, player)),
      )
    : recent(fight.hits, time, SQUAD_MS).filter(h => isUs(h.own) && !MISS.has(h.r));
  const casts = player && filter !== 'in' ? recent(fight.casts, time, PLAYER_MS).filter(c => c.s === player) : [];
  const newestFirst = [...hits, ...casts].sort((a, b) => b.t - a.t);

  const rows: FeedRow[] = [];
  const open = new Map<string, FeedRow>();
  for (const use of newestFirst) {
    const hit = 'd' in use ? use : null;
    const incoming = !!hit && !!player && hit.own !== player;
    const missed = !!hit && MISS.has(hit.r);
    const same = [hit ? 'hit' : 'cast', hit?.own.id, use.s.id, use.sk, missed, incoming].join('|');
    let row = open.get(same);
    if (!row || row.since - use.t > JOIN_MS) {
      if (rows.length >= MAX_ROWS) break;
      const base = { key: '', skill: use.sk, count: 0, since: use.t };
      row = hit
        ? { ...base, kind: 'hit', hit, incoming, missed, crit: false, damage: 0, targets: new Set() }
        : { ...base, kind: 'cast', time: use.t };
      open.set(same, row);
      rows.push(row);
    }
    row.count++;
    row.since = use.t;
    row.key = same + '|' + use.t;
    if (hit && row.kind === 'hit') {
      row.targets.add(hit.d);
      if (!missed) {
        row.damage += hit.v;
        if (hit.r === 1) row.crit = true;
      }
    }
  }
  return rows;
}

/** Damage the player dealt and took in the last 15 s. */
export function recentDamage(fight: Fight, player: Agent, time: number) {
  let dealt = 0;
  let taken = 0;
  for (const h of recent(fight.hits, time, PLAYER_MS)) {
    if (h.v <= 0 || MISS.has(h.r)) continue;
    if (h.own === player) dealt += h.v;
    else if (h.d === player) taken += h.v;
  }
  return { dealt, taken };
}
