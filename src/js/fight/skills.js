// Skill names, icons and weapon data from the GW2 API.
import { ELITE } from '../core/game-data.js';
import { skillStats } from './skill-settings.js';
import { buildUses } from './skill-uses.js';
import { rec } from '../playback/recorder.js';
import { buildAreas } from '../render/areas.js';
import { ctx } from '../render/canvas.js';
import { draw } from '../render/draw.js';
import { TWO_H, buildWeapons } from '../render/figures.js';
import { addReturns, refineMissiles } from '../render/projectile-path.js';
import { drawn, state } from '../state.js';
import { renderEffects } from '../ui/effects-tab.js';
import { $, esc } from '../util/dom.js';

export async function loadSkills() {
  state.iconStatus = null;
  const ids = [
    ...new Set([
      ...state.fight.hits.map(h => h.sk),
      ...state.fight.casts.map(c => c.sk),
      ...state.fight.missiles.map(m => m.sk),
      ...(state.fight.sba || []).map(b => b.id),
    ]),
  ].filter(i => i > 0);
  const add = (s, check) => {
    if (!s || !s.icon) return;
    if (check && String(state.fight.skills[s.id] || '').toLowerCase() !== String(s.name || '').toLowerCase()) return;
    const im = corsImg(s.icon, () => {
      iconCount++;
      if (!state.playing && iconCount % 25 === 0) draw();
    });
    const rf = (s.facts || []).find(f => f.type === 'Range' || /range/i.test(f.text || ''));
    const rc = (s.facts || []).find(f => f.type === 'Recharge');
    state.skills[s.id] = {
      facts: s.facts || [],
      name: s.name,
      icon: s.icon,
      img: im,
      cd: rc && +rc.value > 0 ? +rc.value : null,
      wt: s.weapon_type || null,
      slot: s.slot || null,
      desc: s.description || '',
      range: rf && +rf.value > 0 ? +rf.value : null,
    };
  };
  let ok = false;
  for (const ep of ['skills', 'traits']) {
    const want = ep === 'skills' ? ids : ids.filter(i => !state.skills[i]);
    for (let i = 0; i < want.length; i += 180) {
      try {
        const j = await (
          await fetch(`https://api.guildwars2.com/v2/${ep}?lang=en&ids=` + want.slice(i, i + 180).join(','))
        ).json();
        ok = true;
        if (Array.isArray(j)) for (const s of j) add(s, ep === 'traits');
      } catch (e) {
        break;
      }
    }
  }
  const note = ok
    ? `Icons: ${Object.keys(state.skills).length} of ${ids.length} skills loaded from the GW2 API.`
    : 'Icons and the map image could not load: the GW2 API is not reachable. If you opened this inside the Claude app preview, save the file and open it in Chrome, Edge or Firefox instead (the preview blocks internet access). Otherwise check your connection.';
  $('#iconnote').textContent = note;
  state.iconStatus = { ok, note };
  state.buffIcons = null;
  refineMissiles();
  addReturns();
  buildWeapons();
  buildUses();
  buildAreas();
  skillStats();
  state.skills = { ...state.skills };
  if (state.tab === 'effects') renderEffects();
  draw();
}

let iconCount = 0;

// load images in CORS mode so the canvas stays recordable; fall back to plain loading if the server refuses
export function corsImg(url, onload) {
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = onload;
  im.onerror = () => {
    if (im.dataset.plain) return;
    const p = new Image();
    im.dataset.plain = 1;
    p.onload = () => {
      im.plain = p;
      im.tainting = true;
      onload && onload();
    };
    p.src = url;
  };
  im.src = url;
  return im;
}

export const imgOf = im =>
  im && (im.complete && im.naturalWidth ? im : im.plain && im.plain.naturalWidth ? im.plain : null);

export const icon = id => {
  const s = state.skills[id];
  const im = s && imgOf(s.img);
  if (im && s.img.tainting) {
    if (rec) return null;
    state.canvasTainted = true;
  }
  return im;
};

