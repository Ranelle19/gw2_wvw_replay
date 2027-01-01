// Per-skill visibility and effect style.
import { MISS } from '../core/game-data.ts';
import { trackAt } from './merge.ts';
import { isUs } from './sides.ts';
import { AREA_LIB } from '../render/area-library.ts';
import { apiArea } from '../render/areas.ts';
import { opt, state } from '../state.ts';
import { reactive } from '../util/reactive.ts';
import { readJSON, saveJSON } from '../util/settings.ts';

/** How often a skill was used in this fight, and the style that suits it. */
export interface SkillTotals {
  id: number;
  n: number;
  miss: number;
  proj: number;
  /** Buffs it gave its user. */
  buffs: number;
  /** Uses by our side and by the enemy. */
  us: number;
  en: number;
  dmg: number;
  dist: number;
  dn: number;
  avgDist: number | null;
  /** Times it hit several targets at once, of `bursts` uses. */
  multi: number;
  bursts: number;
  aoe: boolean;
  autoHit: string;
}

/** Read state.skills as well to follow a change. */
export let skillUse = new Map<number, SkillTotals>();

/** Skills worth showing when only big effects are on. */
export let BIG = new Set<number>();

/** What someone changed for one skill in the Effects tab. */
export interface SkillFx {
  vis?: boolean;
  hit?: string;
  proj?: string;
  col?: string;
  area?: { shape?: string; r?: number | null };
}

const shared = { looks: 'own', which: 'all', usHit: true, usProj: true, enHit: true, enProj: true };

/** Settings of the Effects tab. Assign a new `skills` object to change a skill. */
export const fx = reactive(
  {
    ...shared,
    ...readJSON<Partial<typeof shared>>('gw2replay-fxg', {}),
    skills: readJSON<Record<number, SkillFx>>('gw2replay-skillfx', {}),
  },
  ['looks', 'which', 'usHit', 'usProj', 'enHit', 'enProj', 'skills'],
);

export const saveFXG = () => {
  const { looks, which, usHit, usProj, enHit, enProj } = fx;
  saveJSON('gw2replay-fxg', { looks, which, usHit, usProj, enHit, enProj });
};

/** Changes settings of some skills and saves them. */
export function setSkillFx(ids: Iterable<number>, change: Partial<SkillFx>) {
  const skills = { ...fx.skills };
  for (const id of ids) skills[id] = { ...skills[id], ...change };
  fx.skills = skills;
  saveJSON('gw2replay-skillfx', skills);
}

export function skillStats() {
  const fight = state.fight!;
  skillUse = new Map();
  const st = (id: number) => {
    let s = skillUse.get(id);
    if (!s) {
      s = {
        id,
        n: 0,
        miss: 0,
        proj: 0,
        buffs: 0,
        us: 0,
        en: 0,
        dmg: 0,
        dist: 0,
        dn: 0,
        avgDist: null,
        multi: 0,
        bursts: 0,
        aoe: false,
        autoHit: 'line',
      };
      skillUse.set(id, s);
    }
    return s;
  };
  const last = new Map<string, { t: number; c: number }>();
  for (const h of fight.hits) {
    const s = st(h.sk);
    if (MISS.has(h.r)) s.miss++;
    else {
      s.n++;
      s.dmg += h.v;
    }
    if (isUs(h.own)) s.us++;
    else s.en++;
    const a = h.s.tr.length ? trackAt(h.s.tr, h.t) : null;
    const b = h.d.tr.length ? trackAt(h.d.tr, h.t) : null;
    if (a && b) {
      s.dist += Math.hypot(a[1] - b[1], a[2] - b[2]);
      s.dn++;
    }
    const k = h.own.id + '|' + h.sk;
    const L = last.get(k);
    if (L && h.t - L.t < 150) {
      L.c++;
      if (L.c === 3) s.multi++;
    } else {
      if (L) s.bursts++;
      last.set(k, { t: h.t, c: 1 });
    }
  }
  for (const m of fight.missiles) {
    const s = st(m.sk);
    s.proj++;
    if (isUs(m.own)) s.us++;
    else s.en++;
  }
  for (const b of fight.sba || []) {
    if (!(AREA_LIB[fight.skills[b.id]] || apiArea(b.id))) {
      continue;
    }
    const s = st(b.id);
    s.buffs++;
    if (isUs(b.own)) s.us++;
    else s.en++;
  }
  for (const s of skillUse.values()) {
    s.avgDist = s.dn ? s.dist / s.dn : null;
    s.aoe = s.bursts > 0 && s.multi / Math.max(1, s.bursts) > 0.35;
    s.autoHit = s.proj ? 'burst' : s.avgDist !== null && s.avgDist < 280 ? 'slash' : s.aoe ? 'circle' : 'line';
  }
  BIG = new Set([
    ...[...skillUse.values()]
      .sort((x, y) => y.dmg - x.dmg)
      .slice(0, 25)
      .map(x => x.id),
    ...[...skillUse.values()].filter(x => x.aoe && x.dmg > 0).map(x => x.id),
  ]);
}

export const fxOf = (id: number) => fx.skills[id] || {};

export function skillVisible(id: number) {
  if (state.soloSkill !== null) return id === state.soloSkill;
  const f = fx.skills[id];
  return fx.which === 'ticked' ? !!(f && f.vis === true) : !(f && f.vis === false);
}

export function hitStyle(id: number) {
  if (fx.looks === 'plain') return 'line';
  const f = fx.skills[id];
  const s = (f && f.hit) || 'auto';
  if (s !== 'auto') return s;
  const k = skillUse.get(id);
  return k ? k.autoHit : 'line';
}

export function projStyle(id: number) {
  if (fx.looks === 'plain') return 'dot';
  const f = fx.skills[id];
  const s = (f && f.proj) || 'auto';
  if (s !== 'auto') return s;
  return opt.icons ? 'icon' : 'dot';
}

export const skillCol = (id: number, fallback: string) => {
  const f = fx.skills[id];
  return fx.looks !== 'plain' && f && f.col ? f.col : fallback;
};
