// Replay files: the parsed fight as gzipped JSON, see FORMAT.md. Runs in the page and in Node.
import { missilePath, parse } from './evtc.ts';
import { unzip } from './unzip.ts';
import type { Agent, Missile, MissileSegment, ParsedFight, Point3 } from '../types.ts';

const FORMAT = 'gw2-wvw-replay';
// Raise V when an older viewer could not read the file.
const V = 2;
// Change PARSER when parse() gives a different result for the same log.
const PARSER = '2026-12-13';

// A list of records is stored as one array per field. Each field type writes such an array and reads it back; agents are
// stored as their index.
interface Column {
  enc: (values: never[], index: Map<Agent, number>) => unknown[];
  dec: (stored: never[], agents: Agent[]) => unknown[];
}
const num = (scale = 1): Column => ({
  enc: (c: number[]) => c.map(v => Math.round(v * scale)),
  dec: (c: number[]) => (scale === 1 ? c : c.map(v => v / scale)),
});
const delta = (scale = 1): Column => ({
  enc: (c: number[]) => {
    let p = 0;
    return c.map(v => {
      const q = Math.round(v * scale);
      const d = q - p;
      p = q;
      return d;
    });
  },
  dec: (c: number[]) => {
    let p = 0;
    return c.map(d => (p += d) / scale);
  },
});
const int = num();
const time = delta();
const pos = delta();
const raw: Column = { enc: c => c, dec: c => c };
const agent: Column = {
  enc: (c: Agent[], index) =>
    c.map(a => {
      const i = index.get(a);
      if (i === undefined) throw new Error('Replay refers to an unknown agent');
      return i;
    }),
  dec: (c: number[], agents) => c.map(i => agents[i]),
};

/** What a list holds: objects with these fields, or arrays in this order. */
interface Shape {
  keys: string[];
  fields: Record<string, Column>;
  tuple: boolean;
}
type Columns = unknown[][];
type Loose = Record<string, unknown>;

const record = (fields: Record<string, Column>): Shape => ({ keys: Object.keys(fields), fields, tuple: false });
const tuple = (...types: Column[]): Shape => ({
  keys: types.map((_, i) => String(i)),
  fields: Object.fromEntries(types.entries()),
  tuple: true,
});
function encList(list: readonly object[], S: Shape, index = new Map<Agent, number>()): Columns {
  for (const o of list) {
    for (const k of Object.keys(o)) if (!(k in S.fields)) throw new Error(`Replay format has no field "${k}"`);
  }
  return S.keys.map(k =>
    S.fields[k].enc(
      list.map(o => (o as Loose)[k] as never),
      index,
    ),
  );
}
/** The caller says what the list holds; the file is not checked. */
function decList<T>(cols: Columns, S: Shape, agents: Agent[] = []): T[] {
  const C: unknown[][] = S.keys.map((k, i) => S.fields[k].dec(cols[i] as never[], agents));
  return C[0].map((_, i) => {
    const o = (S.tuple ? [] : {}) as Loose;
    C.forEach((c, j) => (o[S.keys[j]] = c[i]));
    return o as T;
  });
}

