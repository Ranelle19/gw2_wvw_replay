// Skill names, icons and weapon data from the GW2 API.
import { ELITE } from '../core/game-data.ts';
import { skillStats } from './skill-settings.ts';
import { buildUses } from './skill-uses.ts';
import { rec } from '../playback/recorder.ts';
import { buildAreas } from '../render/areas.ts';
import { ctx } from '../render/canvas.ts';
import { draw } from '../render/draw.ts';
import { TWO_H, buildWeapons } from '../render/figures.ts';
import { addReturns, refineMissiles } from '../render/projectile-path.ts';
import { state } from '../state.ts';
import type { Agent, Img, Skill, SkillFact, WeaponSet } from '../types.ts';

/** Skills and traits from the GW2 API, the parts used here. */
interface ApiSkill {
  id: number;
  name: string;
  icon?: string;
  description?: string;
  facts?: SkillFact[];
  weapon_type?: string;
  slot?: string;
  transform_skills?: number[];
  bundle_skills?: number[];
}

interface ApiSpecialization {
  id: number;
  profession_icon?: string;
  profession_icon_big?: string;
}

interface ApiProfession {
  id: string;
  icon?: string;
  icon_big?: string;
  skills?: { id: number }[];
  weapons?: Record<string, { skills?: { id: number; slot: string; offhand?: string }[] }>;
}

async function api<T>(endpoint: string, ids: (number | string)[]): Promise<T[]> {
  const r = await fetch(`https://api.guildwars2.com/v2/${endpoint}?lang=en&ids=${ids.join(',')}`);
  const list: unknown = await r.json();
  return Array.isArray(list) ? list : [];
}

/** The API takes up to 200 ids at a time. Stops at the first request that fails. */
async function apiChunks<T>(endpoint: string, ids: number[], use: (list: T[]) => void) {
  for (let i = 0; i < ids.length; i += 180) use(await api<T>(endpoint, ids.slice(i, i + 180)));
}

function toSkill(s: ApiSkill, img: Img): Skill {
  const facts = s.facts || [];
  const recharge = Number(facts.find(f => f.type === 'Recharge')?.value);
  return {
    facts,
    name: s.name,
    icon: s.icon!,
    img,
    cd: recharge > 0 ? recharge : null,
    wt: s.weapon_type || null,
    slot: s.slot || null,
    desc: s.description || '',
    range: null,
  };
}

export async function loadSkills() {
  const fight = state.fight!;
  const { loadId } = state;
  state.iconStatus = null;
  const ids = [
    ...new Set([
      ...fight.hits.map(h => h.sk),
      ...fight.casts.map(c => c.sk),
      ...fight.missiles.map(m => m.sk),
      ...fight.sba.map(b => b.id),
    ]),
  ].filter(i => i > 0);
  const add = (s: ApiSkill, isTrait: boolean) => {
    if (!s.icon) return;
    // trait and skill ids overlap
    if (isTrait && (fight.skills[s.id] || '').toLowerCase() !== s.name.toLowerCase()) return;
    const img = corsImg(s.icon, () => {
      iconCount++;
      if (!state.playing && iconCount % 25 === 0) draw();
    });
    const range = Number(s.facts?.find(f => f.type === 'Range' || /range/i.test(f.text || ''))?.value);
    state.skills[s.id] = { ...toSkill(s, img), range: range > 0 ? range : null };
  };
  let ok = false;
  for (const ep of ['skills', 'traits']) {
    const want = ep === 'skills' ? ids : ids.filter(i => !state.skills[i]);
    try {
      await apiChunks<ApiSkill>(ep, want, list => {
        if (loadId !== state.loadId) return;
        ok = true;
        for (const s of list) add(s, ep === 'traits');
      });
    } catch {}
  }
  // another log was opened in the meantime and loads its own
  if (loadId !== state.loadId) return;
  const note = ok
    ? `Icons: ${ids.filter(id => state.skills[id]).length} of ${ids.length} skills loaded from the GW2 API.`
    : 'Icons and the map image could not load: the GW2 API is not reachable. If you opened this inside the Claude app preview, save the file and open it in Chrome, Edge or Firefox instead (the preview blocks internet access). Otherwise check your connection.';
  state.iconStatus = { ok, note };
  refineMissiles();
  addReturns();
  buildWeapons();
  buildUses();
  buildAreas();
  skillStats();
  state.skills = { ...state.skills };
  draw();
}

let iconCount = 0;

// load images in CORS mode so the canvas stays recordable; fall back to plain loading if the server refuses
export function corsImg(url: string, onload?: () => void): Img {
  const im: Img = new Image();
  im.crossOrigin = 'anonymous';
  if (onload) im.onload = onload;
  im.onerror = () => {
    const p = new Image();
    im.onerror = null;
    p.onload = () => {
      im.plain = p;
      im.tainting = true;
      onload?.();
    };
    p.src = url;
  };
  im.src = url;
  return im;
}

/** The copy of an image that has loaded, null while neither has. */
export const imgOf = (im: Img | null | undefined) =>
  im ? (im.complete && im.naturalWidth ? im : im.plain?.naturalWidth ? im.plain : null) : null;

export const icon = (id: number) => {
  const s = state.skills[id];
  const im = s && imgOf(s.img);
  if (im && s.img!.tainting) {
    if (rec) return null;
    state.canvasTainted = true;
  }
  return im;
};

