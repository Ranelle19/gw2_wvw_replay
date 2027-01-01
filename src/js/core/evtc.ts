// Reads arcdps logs. Runs in the page and in Node, so it must not touch the DOM.
import { PROF, ELITE, BOONS, CONDI, TRACK, MISS } from './game-data.ts';
import type {
  Agent,
  Aim,
  Cast,
  GroundEffect,
  GroundMarker,
  Hit,
  HitResult,
  Missile,
  MissilePoint,
  MissileSegment,
  ObjectiveStatus,
  ParsedFight,
  Point3,
  Removal,
  Sample,
} from '../types.ts';

/** An address in the game's memory, the log's name for an agent. */
type Address = bigint;

/** An agent as the log lists it. Times are the log's own. */
interface RawAgent {
  addr: Address;
  prof: number;
  elite: number;
  gad: boolean;
  /** Name, account, subgroup. */
  name: string[];
  tr: Sample[];
  ev: Agent['ev'];
  sp: Agent['sp_'];
  hp: Agent['hp'];
  br: Agent['br'];
  fc: Agent['fc'];
  ws: Agent['ws'];
  team: number;
  ls?: number;
}

/** A boon or condition applied (0), extended (1), one stack removed (2) or all of them (3). */
type BuffEvent = { t: number; ag: Address; id: number; tid: number } & (
  { k: 0 | 1; dur: number } | { k: 2 | 3; dur?: undefined }
);

interface RawMissile {
  t0: number;
  src: Address;
  sk: number;
  segs: MissileSegment[];
  t1: number | null;
  end: Point3 | null;
  hit: number;
  /** Where it was created. */
  cpos?: Point3;
}

/** The fields parse() fills in. */
type NewAgent = Pick<
  Agent,
  'id' | 'n' | 'p' | 't' | 'tr' | 'ev' | 'sp_' | 'ls' | 'fc' | 'ws' | 'gad' | 'hp' | 'br' | 'strips' | 'cleanses'
> &
  Partial<Agent>;

type Stack = [start: number, end: number];