const LISTS: Record<'hits' | 'casts' | 'aims' | 'rem' | 'fx' | 'cdmg' | 'sba' | 'cmd' | 'gm' | 'objStat', Shape> = {
  hits: record({ t: time, s: agent, d: agent, sk: int, v: int, r: int, own: agent }),
  casts: record({ t: time, s: agent, sk: int, dur: int }),
  aims: record({ t: time, s: agent, d: agent, sk: int, k: raw, own: agent }),
  rem: record({ t: time, v: agent, by: agent, id: int, k: raw }),
  fx: record({ t: time, t1: time, x: int, y: int, h: int, r: int, own: agent }),
  cdmg: record({ t: time, own: agent, v: int }),
  sba: record({ t: time, own: agent, id: int }),
  cmd: tuple(time, agent, int),
  gm: record({ t: time, i: int, x: int, y: int, h: int, rm: raw }),
  objStat: record({ t: time, id: int, team: int, type: int, map: int }),
};
const TRACKS: Record<'tr' | 'ev' | 'sp_' | 'ws' | 'hp' | 'br' | 'fc', Shape> = {
  tr: tuple(time, pos, pos, pos),
  ev: tuple(time, raw),
  sp_: tuple(time, int),
  ws: tuple(time, int),
  hp: tuple(time, delta(100)),
  br: tuple(time, delta(100)),
  fc: tuple(time, num(100), num(100)),
};
const BUFF = tuple(time, time);
const SEG = record({ t: time, tx: pos, ty: pos, th: pos, cx: pos, cy: pos, ch: pos, spd: int });
const MISSILE = record({ t0: time, s: agent, own: agent, sk: int, hit: int });
const AGENT_PLAIN = [
  'n',
  'p',
  't',
  'ls',
  'gad',
  'eid',
  'pr',
  'sp',
  'ac',
  'g',
  'sq',
  'dmg',
  'strips',
  'cleanses',
] as const;
const TOP_PLAIN = ['wvw', 'serverTs', 'skills', 'mapid', 'dur', 'pov', 'squadTeam'] as const;

/** A replay file of version 2. */
interface ReplayFile {
  format: string;
  v: number;
  parser?: string;
  file?: string | null;
  agents: (Loose & { own?: number; bf?: Record<string, Columns> })[];
  missiles: {
    list: Columns;
    start: (Point3 | null)[];
    /** Flight time and end point, null when the log has no removal. */
    end: ([number, number, number, number] | null)[];
    /** Number of segments. */
    count: number[];
    segs: Columns;
  };
  [key: string]: unknown;
}

const known = (o: object, keys: Set<string>, what: string) => {
  for (const k of Object.keys(o)) if (!keys.has(k)) throw new Error(`Replay format has no ${what} field "${k}"`);
};
const AGENT_KEYS = new Set<string>([...AGENT_PLAIN, ...Object.keys(TRACKS), 'id', 'own', 'bf']);
const TOP_KEYS = new Set<string>([...TOP_PLAIN, ...Object.keys(LISTS), 'agents', 'missiles']);
const MISSILE_KEYS = new Set([...MISSILE.keys, 'start', 'segs', 'kf', 'noRem', 't1', 'end', 'retDone']);

const keysOf = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];

// fight must come straight from parse(): the viewer changes the object once it opens it.
export function encodeReplay(fight: ParsedFight, file?: string): ReplayFile {
  known(fight, TOP_KEYS, 'replay');
  const index = new Map(fight.agents.map((a, i) => [a, i]));
  const agents = fight.agents.map(a => {
    known(a, AGENT_KEYS, 'agent');
    const r: ReplayFile['agents'][number] = {};
    for (const k of AGENT_PLAIN) if (a[k] !== undefined) r[k] = a[k];
    if (a.own) r.own = index.get(a.own);
    for (const k of keysOf(TRACKS)) {
      const L = k === 'fc' ? a.fc.map(([t, v]) => [t, v[0], v[1]]) : a[k];
      if (L.length) r[k] = encList(L, TRACKS[k]);
    }
    if (a.bf) {
      r.bf = {};
      for (const id in a.bf) r.bf[id] = encList(a.bf[id], BUFF);
    }
    return r;
  });
  // a removed marker is logged at infinity, which JSON cannot hold
  const gm = fight.gm.map(g => (g.rm ? { ...g, x: 0, y: 0, h: 0 } : g));
  const M = fight.missiles;
  for (const m of M) known(m, MISSILE_KEYS, 'projectile');
  const pick = (m: Missile) => Object.fromEntries(MISSILE.keys.map(k => [k, m[k as keyof Missile]]));
  return {
    format: FORMAT,
    v: V,
    parser: PARSER,
    file: file || fight.file || null,
    ...Object.fromEntries(TOP_PLAIN.map(k => [k, fight[k]])),
    agents,
    ...Object.fromEntries(keysOf(LISTS).map(k => [k, encList(k === 'gm' ? gm : fight[k], LISTS[k], index)])),
    missiles: {
      list: encList(M.map(pick), MISSILE, index),
      // rounded like the segment times
      start: M.map(m => m.start && roundPoint(m.start)),
      end: M.map(m => (m.noRem ? null : [Math.round(m.t1 - m.t0), ...roundPoint(m.end)])),
      count: M.map(m => m.segs.length),
      segs: encList(
        M.flatMap(m => m.segs),
        SEG,
      ),
    },
  };
}
const roundPoint = ([x, y, h]: Point3): Point3 => [Math.round(x), Math.round(y), Math.round(h)];

