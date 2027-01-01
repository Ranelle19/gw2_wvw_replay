// Works out which skills a player used and which bar was active.
import { GROUPOF, GROUPS, PROFDATA, PROFNAMES, apiWeaponSkill } from './skills.ts';
import { weaponAt } from '../render/figures.ts';
import { valAt } from '../render/tokens.ts';
import { state } from '../state.ts';
import type { Agent, SkillUse } from '../types.ts';

export function buildUses() {
  const { fight } = state;
  if (!fight) return;
  if (!fight.minionsOf) {
    const mo = new Map<Agent, Set<Agent>>();
    const add = (own: Agent, x: Agent | null) => {
      if (!x || x.p || x === own) return;
      let S = mo.get(own);
      if (!S) {
        S = new Set();
        mo.set(own, S);
      }
      S.add(x);
    };
    for (const h of fight.hits) if (h.s !== h.own) add(h.own, h.s);
    for (const m of fight.missiles) if (m.s !== m.own) add(m.own, m.s);
    fight.minionsOf = mo;
  }
  for (const a of state.players) {
    const by = new Map<number, SkillUse[]>();
    const names0 = PROFNAMES[a.pr];
    const res = (sk: number) => {
      const s = state.skills[sk];
      if (s && s.slot && !s.fake) return sk;
      const nm = fight.skills[sk];
      if (!nm) return sk;
      const ti = tomeInfo(nm);
      if (ti && a.pr === 'Guardian') {
        const g = 'tome:' + ti[0];
        let group = GROUPS[g];
        if (!group || group.ids.some(x => !state.skills[x])) {
          const ids = TOMES[ti[0]][1].map((n, i) => {
            const fid = -(ti[1] * 10 + i + 1);
            return fakeSkill(fid, (i < 4 ? `Chapter ${i + 1}: ` : 'Epilogue: ') + n, 'Weapon_' + (i + 1), g);
          });
          GROUPS[g] = group = { name: ti[0], tome: ti[1], ids };
        }
        group.ids = group.ids.filter(x => !(x < 0 && state.skills[x]?.slot === 'Weapon_' + ti[2]));
        const id = fakeSkill(sk, nm, 'Weapon_' + ti[2], g);
        if (!group.ids.includes(id)) group.ids.push(id);
        return id;
      }
      const id = names0 && names0.get(String(nm).toLowerCase());
      return id || sk;
    };
    const add = (t: number, sk0: number) => {
      const sk = res(sk0);
      const s = state.skills[sk];
      if (!s || !s.slot) return;
      const g = GROUPOF[sk];
      if (g != null) {
        const G = GROUPS[g];
        // the skill that opens the tome or kit; a group without a tome is named after that skill's id
        const par = G?.tome ? PROFDATA.Guardian?.skills?.find(k => state.skills[k.id]?.name === G.name)?.id : Number(g);
        if (par && state.skills[par]?.slot) {
          let P2 = by.get(par);
          if (!P2) {
            P2 = [];
            by.set(par, P2);
          }
          if (!P2.length || t - P2[P2.length - 1].t > 8000) P2.push({ t, set: valAt(a.ws, t, -1), grp: true });
        }
      }
      let L = by.get(sk);
      if (!L) {
        L = [];
        by.set(sk, L);
      }
      if (L.length && t - L[L.length - 1].t < 1200) return;
      L.push({ t, set: valAt(a.ws, t, -1) });
    };
    const ev: [time: number, skill: number][] = [];
    for (const h of fight.hits) if (h.own === a && h.s === a) ev.push([h.t, h.sk]);
    for (const m of fight.missiles) if (m.own === a && m.s === a) ev.push([m.t0, m.sk]);
    for (const c of fight.casts) if (c.s === a) ev.push([c.t, c.sk]);
    // skills that never hit anyone: the buff they give (same name as the skill) and the things they summon
    const names = PROFNAMES[a.pr];
    const byName = (n?: string) => (names && n ? names.get(String(n).toLowerCase()) : null);
    for (const b of fight.sba || []) {
      if (b.own !== a) continue;
      const s = state.skills[b.id];
      const id = s && s.slot && !/^Weapon/.test(s.slot) ? b.id : byName((s && s.name) || fight.skills[b.id]);
      if (id) ev.push([b.t, id]);
    }
    for (const x of (fight.minionsOf && fight.minionsOf.get(a)) || []) {
      const id = byName(x.n);
      if (id && x.tr.length) ev.push([x.tr[0][0], id]);
    }
    ev.sort((x, y) => x[0] - y[0]);
    for (const [t, sk] of ev) add(t, sk);
    a.uses = by;
  }
}