export function parse(u8: Uint8Array): ParsedFight {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const td = new TextDecoder();
  if (td.decode(u8.subarray(0, 4)) !== 'EVTC') throw new Error('Not an arcdps log');
  if (u8[12] !== 1) throw new Error('Unsupported log revision ' + u8[12] + ' (needs a current arcdps)');
  let o = 16;
  const na = dv.getUint32(o, true);
  o += 4;
  const ag = new Map<Address, RawAgent>();
  for (let i = 0; i < na; i++, o += 96) {
    const addr = dv.getBigUint64(o, true);
    const prof = dv.getUint32(o + 8, true);
    const elite = dv.getUint32(o + 12, true);
    const parts = td.decode(u8.subarray(o + 28, o + 92)).split('\0');
    ag.set(addr, {
      addr,
      prof,
      elite,
      gad: elite === 0xffffffff && prof >>> 16 === 0xffff,
      name: parts,
      tr: [],
      ev: [],
      sp: [],
      hp: [],
      br: [],
      fc: [],
      ws: [],
      team: 0,
    });
  }
  const ns = dv.getUint32(o, true);
  o += 4;
  const skills: Record<string, string> = {};
  for (let i = 0; i < ns; i++, o += 68) {
    const id = dv.getInt32(o, true);
    skills[id] = td.decode(u8.subarray(o + 4, o + 68)).split('\0')[0];
  }
  const n = Math.floor((u8.length - o) / 64);
  let start: number | null = null;
  let t1 = 0;
  let pov: Address | null = null;
  let mapid = 0;
  let serverTs = 0;
  let wvw: ParsedFight['wvw'] = null;
  const sbaRaw: { t: number; src: Address; id: number }[] = [];
  const sbaLast = new Map<string, number>();
  const objStat: ObjectiveStatus[] = [];
  const gmk: GroundMarker[] = [];
  const bufE: BuffEvent[] = [];
  const remE: { t: number; vict: Address; by: Address; id: number; boon: boolean }[] = [];
  interface RawEffect {
    t: number;
    src: Address;
    x: number;
    y: number;
    h: number;
    dur: number;
    sc: number;
    id: number;
    t1: number | null;
  }
  const gfx: RawEffect[] = [];
  const openFx = new Map<number, RawEffect>();
  const mark: { t: number; src: Address; cmd: boolean; off: boolean }[] = [];
  const cdm: { t: number; src: Address; v: number }[] = [];
  const mis: RawMissile[] = [];
  const openM = new Map<number, RawMissile>();
  const inst = new Map<number, Address>();
  const rawHits: { t: number; src: Address; dst: Address; sk: number; v: number; r: HitResult }[] = [];
  const casts: { t: number; src: Address; sk: number; dur: number }[] = [];
  const aims: { t: number; src: Address; dst: Address; sk: number; k: 'm' | 'a' }[] = [];
  const dmg = new Map<Address, number>();
  const masterOf = new Map<Address, number>();
  for (let i = 0; i < n; i++) {
    const e = o + i * 64;
    const sc = u8[e + 56];
    const t = Number(dv.getBigUint64(e, true));
    const src = dv.getBigUint64(e + 8, true);
    // last time any event mentions an agent (as source, or as target of a combat/buff event): used to end summons that never log a death or despawn
    {
      const A = ag.get(src);
      if (A && sc !== 9 && sc !== 10 && sc !== 13 && sc !== 25) A.ls = t;
      if (!sc) {
        const B = ag.get(dv.getBigUint64(e + 16, true));
        if (B) B.ls = t;
      }
    }
    if (sc) {
      const a = ag.get(src);
      if (sc === 9) {
        start = t;
        serverTs = dv.getUint32(e + 24, true);
      } else if (sc === 10) t1 = t;
      else if (sc === 13) pov = src;
      else if (sc === 25) mapid = Number(src & 0xffffffffn);
      else if (sc >= 57 && sc <= 59 && !a) {
        // a projectile event from an agent the log does not list
      } else if (sc === 74) {
        wvw = { red: dv.getUint32(e + 20, true), blue: dv.getUint32(e + 24, true), green: dv.getUint32(e + 28, true) };
      } else if (sc === 75) {
        objStat.push({
          t,
          id: dv.getUint32(e + 36, true),
          team: dv.getUint32(e + 28, true),
          type: u8[e + 49],
          map: dv.getUint32(e + 24, true),
        });
      } else if (sc === 53) {
        const x = dv.getFloat32(e + 8, true);
        const y = dv.getFloat32(e + 12, true);
        const z = dv.getFloat32(e + 16, true);
        gmk.push({
          t,
          i: dv.getUint32(e + 36, true),
          x,
          y,
          h: -z,
          rm: !(isFinite(x) && isFinite(y) && isFinite(z)) || (x === 0 && y === 0 && z === 0),
        });
      } else if (sc === 18 || sc === 69) {
        const id = dv.getUint32(e + 36, true);
        const dur = dv.getInt32(e + 24, true);
        if (TRACK.has(id) && dur > 0) {
          bufE.push({ t, k: 0, ag: dv.getBigUint64(e + 16, true), id, dur, tid: dv.getUint32(e + 60, true) });
        } else if (!BOONS.has(id) && !CONDI.has(id)) {
          const key = src + '|' + id;
          const l = sbaLast.get(key);
          if (l === undefined || t - l > 1000) {
            sbaLast.set(key, t);
            sbaRaw.push({ t, src, id });
          }
        }
      } else if (sc === 70) {
        const id = dv.getUint32(e + 36, true);
        if (TRACK.has(id)) {
          bufE.push({
            t,
            k: 1,
            ag: dv.getBigUint64(e + 16, true),
            id,
            dur: dv.getUint32(e + 32, true),
            tid: dv.getUint32(e + 60, true),
          });
        }
      } else if (sc === 71 || sc === 72) {
        const id = dv.getUint32(e + 36, true);
        const v = dv.getInt32(e + 24, true);
        const br = u8[e + 52];
        const by = dv.getBigUint64(e + 16, true);
        if (TRACK.has(id)) {
          bufE.push({ t, k: sc === 71 ? 2 : 3, ag: src, id, tid: sc === 71 ? dv.getUint32(e + 60, true) : 0 });
        }
        if (br !== 3 && v > 100 && by && by !== src && (BOONS.has(id) || CONDI.has(id))) {
          remE.push({ t, vict: src, by, id, boon: BOONS.has(id) });
        }
      } else if (sc === 60) {
        const f: RawEffect = {
          t,
          src,
          x: dv.getInt16(e + 16, true) * 10,
          y: dv.getInt16(e + 18, true) * 10,
          h: -dv.getInt16(e + 20, true) * 10,
          dur: dv.getUint32(e + 48, true),
          sc: dv.getInt16(e + 58, true) / 1000 || 1,
          id: dv.getUint32(e + 36, true),
          t1: null,
        };
        gfx.push(f);
        openFx.set(dv.getUint32(e + 60, true), f);
      } else if (sc === 61) {
        const f = openFx.get(dv.getUint32(e + 60, true));
        if (f && f.t1 === null) f.t1 = t;
      } else if (!a) continue;
      else if (sc === 19) {
        const x = dv.getFloat32(e + 16, true);
        const y = dv.getFloat32(e + 20, true);
        const z = dv.getFloat32(e + 24, true);
        if (isFinite(z) && (x || y)) a.tr.push([t, x, y, -z]);
      } else if (sc === 22) {
        const nt = dv.getUint32(e + 16, true);
        const ot = dv.getUint32(e + 24, true);
        if (nt || ot) a.team = nt || ot;
      } else if (sc >= 57 && sc <= 59) {
        const tid = dv.getUint32(e + 60, true);
        const sk = dv.getUint32(e + 36, true);
        if (sc === 57) {
          const m: RawMissile = {
            t0: t,
            src,
            sk,
            segs: [],
            t1: null,
            end: null,
            hit: 0,
            cpos: [dv.getInt16(e + 24, true) * 10, dv.getInt16(e + 26, true) * 10, -dv.getInt16(e + 28, true) * 10],
          };
          mis.push(m);
          openM.set(tid, m);
        } else {
          let m = openM.get(tid);
          if (!m || m.t1 !== null) {
            m = { t0: t, src, sk, segs: [], t1: null, end: null, hit: 0 };
            mis.push(m);
            openM.set(tid, m);
          }
          if (sc === 58) {
            const dA = dv.getBigUint64(e + 16, true);
            if (dA) aims.push({ t, src, dst: dA, sk, k: 'm' });
          }
          if (sc === 58) {
            m.segs.push({
              t,
              tx: dv.getInt16(e + 24, true) * 10,
              ty: dv.getInt16(e + 26, true) * 10,
              th: -dv.getInt16(e + 28, true) * 10,
              cx: dv.getInt16(e + 30, true) * 10,
              cy: dv.getInt16(e + 32, true) * 10,
              ch: -dv.getInt16(e + 34, true) * 10,
              spd: dv.getInt16(e + 58, true),
            });
          } else {
            m.t1 = t;
            m.end = [dv.getInt16(e + 28, true) * 10, dv.getInt16(e + 30, true) * 10, -dv.getInt16(e + 32, true) * 10];
            m.hit = u8[e + 57];
          }
        }
      } else if (sc === 67) {
        const sk = dv.getUint32(e + 36, true);
        const dA = dv.getBigUint64(e + 16, true);
        casts.push({ t, src, sk, dur: 0 });
        if (dA) aims.push({ t, src, dst: dA, sk, k: 'a' });
      } else if (sc === 21) a.fc.push([t, [dv.getFloat32(e + 16, true), dv.getFloat32(e + 20, true)]]);
      else if (sc === 11) a.ws.push([t, dv.getUint32(e + 16, true)]);
      else if (sc === 8) a.hp.push([t, dv.getUint32(e + 16, true) / 100]);
      else if (sc === 38) a.br.push([t, dv.getUint32(e + 16, true) / 100]);
      else if (sc === 37) {
        mark.push({
          t,
          src,
          cmd: u8[e + 49] === 1 && dv.getInt32(e + 24, true) !== 0,
          off: dv.getInt32(e + 24, true) === 0,
        });
      } else if (sc === 4) a.ev.push([t, 'dead']);
      else if (sc === 5) a.ev.push([t, 'down']);
      else if (sc === 3) a.ev.push([t, 'up']);
      else if (sc === 6) a.sp.push([t, 1]);
      else if (sc === 7) a.sp.push([t, 0]);
      continue;
    }
    const act = u8[e + 51];
    const brem = u8[e + 52];
    const sk = dv.getUint32(e + 36, true);
    const si = dv.getUint16(e + 40, true);
    const sm = dv.getUint16(e + 44, true);
    if (si) inst.set(si, src);
    if (sm) masterOf.set(src, sm);
    if (act === 1 || act === 2) {
      casts.push({ t, src, sk, dur: dv.getInt32(e + 24, true) });
      continue;
    }
    if (act || brem) continue;
    const buff = u8[e + 49];
    const val = dv.getInt32(e + 24, true);
    if (buff === 0) {
      const res = u8[e + 50] as HitResult;
      rawHits.push({ t, src, dst: dv.getBigUint64(e + 16, true), sk, v: val, r: res });
      if (val > 0) dmg.set(src, (dmg.get(src) || 0) + val);
    } else {
      const bd = dv.getInt32(e + 28, true);
      if (bd > 0) {
        dmg.set(src, (dmg.get(src) || 0) + bd);
        cdm.push({ t, src, v: bd });
      }
    }
  }
  const t0 = start ?? 0;
  const ownerOf = (addr: Address) => {
    const m = masterOf.get(addr);
    return (m && inst.get(m)) || addr;
  };
  const dmg2 = new Map<Address, number>();
  for (const [a, v] of dmg) {
    const w = ownerOf(a);
    dmg2.set(w, (dmg2.get(w) || 0) + v);
  }
  const rec = new Map<Address, Agent>();
  const out: Agent[] = [];
  for (const a of ag.values()) {
    if (!a.tr.length) continue;
    const isp = a.elite !== 0xffffffff;
    const nm = a.name[0] || '';
    if (!isp && (!nm || /^gd\d/.test(nm))) continue;
    a.tr.sort((x, y) => x[0] - y[0]);
    const r: NewAgent = {
      id: out.length,
      n: nm,
      p: isp,
      t: a.team,
      tr: a.tr.map(s => [s[0] - t0, s[1], s[2], s[3]]),
      ev: a.ev.sort((x, y) => x[0] - y[0]).map(s => [s[0] - t0, s[1]]),
      sp_: a.sp.sort((x, y) => x[0] - y[0]).map(s => [s[0] - t0, s[1]]),
      ls: a.ls != null ? a.ls - t0 : null,
      fc: a.fc.map(([t, v]) => [t - t0, v]),
      ws: a.ws.map(([t, v]) => [t - t0, v]),
      gad: a.gad,
      hp: a.hp.map(([t, v]) => [t - t0, v]),
      br: a.br.map(([t, v]) => [t - t0, v]),
      strips: 0,
      cleanses: 0,
    };
    if (isp) {
      r.eid = a.elite;
      r.pr = PROF[a.prof] || '?';
      r.sp = ELITE[a.elite] || r.pr;
      r.ac = (a.name[1] || '').replace(/^:/, '');
      r.g = a.name[2] || '';
      r.sq = !!r.ac;
      r.dmg = dmg2.get(a.addr) || 0;
    }
    // the viewer adds the rest in prepCore()
    const agent = r as Agent;
    rec.set(a.addr, agent);
    out.push(agent);
  }
  const resolve = (addr: Address) => rec.get(addr) || rec.get(ownerOf(addr));
  for (const [addr, r] of rec) {
    if (r.p) continue;
    const o = rec.get(ownerOf(addr));
    if (o && o !== r && o.p) r.own = o;
  }
  const hits: Hit[] = [];
  for (const h of rawHits) {
    const s = resolve(h.src);
    const d = rec.get(h.dst);
    if (!s || !d || s === d) continue;
    if (h.v <= 0 && !MISS.has(h.r)) continue;
    hits.push({ t: h.t - t0, s, d, sk: h.sk, v: h.v, r: h.r, own: rec.get(ownerOf(h.src)) || s });
  }
  hits.sort((a, b) => a.t - b.t);
  const cs: Cast[] = [];
  for (const c of casts) {
    const s = rec.get(c.src);
    if (s) cs.push({ t: c.t - t0, s, sk: c.sk, dur: Math.max(300, c.dur) });
  }
  cs.sort((a, b) => a.t - b.t);
  const am: Aim[] = [];
  for (const x of aims) {
    const s = resolve(x.src);
    const d = rec.get(x.dst);
    if (!s || !d || s === d) continue;
    am.push({ t: x.t - t0, s, d, sk: x.sk, k: x.k, own: rec.get(ownerOf(x.src)) || s });
  }
  am.sort((a, b) => a.t - b.t);
  // projectiles move through their logged points: creation, every launch (incl. turning points), removal
  const ms: Missile[] = [];
  for (const m of mis) {
    const s = resolve(m.src);
    if (!s || !m.segs.length) continue;
    const mm = {
      t0: m.t0 - t0,
      s,
      own: rec.get(ownerOf(m.src)) || s,
      sk: m.sk,
      hit: m.hit,
      start: m.cpos && m.t0 < m.segs[0].t ? m.cpos : null,
      segs: m.segs.map(g => ({ ...g, t: g.t - t0 })),
    };
    ms.push(missilePath(mm, m.t1 !== null && m.end ? m.t1 - t0 : null, m.end));
  }
  ms.sort((a, b) => a.t0 - b.t0);
  const recorder = pov === null ? undefined : ag.get(pov);
  let sqT = recorder?.team;
  const pl = out.filter(r => r.p);
  const sqTeams: Record<string, number> = {};
  for (const r of pl) if (r.sq && r.t) sqTeams[r.t] = (sqTeams[r.t] || 0) + 1;
  if (!sqT) {
    sqT = +Object.keys(sqTeams).sort((a, b) => sqTeams[b] - sqTeams[a])[0] || 0;
  }
  if (new Set(pl.map(r => r.t)).size < 2) for (const r of pl) if (!r.sq) r.t = -1; // no team data: treat non-squad players as enemies
  // boon stacks per agent
  const stk = new Map<string, Map<number | string, Stack>>();
  const bf = new Map<Address, Record<string, Stack[]>>();
  for (const b of bufE) {
    const key = b.ag + '|' + b.id;
    let S = stk.get(key);
    if (!S) {
      S = new Map();
      stk.set(key, S);
    }
    let L = bf.get(b.ag);
    if (!L) {
      L = {};
      bf.set(b.ag, L);
    }
    const I = (L[b.id] ??= []);
    if (b.k === 0) {
      const ex = b.tid ? S.get(b.tid) : undefined;
      if (ex) ex[1] = b.t + b.dur;
      else {
        const st: Stack = [b.t, b.t + b.dur];
        I.push(st);
        if (b.tid) S.set(b.tid, st);
        else S.set('n' + I.length, st);
      }
    } else if (b.k === 1) {
      const ex = S.get(b.tid);
      if (ex) ex[1] = b.t + b.dur;
    } else if (b.k === 2) {
      let ex = b.tid ? S.get(b.tid) : undefined;
      if (!ex) {
        for (const [k2, v] of S) {
          ex = v;
          S.delete(k2);
          break;
        }
      } else S.delete(b.tid);
      if (ex) ex[1] = Math.min(ex[1], b.t);
    } else {
      for (const v of S.values()) v[1] = Math.min(v[1], b.t);
      S.clear();
    }
  }
  for (const [addr, L] of bf) {
    const r = rec.get(addr);
    if (!r) continue;
    r.bf = {};
    for (const id in L) r.bf[id] = L[id].map(([a, b]) => [a - t0, b - t0]);
  }
  const rem: Removal[] = [];
  for (const x of remE) {
    const v = rec.get(x.vict);
    const b = resolve(x.by);
    if (!v || !b || !b.p) continue;
    const own = rec.get(ownerOf(x.by)) || b;
    if (x.boon && v.t !== own.t) {
      own.strips++;
      rem.push({ t: x.t - t0, v, by: own, id: x.id, k: 'strip' });
    } else if (!x.boon && v.t === own.t && v !== own) {
      own.cleanses++;
      rem.push({ t: x.t - t0, v, by: own, id: x.id, k: 'cleanse' });
    }
  }
  const fx: GroundEffect[] = [];
  for (const f of gfx) {
    const s = resolve(f.src);
    if (!s) continue;
    const own = rec.get(ownerOf(f.src)) || s;
    if (!own.p) continue;
    if (f.dur < 500 || f.dur > 10000) continue;
    const end = Math.min(f.t + f.dur, f.t1 ?? Infinity);
    if (end - f.t < 300) continue;
    fx.push({ t: f.t - t0, t1: end - t0, x: f.x, y: f.y, h: f.h, r: Math.min(360, Math.max(90, 180 * f.sc)), own });
  }
  fx.sort((a, b) => a.t - b.t);
  const cmd: ParsedFight['cmd'] = [];
  for (const m of mark) {
    const r = rec.get(m.src);
    if (!r) continue;
    if (m.cmd) cmd.push([m.t - t0, r, 1]);
    else if (m.off) cmd.push([m.t - t0, r, 0]);
  }
  const cdmg: ParsedFight['cdmg'] = [];
  for (const c of cdm) {
    const s = resolve(c.src);
    if (s) cdmg.push({ t: c.t - t0, own: rec.get(ownerOf(c.src)) || s, v: c.v });
  }
  const gm = gmk.map(g => ({ ...g, t: g.t - t0 }));
  const sba: ParsedFight['sba'] = [];
  for (const b of sbaRaw) {
    const r = rec.get(b.src);
    if (!r || !r.p) continue;
    sba.push({ t: b.t - t0, own: r, id: b.id });
  }
  return {
    sba,
    wvw,
    objStat: objStat.filter(e => !e.map || e.map === mapid).map(e => ({ ...e, t: Math.max(0, e.t - t0) })),
    serverTs,
    rem,
    fx,
    cmd,
    cdmg,
    gm,
    missiles: ms,
    agents: out,
    hits,
    casts: cs,
    aims: am,
    skills,
    mapid,
    dur: (t1 || t0) - t0 || Math.max(...out.flatMap(a => a.tr.map(s => s[0]))),
    pov: recorder?.name[0] || '?',
    squadTeam: sqT,
  };
}
// end point for projectiles whose removal was not logged: stop at the aimed point, never past the skill's range
export function projEnd(m: Missile, range: number) {
  const g = m.segs[m.segs.length - 1];
  const dx = g.tx - g.cx;
  const dy = g.ty - g.cy;
  const dh = g.th - g.ch;
  const dist = Math.hypot(dx, dy);
  const go = dist > 60 ? Math.min(dist, range) : 0;
  const k = dist > 0 ? go / dist : 0;
  const spd = g.spd > 0 ? g.spd : 1000;
  const dur = go > 0 ? (go / spd) * 1000 : 600;
  while (m.kf.length && (m.kf[m.kf.length - 1][4] === 'x' || m.kf[m.kf.length - 1][4] === 'r')) m.kf.pop();
  m.retDone = false;
  m.t1 = g.t + dur;
  m.end = [g.cx + dx * k, g.cy + dy * k, g.ch + dh * k];
  m.kf.push([m.t1, ...m.end, 'x']);
}
// the points a projectile moves through; end is null when its removal was not logged
export function missilePath(
  start: Pick<Missile, 't0' | 's' | 'own' | 'sk' | 'hit' | 'start' | 'segs'>,
  t1: number | null,
  end: Point3 | null,
): Missile {
  const m = start as Missile;
  const kf: MissilePoint[] = (m.kf = []);
  if (m.start) kf.push([m.t0, ...m.start]);
  for (const g of m.segs) {
    if (
      !kf.length ||
      g.t > kf[kf.length - 1][0] ||
      Math.hypot(g.cx - kf[kf.length - 1][1], g.cy - kf[kf.length - 1][2]) > 5
    ) {
      kf.push([g.t, g.cx, g.cy, g.ch]);
    }
  }
  m.noRem = t1 === null || !end;
  if (t1 === null || !end) projEnd(m, 1200);
  else {
    m.t1 = t1;
    m.end = end;
    kf.push([t1, ...end]);
  }
  return m;
}