export function decodeReplay(data: unknown): ParsedFight {
  const F = data as ReplayFile | null;
  if (!F || F.format !== FORMAT) throw new Error('Not a parsed GW2 replay file');
  if (F.v > V) throw new Error('This replay file needs a newer viewer (file version ' + F.v + ')');
  const fight = F.v === 1 ? decodeV1(F) : decodeV2(F);
  if (F.file) fight.file = F.file;
  return fight;
}
// version 1 is the parsed object itself, with agent links as {"@":index} and non-finite numbers as {"#":"NaN"}
function decodeV1(F: ReplayFile) {
  const D = F.D as ParsedFight;
  const A = D.agents;
  const only = (x: object, k: string) => k in x && Object.keys(x).length === 1;
  const fix = (o: object) => {
    const v = o as Loose;
    for (const k in v) {
      const x = v[k];
      if (!x || typeof x !== 'object') continue;
      if (only(x, '@')) v[k] = A[(x as { '@': number })['@']];
      else if (only(x, '#')) v[k] = Number((x as { '#': string })['#']);
      else fix(x);
    }
  };
  for (const [k, v] of Object.entries(D)) if (k !== 'agents' && v && typeof v === 'object') fix(v);
  for (const a of A) fix(a);
  return D;
}
function decodeV2(F: ReplayFile) {
  const agents = F.agents.map((r, id) => {
    const a: Loose = { id };
    for (const k of AGENT_PLAIN) if (r[k] !== undefined) a[k] = r[k];
    for (const k of keysOf(TRACKS)) a[k] = r[k] ? decList(r[k] as Columns, TRACKS[k]) : [];
    a.fc = (a.fc as Point3[]).map(([t, x, y]) => [t, [x, y]]);
    if (r.bf) a.bf = Object.fromEntries(Object.entries(r.bf).map(([b, cols]) => [b, decList(cols, BUFF)]));
    return a as unknown as Agent;
  });
  F.agents.forEach((r, i) => {
    if (r.own !== undefined) agents[i].own = agents[r.own];
  });
  const { list, start, end, count, segs } = F.missiles;
  const allSegs = decList<MissileSegment>(segs, SEG);
  let at = 0;
  return {
    ...Object.fromEntries(TOP_PLAIN.map(k => [k, F[k]])),
    agents,
    ...Object.fromEntries(keysOf(LISTS).map(k => [k, decList(F[k] as Columns, LISTS[k], agents)])),
    missiles: decList<Missile>(list, MISSILE, agents).map((m, i) => {
      const e = end[i];
      m.start = start[i];
      m.segs = allSegs.slice(at, (at += count[i]));
      return missilePath(m, e && m.t0 + e[0], e && [e[1], e[2], e[3]]);
    }),
  } as unknown as ParsedFight;
}

// any supported file (.zevtc, .evtc, .zip, replay file) to a parsed fight
const isReplay = (u8: Uint8Array) => (u8[0] === 0x1f && u8[1] === 0x8b) || u8[0] === 0x7b;
export async function readReplay(buf: ArrayBuffer): Promise<ParsedFight> {
  const u8 = new Uint8Array(buf);
  if (!isReplay(u8)) return parse(await unzip(buf));
  // a server may already have unpacked it (Content-Encoding: gzip)
  if (u8[0] === 0x7b) return decodeReplay(JSON.parse(new TextDecoder().decode(u8)));
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot unzip; use a current Chrome, Edge or Firefox.');
  }
  return decodeReplay(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).json());
}