export function drawIcon(im, x, y, sz, ring, alpha = 1) {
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
export const chapterLabel = name => {
  const m = /^(Chapter (\d)|Epilogue)/.exec(name || '');
  return m ? (m[2] ? 'C' + m[2] : 'EP') : '?';
};

export const iconHTML = id => {
  const s = state.skills[id];
  if (s && s.fake) {
    return `<span class="ph" style="display:grid;place-items:center;font:800 13px Bahnschrift,'Arial Narrow',sans-serif;color:#ffc966;background:#3a2a12">${chapterLabel(s.name)}</span>`;
  }
  return s && s.icon ? `<img src="${esc(s.icon)}" alt="" loading="lazy">` : '<span class="ph"></span>';
};

export const skName = id => (state.skills[id] && state.skills[id].name) || state.fight.skills[id] || 'Skill ' + id;

const CLS = {};

export const PROFDATA = {};

export const PROFNAMES = {};

const APIRAW = {};

export const GROUPOF = {};

export const GROUPS = {};

function storeSkill(s) {
  if (s && s.id) APIRAW[s.id] = s;
  if (!s || !s.icon || (state.skills[s.id] && state.skills[s.id].icon)) return;
  const im = corsImg(s.icon, () => {
    if (!state.playing) drawn.skillBar = '';
  });
  const rc = (s.facts || []).find(f => f.type === 'Recharge');
  state.skills[s.id] = {
    facts: s.facts || [],
    name: s.name,
    icon: s.icon,
    img: im,
    cd: rc && +rc.value > 0 ? +rc.value : null,
    wt: s.weapon_type || null,
    slot: s.slot || null,
    desc: s.description || '',
    range: null,
    fromApi: true,
  };
}

async function loadProfSkills() {
  const ids = new Set();
  for (const p of Object.values(PROFDATA)) {
    for (const w of Object.values(p.weapons || {})) {
      for (const k of w.skills || []) if (!state.skills[k.id]) ids.add(k.id);
    }
    for (const k of p.skills || []) if (!state.skills[k.id]) ids.add(k.id);
  }
  const L = [...ids];
  for (let i = 0; i < L.length; i += 180) {
    try {
      const j = await (
        await fetch('https://api.guildwars2.com/v2/skills?lang=en&ids=' + L.slice(i, i + 180).join(','))
      ).json();
      if (Array.isArray(j)) for (const s of j) storeSkill(s);
    } catch (e) {
      break;
    }
  }
  // second pass: the skills a profession skill turns into (Celestial Avatar, kits, bundles)
  const sub = new Map();
  for (const p of Object.values(PROFDATA)) {
    for (const k of p.skills || []) {
      const s = APIRAW[k.id];
      if (!s) continue;
      for (const id of [...(s.transform_skills || []), ...(s.bundle_skills || [])]) {
        if (!state.skills[id]) sub.set(id, k.id);
      }
      for (const id of [...(s.transform_skills || []), ...(s.bundle_skills || [])]) GROUPOF[id] = k.id;
      if ((s.transform_skills || []).length || (s.bundle_skills || []).length) {
        GROUPS[k.id] = { name: s.name, ids: [...(s.transform_skills || []), ...(s.bundle_skills || [])] };
      }
    }
  }
  const L2 = [...sub.keys()];
  for (let i = 0; i < L2.length; i += 180) {
    try {
      const j = await (
        await fetch('https://api.guildwars2.com/v2/skills?lang=en&ids=' + L2.slice(i, i + 180).join(','))
      ).json();
      if (Array.isArray(j)) for (const s of j) storeSkill(s);
    } catch (e) {
      break;
    }
  }
  for (const [prof, p] of Object.entries(PROFDATA)) {
    const m = new Map();
    const put = id => {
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
  state.buffIcons = null;
  buildUses();
  state.skills = { ...state.skills };
  drawn.skillBar = '';
  if (!state.playing) draw();
}

// the profession's real skill for a weapon slot, from the GW2 API, given the weapons the player holds
export function apiWeaponSkill(a, w, i, used) {
  const P = PROFDATA[a.pr];
  if (!P || !P.weapons || !w) return null;
  const two = TWO_H.has(w.main);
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
  try {
    const eids = [...new Set(state.players.map(a => a.eid).filter(e => e && ELITE[e]))];
    if (eids.length) {
      const j = await (
        await fetch('https://api.guildwars2.com/v2/specializations?lang=en&ids=' + eids.join(','))
      ).json();
      if (Array.isArray(j)) {
        for (const s of j) {
          const u = s.profession_icon_big || s.profession_icon;
          if (u) CLS['e' + s.id] = corsImg(u, redraw);
        }
      }
    }
    const pr = [...new Set(state.players.map(a => a.pr))].filter(p => p && p !== '?');
    if (pr.length) {
      const j = await (await fetch('https://api.guildwars2.com/v2/professions?lang=en&ids=' + pr.join(','))).json();
      if (Array.isArray(j)) {
        for (const p of j) {
          PROFDATA[p.id] = p;
          const u = p.icon_big || p.icon;
          if (u) CLS['p' + p.id] = corsImg(u, redraw);
        }
      }
      loadProfSkills();
    }
  } catch (e) {}
}

export function classIcon(a) {
  for (const k of ['e' + a.eid, 'p' + a.pr]) {
    const raw = CLS[k];
    const im = imgOf(raw);
    if (!im) continue;
    if (raw.tainting) {
      if (rec) return null;
      state.canvasTainted = true;
    }
    return im;
  }
  return null;
}
