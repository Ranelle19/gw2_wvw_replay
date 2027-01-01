// Replay files: the parsed fight as gzipped JSON, see FORMAT.md. Runs in the page and in Node.
import { missilePath, parse } from './evtc.js';
import { unzip } from './unzip.js';

const FORMAT = 'gw2-wvw-replay';
// Raise V when an older viewer could not read the file.
const V = 2;
// Change PARSER when parse() gives a different result for the same log.
const PARSER = '2026-12-13';

// A list of records is stored as one array per field.
const num = (scale = 1) => ({
  enc: c => c.map(v => Math.round(v * scale)),
  dec: c => (scale === 1 ? c : c.map(v => v / scale)),
});
const delta = (scale = 1) => ({
  enc: c => {
    let p = 0;
    return c.map(v => {
      const q = Math.round(v * scale);
      const d = q - p;
      p = q;
      return d;
    });
  },
  dec: c => {
    let p = 0;
    return c.map(d => (p += d) / scale);
  },
});
const int = num();
const time = delta();
const pos = delta();
const raw = { enc: c => c, dec: c => c };
const agent = {
  enc: (c, ix) =>
    c.map(a => {
      if (!ix.has(a)) throw new Error('Replay refers to an unknown agent');
      return ix.get(a);
    }),
  dec: (c, agents) => c.map(i => agents[i]),
};

const record = fields => ({ keys: Object.keys(fields), fields, make: () => ({}) });
const tuple = (...types) => ({ keys: types.map((_, i) => i), fields: types, make: () => [] });
function encList(list, S, ix) {
  for (const o of list) {
    for (const k of Object.keys(o)) if (!(k in S.fields)) throw new Error(`Replay format has no field "${k}"`);
  }
  return S.keys.map(k =>
    S.fields[k].enc(
      list.map(o => o[k]),
      ix,
    ),
  );
}
function decList(cols, S, agents) {
  const C = S.keys.map((k, i) => S.fields[k].dec(cols[i], agents));
  const out = new Array(C[0].length);
  for (let i = 0; i < out.length; i++) {
    const o = S.make();
    for (let j = 0; j < C.length; j++) o[S.keys[j]] = C[j][i];
    out[i] = o;
  }
  return out;
}