const TOMES: Record<string, [page: number, chapters: string[]]> = {
  'Tome of Justice': [
    1,
    ['Searing Spell', 'Igniting Burst', 'Heated Rebuke', 'Scorched Aftermath', 'Ashes of the Just'],
  ],
  'Tome of Resolve': [2, ['Desert Bloom', 'Radiant Recovery', 'Azure Sun', 'Shining River', 'Eternal Oasis']],
  'Tome of Courage': [
    3,
    ['Unflinching Charge', 'Daring Challenge', 'Valiant Bulwark', 'Stalwart Stand', 'Unbroken Lines'],
  ],
};

const TOMEOF: Record<string, [tome: string, page: number, chapter: number] | undefined> = {};

for (const [t, [f, L]] of Object.entries(TOMES)) L.forEach((n, i) => (TOMEOF[n.toLowerCase()] = [t, f, i + 1]));

function tomeInfo(name: string) {
  const n = String(name || '')
    .replace(/^(chapter \d+|epilogue):\s*/i, '')
    .toLowerCase();
  return TOMEOF[n] || null;
}

function fakeSkill(id: number, name: string, slot: string, group: string) {
  if (!state.skills[id] || !state.skills[id].slot) {
    state.skills[id] = {
      facts: [],
      name,
      icon: null,
      img: null,
      cd: null,
      wt: null,
      slot,
      desc: '',
      range: null,
      fake: true,
    };
  }
  if (group) GROUPOF[id] = group;
  return id;
}

export const SETNAME: Record<number, string | undefined> = {
  4: 'set 1',
  5: 'set 2',
  0: 'underwater 1',
  1: 'underwater 2',
  2: 'kit',
  3: 'kit',
};

export function lastUse(a: Agent, sk: number, t: number) {
  const L = a.uses && a.uses.get(sk);
  if (!L) return null;
  let u: SkillUse | null = null;
  for (const x of L) {
    if (x.t > t) break;
    u = x;
  }
  return u;
}

export function barSlots(a: Agent, t: number) {
  const set = valAt(a.ws, t, -1);
  const cands: Record<string, { sk: number; u: SkillUse; first: number }[] | undefined> = {};
  if (!a.uses) return null;
  for (const [sk, L] of a.uses) {
    const s = state.skills[sk];
    if (!s?.slot) continue;
    const u = lastUse(a, sk, t) || L[0];
    const k = s.slot;
    if (GROUPOF[sk] != null && /^Weapon_/.test(k)) continue;
    if (/^Weapon_/.test(k) && u.set !== set && !L.some(x => x.set === set) && set !== -1) continue;
    (cands[k] ??= []).push({ sk, u, first: L[0].t });
  }
  const pick = (k: string) => {
    const L = cands[k] || [];
    L.sort((x, y) => (y.u.t <= t ? y.u.t : -1) - (x.u.t <= t ? x.u.t : -1) || x.first - y.first);
    return L[0] ? L[0].sk : null;
  };
  const utils = (cands.Utility || [])
    .sort((x, y) => x.first - y.first)
    .slice(0, 3)
    .map(x => x.sk);
  const w = weaponAt(a, t);
  const used = new Set(a.uses.keys());
  // inside a transform or tome (Celestial Avatar, tomes, kits): the last skill from a group, used in the last 12 s
  let grp: string | number | null = null;
  let gt = -1;
  for (const sk of a.uses.keys()) {
    const g = GROUPOF[sk];
    if (g == null) continue;
    const u = lastUse(a, sk, t);
    if (u && t - u.t < 12000 && u.t > gt) {
      gt = u.t;
      grp = g;
    }
  }
  const G = grp != null ? GROUPS[grp] : undefined;
  if (G) {
    const wep = [1, 2, 3, 4, 5].map(i => {
      const ids = G.ids.filter(id => state.skills[id]?.slot === 'Weapon_' + i);
      const seen = ids
        .filter(id => used.has(id))
        .sort((x, y) => (lastUse(a, y, t) || { t: -1 }).t - (lastUse(a, x, t) || { t: -1 }).t);
      return seen[0] || ids[0] || null;
    });
    return {
      set,
      group: G.name,
      prof: [1, 2, 3, 4, 5].map(i => pick('Profession_' + i)),
      wep,
      heal: pick('Heal'),
      util: [utils[0] || null, utils[1] || null, utils[2] || null],
      elite: pick('Elite'),
    };
  }
  return {
    set,
    prof: [1, 2, 3, 4, 5].map(i => pick('Profession_' + i)),
    wep: [1, 2, 3, 4, 5].map(i => pick('Weapon_' + i) || apiWeaponSkill(a, w, i, used)),
    heal: pick('Heal'),
    util: [utils[0] || null, utils[1] || null, utils[2] || null],
    elite: pick('Elite'),
  };
}