export function drawIcon(im: HTMLImageElement, x: number, y: number, sz: number, ring: string, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#12171a';
  ctx.fillRect(x - sz / 2 - 2, y - sz / 2 - 2, sz + 4, sz + 4);
  ctx.drawImage(im, x - sz / 2, y - sz / 2, sz, sz);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - sz / 2 - 1, y - sz / 2 - 1, sz + 2, sz + 2);
  ctx.restore();
}

// shown in place of an icon for tome chapters
export const chapterLabel = (name: string) => {
  const m = /^(Chapter (\d)|Epilogue)/.exec(name || '');
  return m ? (m[2] ? 'C' + m[2] : 'EP') : '?';
};

export const skName = (id: number) =>
  (state.skills[id] && state.skills[id].name) || state.fight!.skills[id] || 'Skill ' + id;

/** Profession name -> its API data. */
export const PROFDATA: Record<string, ApiProfession> = {};

/** Profession name -> lower-case skill name -> skill id. */
export const PROFNAMES: Record<string, Map<string, number>> = {};

const APIRAW: Record<number, ApiSkill | undefined> = {};

/** Skill id -> the skill or tome that brings it up, a key of GROUPS. */
export const GROUPOF: Record<number, number | string | undefined> = {};

/** Skills that replace the weapon bar: transforms, kits and tomes. */
export const GROUPS: Record<number | string, { name: string; ids: number[]; tome?: number } | undefined> = {};

function storeSkill(s: ApiSkill) {
  APIRAW[s.id] = s;
  if (!s.icon || state.skills[s.id]?.icon) return;
  state.skills[s.id] = { ...toSkill(s, corsImg(s.icon)), fromApi: true };
}

async function loadProfSkills() {
  const ids = new Set<number>();
  for (const p of Object.values(PROFDATA)) {
    for (const w of Object.values(p.weapons || {})) for (const k of w.skills || []) ids.add(k.id);
    for (const k of p.skills || []) ids.add(k.id);
  }
  const store = (list: ApiSkill[]) => list.forEach(storeSkill);
  try {
    await apiChunks(
      'skills',
      [...ids].filter(id => !state.skills[id]),
      store,
    );
  } catch {}
  // second pass: the skills a profession skill turns into (Celestial Avatar, kits, bundles)
  const more = new Set<number>();
  for (const p of Object.values(PROFDATA)) {
    for (const k of p.skills || []) {
      const s = APIRAW[k.id];
      if (!s) continue;
      const ids = [...(s.transform_skills || []), ...(s.bundle_skills || [])];
      for (const id of ids) {
        if (!state.skills[id]) more.add(id);
        GROUPOF[id] = k.id;
      }
      if (ids.length) GROUPS[k.id] = { name: s.name, ids };
    }
  }
  try {
    await apiChunks('skills', [...more], store);
  } catch {}
  for (const [prof, p] of Object.entries(PROFDATA)) {
    const m = new Map();
    const put = (id: number) => {
      const s = state.skills[id];
      if (s && s.name && s.slot && !m.has(s.name.toLowerCase())) m.set(s.name.toLowerCase(), id);
    };
    for (const k of p.skills || []) {
      put(k.id);
      for (const id of (GROUPS[k.id] || {}).ids || []) put(id);
    }
    for (const w of Object.values(p.weapons || {})) for (const k of w.skills || []) put(k.id);
    PROFNAMES[prof] = m;
  }
  buildUses();
  state.skills = { ...state.skills };
  if (!state.playing) draw();
}

// the profession's real skill for a weapon slot, from the GW2 API, given the weapons the player holds
export function apiWeaponSkill(a: Agent, w: WeaponSet | null, i: number, used: Set<number>) {
  const P = PROFDATA[a.pr];
  if (!P || !P.weapons || !w) return null;
  const two = TWO_H.has(w.main!);
  const weapon = i <= 3 || two ? w.main : w.off;
  if (!weapon) return null;
  const W = P.weapons[weapon];
  if (!W) return null;
  let c = (W.skills || []).filter(k => k.slot === 'Weapon_' + i);
  if (!c.length) return null;
  if (c.some(k => k.offhand)) {
    const m = c.filter(k => k.offhand === (w.off || 'Nothing'));
    if (m.length) c = m;
  }
  const u = c.find(k => used.has(k.id));
  return (u || c[0]).id;
}

export async function loadClassIcons() {
  const redraw = () => {
    if (!state.playing) draw();
  };
  const icons: typeof state.classIcons = {};
  try {
    const eids = [...new Set(state.players.map(a => a.eid).filter(e => e && ELITE[e]))];
    if (eids.length) {
      for (const s of await api<ApiSpecialization>('specializations', eids)) {
        const url = s.profession_icon_big || s.profession_icon;
        if (url) icons['e' + s.id] = corsImg(url, redraw);
      }
    }
    const names = [...new Set(state.players.map(a => a.pr))].filter(p => p !== '?');
    if (names.length) {
      for (const p of await api<ApiProfession>('professions', names)) {
        PROFDATA[p.id] = p;
        const url = p.icon_big || p.icon;
        if (url) icons['p' + p.id] = corsImg(url, redraw);
      }
      loadProfSkills();
    }
  } catch {}
  state.classIcons = { ...state.classIcons, ...icons };
}

/** The icon of an agent's elite specialisation or class, for the canvas. Null while it loads. */
export function classIcon(a: Agent) {
  for (const k of ['e' + a.eid, 'p' + a.pr]) {
    const raw = state.classIcons[k];
    const im = imgOf(raw);
    if (!raw || !im) continue;
    if (raw.tainting) {
      if (rec) return null;
      state.canvasTainted = true;
    }
    return im;
  }
  return null;
}