const LISTS = {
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
const TRACKS = {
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
const AGENT_PLAIN = ['n', 'p', 't', 'ls', 'gad', 'eid', 'pr', 'sp', 'ac', 'g', 'sq', 'dmg', 'strips', 'cleanses'];
const TOP_PLAIN = ['wvw', 'serverTs', 'skills', 'mapid', 'dur', 'pov', 'squadTeam'];

const known = (o, keys, what) => {
  for (const k of Object.keys(o)) if (!keys.has(k)) throw new Error(`Replay format has no ${what} field "${k}"`);
};
const AGENT_KEYS = new Set([...AGENT_PLAIN, ...Object.keys(TRACKS), 'id', 'own', 'bf']);
const TOP_KEYS = new Set([...TOP_PLAIN, ...Object.keys(LISTS), 'agents', 'missiles']);
const MISSILE_KEYS = new Set([...MISSILE.keys, 'start', 'segs', 'kf', 'noRem', 't1', 'end', 'retDone']);

// D must come straight from parse(): the viewer changes the object once it opens it.
export function encodeReplay(D, file) {
  known(D, TOP_KEYS, 'replay');
  const ix = new Map(D.agents.map((a, i) => [a, i]));
  const out = { format: FORMAT, v: V, parser: PARSER, file: file || D.file || null };
  for (const k of TOP_PLAIN) out[k] = D[k];
  out.agents = D.agents.map(a => {
    known(a, AGENT_KEYS, 'agent');
    const r = {};
    for (const k of AGENT_PLAIN) if (a[k] !== undefined) r[k] = a[k];
    if (a.own) r.own = ix.get(a.own);
    for (const k in TRACKS) {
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
  const gm = D.gm.map(g => (g.rm ? { ...g, x: 0, y: 0, h: 0 } : g));
  for (const k in LISTS) out[k] = encList(k === 'gm' ? gm : D[k], LISTS[k], ix);
  const M = D.missiles;
  for (const m of M) known(m, MISSILE_KEYS, 'projectile');
  const pick = m => Object.fromEntries(MISSILE.keys.map(k => [k, m[k]]));
  out.missiles = {
    list: encList(M.map(pick), MISSILE, ix),
    // rounded like the segment times
    start: M.map(m => m.start && m.start.map(Math.round)),
    end: M.map(m => (m.noRem ? null : [Math.round(m.t1 - m.t0), ...m.end.map(Math.round)])),
    count: M.map(m => m.segs.length),
    segs: encList(
      M.flatMap(m => m.segs),
      SEG,
    ),
  };
  return out;
}
export function decodeReplay(F) {
  if (!F || F.format !== FORMAT) throw new Error('Not a parsed GW2 replay file');
  if (F.v > V) throw new Error('This replay file needs a newer viewer (file version ' + F.v + ')');
  const D = F.v === 1 ? decodeV1(F) : decodeV2(F);
  if (F.file) D.file = F.file;
  return D;
}
// version 1 is the parsed object itself, with agent links as {"@":index} and non-finite numbers as {"#":"NaN"}
function decodeV1(F) {
  const D = F.D;
  const A = D.agents;
  const only = (x, k) => k in x && Object.keys(x).length === 1;
  const fix = v => {
    for (const k in v) {
      const x = v[k];
      if (!x || typeof x !== 'object') continue;
      if (only(x, '@')) v[k] = A[x['@']];
      else if (only(x, '#')) v[k] = Number(x['#']);
      else fix(x);
    }
  };
  for (const k in D) if (k !== 'agents') fix(D[k]);
  for (const a of A) fix(a);
  return D;
}
function decodeV2(F) {
  const D = {};
  for (const k of TOP_PLAIN) D[k] = F[k];
  D.agents = F.agents.map((r, id) => {
    const a = { id };
    for (const k of AGENT_PLAIN) if (r[k] !== undefined) a[k] = r[k];
    for (const k in TRACKS) a[k] = r[k] ? decList(r[k], TRACKS[k]) : [];
    a.fc = a.fc.map(([t, x, y]) => [t, [x, y]]);
    if (r.bf) {
      a.bf = {};
      for (const b in r.bf) a.bf[b] = decList(r.bf[b], BUFF);
    }
    return a;
  });
  F.agents.forEach((r, i) => {
    if (r.own !== undefined) D.agents[i].own = D.agents[r.own];
  });
  for (const k in LISTS) D[k] = decList(F[k], LISTS[k], D.agents);
  const segs = decList(F.missiles.segs, SEG);
  let at = 0;
  D.missiles = decList(F.missiles.list, MISSILE, D.agents).map((m, i) => {
    const e = F.missiles.end[i];
    m.start = F.missiles.start[i];
    m.segs = segs.slice(at, (at += F.missiles.count[i]));
    return missilePath(m, e && m.t0 + e[0], e && e.slice(1));
  });
  return D;
}

// any supported file (.zevtc, .evtc, .zip, replay file) to a parsed fight
const isReplay = u8 => (u8[0] === 0x1f && u8[1] === 0x8b) || u8[0] === 0x7b;
export async function readReplay(buf) {
  const u8 = new Uint8Array(buf);
  if (!isReplay(u8)) return parse(await unzip(buf));
  // a server may already have unpacked it (Content-Encoding: gzip)
  if (u8[0] === 0x7b) return decodeReplay(JSON.parse(new TextDecoder().decode(u8)));
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot unzip; use a current Chrome, Edge or Firefox.');
  }
  return decodeReplay(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).json());
}
