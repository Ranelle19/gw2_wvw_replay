// Totals over all fights of the evening.
import { buildScore } from '../fight/score.ts';
import { withLog } from '../fight/stats.ts';
import { pause, readLog } from './open.ts';
import { mapLabel } from '../map/map-info.ts';
import { dn } from '../render/tokens.ts';
import { state } from '../state.ts';
import type { EveningEntry } from '../types.ts';
import { fmt, fmtN } from '../util/format.ts';

/** What one fight adds to the totals. */
interface FightSummary {
  dur: number;
  map: number;
  /** Downs and kills: whether our side lost someone, who caused it. */
  score: { k: 'd' | 'k'; ours: boolean; by: 'us' | 'en' | null; who: string | null }[];
  players: {
    name: string;
    spec: string;
    dmg: number;
    strips: number;
    cleanses: number;
    downs: number;
    deaths: number;
  }[];
}

export interface PlayerTotals {
  n: string;
  /** Specialisations they played, most used first. */
  spec: string;
  /** Fights. */
  f: number;
  dmg: number;
  /** Kills and downs they caused. */
  kl: number;
  dn: number;
  downed: number;
  deaths: number;
  st: number;
  cl: number;
}

export type TotalKey = Exclude<keyof PlayerTotals, 'n' | 'spec'>;

export interface EveningSummary {
  n: number;
  dur: number;
  maps: string[];
  /** Downs and kills by our side, and how many of us went down or died. */
  us: { d: number; k: number; ld: number; lk: number };
  /** Downs and kills between other sides. */
  unknown: number;
  players: PlayerTotals[];
}

/** null: the log could not be read. */
const summaries = new WeakMap<EveningEntry, FightSummary | null>();

const summarise = (): FightSummary => {
  buildScore();
  return {
    dur: state.fight!.dur,
    map: state.fight!.mapid,
    score: state.score.map(s => ({
      k: s.k,
      ours: state.teams[s.vic] === 'us',
      by: s.by === null ? null : state.teams[s.by] === 'us' ? 'us' : 'en',
      who: s.who?.sq ? dn(s.who) : null,
    })),
    players: state.players
      .filter(a => a.sq)
      .map(a => ({
        name: dn(a),
        spec: a.sp,
        dmg: a.dmg,
        strips: a.strips,
        cleanses: a.cleanses,
        downs: a.downs,
        deaths: a.deaths,
      })),
  };
};

/** Adds up every readable fight in the list. */
export async function eveningSummary(onProgress: (text: string) => void): Promise<EveningSummary> {
  const keep = state.score;
  try {
    for (const [i, e] of state.evening.entries()) {
      if (summaries.has(e)) continue;
      onProgress(`Reading fight ${i + 1} of ${state.evening.length}…`);
      await pause();
      try {
        const fight = await readLog(new File([e.ab], e.name));
        summaries.set(e, withLog(fight, summarise));
      } catch {
        summaries.set(e, null);
      }
    }
  } finally {
    state.score = keep;
  }
  const out: EveningSummary = {
    n: 0,
    dur: 0,
    maps: [],
    us: { d: 0, k: 0, ld: 0, lk: 0 },
    unknown: 0,
    players: [],
  };
  const players = new Map<string, PlayerTotals & { specs: Map<string, number> }>();
  const maps = new Map<string, number>();
  const totals = (n: string) => {
    let p = players.get(n);
    if (!p) {
      p = { n, spec: '', f: 0, dmg: 0, kl: 0, dn: 0, downed: 0, deaths: 0, st: 0, cl: 0, specs: new Map() };
      players.set(n, p);
    }
    return p;
  };
  for (const e of state.evening) {
    const s = summaries.get(e);
    if (!s) continue;
    out.n++;
    out.dur += s.dur;
    maps.set(mapLabel(s.map), (maps.get(mapLabel(s.map)) ?? 0) + 1);
    for (const x of s.score) {
      if (x.ours) out.us[x.k === 'd' ? 'ld' : 'lk']++;
      if (x.by === null) out.unknown++;
      if (x.by !== 'us') continue;
      out.us[x.k]++;
      if (x.who) totals(x.who)[x.k === 'd' ? 'dn' : 'kl']++;
    }
    for (const a of s.players) {
      const p = totals(a.name);
      p.f++;
      p.dmg += a.dmg;
      p.st += a.strips;
      p.cl += a.cleanses;
      p.downed += a.downs;
      p.deaths += a.deaths;
      p.specs.set(a.spec, (p.specs.get(a.spec) ?? 0) + 1);
    }
  }
  out.maps = [...maps].map(([m, c]) => (c > 1 ? `${m} ×${c}` : m));
  out.players = [...players.values()]
    .filter(p => p.f)
    .map(({ specs, ...p }) => ({
      ...p,
      spec: [...specs]
        .sort((a, b) => b[1] - a[1])
        .map(x => x[0])
        .join(' / '),
    }));
  return out;
}

/** A few lines to paste in Discord. */
export function summaryText({ n, dur, maps, us, players }: EveningSummary): string {
  const top = (k: TotalKey) =>
    [...players]
      .sort((a, b) => b[k] - a[k])
      .slice(0, 3)
      .filter(p => p[k] > 0)
      .map(p => `${p.n} ${k === 'dmg' ? fmtN(p.dmg) : p[k]}`)
      .join(', ');
  return [
    `**WvW evening** · ${n} fights · ${fmt(dur)} · ${maps.join(', ')}`,
    `Kills ${us.k} · Deaths ${us.lk} · Downs ${us.d} / downed ${us.ld}`,
    `Damage: ${top('dmg')}`,
    `Kills: ${top('kl')}`,
    `Strips: ${top('st')}`,
    `Cleanses: ${top('cl')}`,
    '— GW2 WvW Replay by Ranelle',
  ].join('\n');
}
