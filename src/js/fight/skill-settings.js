// Per-skill visibility and effect style.
import { MISS } from '../core/game-data.js';
import { trackAt } from './merge.js';
import { isUs } from './sides.js';
import { AREA_LIB } from '../render/area-library.js';
import { apiArea } from '../render/areas.js';
import { opt, state } from '../state.js';

export let skillUse = new Map();

export let skillFx = {};

export let BIG = new Set();

export const fxDefaults = { looks: 'own', which: 'all', usHit: true, usProj: true, enHit: true, enProj: true };

try {
  Object.assign(fxDefaults, JSON.parse(localStorage.getItem('gw2replay-fxg') || '{}'));
} catch (e) {}

export const saveFXG = () => {
  try {
    localStorage.setItem('gw2replay-fxg', JSON.stringify(fxDefaults));
  } catch (e) {}
};

try {
  skillFx = JSON.parse(localStorage.getItem('gw2replay-skillfx') || '{}');
} catch (e) {
  skillFx = {};
}

export const saveFX = () => {
  try {
    localStorage.setItem('gw2replay-skillfx', JSON.stringify(skillFx));
  } catch (e) {}
};

export function skillStats() {
  skillUse = new Map();
  const st = id => {
    let s = skillUse.get(id);
    if (!s) {
      s = { id, n: 0, miss: 0, proj: 0, us: 0, en: 0, dist: 0, dn: 0, multi: 0, bursts: 0, dmg: 0 };
      skillUse.set(id, s);
    }
    return s;
  };
  const last = new Map();
  for (const h of state.fight.hits) {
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
  for (const L of last.values()) void L;
  for (const m of state.fight.missiles) {
    const s = st(m.sk);
    s.proj++;
    if (isUs(m.own)) s.us++;
    else s.en++;
  }
  for (const b of state.fight.sba || []) {
    if (!(AREA_LIB[state.fight.skills[b.id]] || (state.skills[b.id] && state.skills[b.id].facts && apiArea(b.id)))) {
      continue;
    }
    const s = st(b.id);
    s.buffs = (s.buffs || 0) + 1;
    if (isUs(b.own)) s.us++;
    else s.en++;
  }
  for (const s of skillUse.values()) {
    s.avgDist = s.dn ? s.dist / s.dn : null;
    s.aoe = s.bursts > 0 && s.multi / Math.max(1, s.bursts) > 0.35;
    s.autoHit = s.proj ? 'burst' : s.avgDist !== null && s.avgDist < 280 ? 'slash' : s.aoe ? 'circle' : 'line';
    s.autoProj = opt.icons ? 'icon' : 'dot';
  }
  BIG = new Set([
    ...[...skillUse.values()]
      .sort((x, y) => y.dmg - x.dmg)
      .slice(0, 25)
      .map(x => x.id),
    ...[...skillUse.values()].filter(x => x.aoe && x.dmg > 0).map(x => x.id),
  ]);
}

export const fxOf = id => skillFx[id] || {};

export function skillVisible(id) {
  if (state.soloSkill !== null) return id === state.soloSkill;
  const f = skillFx[id];
  return fxDefaults.which === 'ticked' ? !!(f && f.vis === true) : !(f && f.vis === false);
}

export function hitStyle(id) {
  if (fxDefaults.looks === 'plain') return 'line';
  const f = skillFx[id];
  const s = (f && f.hit) || 'auto';
  if (s !== 'auto') return s;
  const k = skillUse.get(id);
  return k ? k.autoHit : 'line';
}

export function projStyle(id) {
  if (fxDefaults.looks === 'plain') return 'dot';
  const f = skillFx[id];
  const s = (f && f.proj) || 'auto';
  if (s !== 'auto') return s;
  return opt.icons ? 'icon' : 'dot';
}

export const skillCol = (id, fallback) => {
  const f = skillFx[id];
  return fxDefaults.looks !== 'plain' && f && f.col ? f.col : fallback;
};
