// Effects tab.
import { fxDefaults, fxOf, saveFX, saveFXG, skillFx, skillStats, skillUse } from '../fight/skill-settings.js';
import { iconHTML, skName } from '../fight/skills.js';
import { AREA_SHAPES } from '../render/area-library.js';
import { areaSpec, buildAreas } from '../render/areas.js';
import { draw } from '../render/draw.js';
import { HIT_STYLES, PROJ_STYLES } from '../render/hit-effects.js';
import { drawn, state } from '../state.js';
import { alertBox } from './alert.js';
import { $, esc } from '../util/dom.js';
import { fmtN } from '../util/format.js';

/* Effects tab */
let fxQ = '';

let fxSide = 'all';

let fxSort = 'uses';

export function renderEffects() {
  if (!skillUse.size) skillStats();
  const rows = [...skillUse.values()].filter(
    s => (fxSide === 'all' || (fxSide === 'us' ? s.us : s.en)) && (!fxQ || skName(s.id).toLowerCase().includes(fxQ)),
  );
  rows.sort(
    fxSort === 'name'
      ? (a, b) => skName(a.id).localeCompare(skName(b.id))
      : fxSort === 'dmg'
        ? (a, b) => b.dmg - a.dmg
        : (a, b) => b.n + b.miss + b.proj - (a.n + a.miss + a.proj),
  );
  const sel_ = (name, opts, val, id) =>
    `<select data-${name}="${id}" aria-label="${name} style">${Object.entries(opts)
      .map(([k, v]) => `<option value="${k}"${k === val ? ' selected' : ''}>${v}</option>`)
      .join('')}</select>`;
  const ticked = [...skillUse.keys()].filter(id => skillFx[id] && skillFx[id].vis === true).length;
  $('#pane-effects').innerHTML = `<p class="lab">Skill effects</p>
   <p class="note" style="margin-top:0">Choose whose skills appear on the map, which skills, and how they look. Saved in this browser for every log.</p>
   <p class="fxh">Whose effects</p>${`<div class="seg" data-g="scope">${[
     ['none', 'Off'],
     ['sel', 'Followed'],
     ['party', 'Their party'],
     ['big', 'Big ones'],
     ['all', 'Everyone'],
   ]
     .map(([v, l]) => `<button data-v="${v}" aria-pressed="${$('#shots').value === v}">${l}</button>`)
     .join('')}</div>`}
   <p class="note" style="margin:2px 0 8px">Followed = the player you click. Their party = that player's subgroup. Big ones = hits of 1.5k+, kills, downs, the top 25 damage skills and AoE skills, both sides.</p>
   <p class="fxh">Looks</p>${`<div class="seg" data-g="looks">${[
     ['own', "Each skill's own look"],
     ['plain', 'Plain lines and dots'],
   ]
     .map(([v, l]) => `<button data-v="${v}" aria-pressed="${fxDefaults.looks === v}">${l}</button>`)
     .join('')}</div>`}
   <p class="fxh">Which skills</p>${`<div class="seg" data-g="which">${[
     ['all', 'All skills'],
     ['ticked', `Only the ticked (${ticked})`],
   ]
     .map(([v, l]) => `<button data-v="${v}" aria-pressed="${fxDefaults.which === v}">${l}</button>`)
     .join('')}</div>`}
   <div class="fxsides"><div><p class="fxh">Your side</p><label><input type="checkbox" data-gk="usHit"${fxDefaults.usHit ? ' checked' : ''}> Their hits and ground effects</label><label><input type="checkbox" data-gk="usProj"${fxDefaults.usProj ? ' checked' : ''}> Their projectiles</label></div>
     <div><p class="fxh">The enemy</p><label><input type="checkbox" data-gk="enHit"${fxDefaults.enHit ? ' checked' : ''}> Their hits and ground effects</label><label><input type="checkbox" data-gk="enProj"${fxDefaults.enProj ? ' checked' : ''}> Their projectiles</label></div></div>
   <p class="fxh" style="margin-top:12px">Each skill</p>
   <div class="row" style="margin:8px 0;gap:6px"><input id="fxq" value="${esc(fxQ)}" placeholder="Search skills" style="flex:1;min-width:120px;font-size:16px;min-height:36px;padding:0 10px;border-radius:7px;border:1px solid var(--line);background:var(--bg);color:var(--ink)">
     <select id="fxside" aria-label="Whose skills"><option value="all"${fxSide === 'all' ? ' selected' : ''}>Everyone</option><option value="us"${fxSide === 'us' ? ' selected' : ''}>Your side</option><option value="en"${fxSide === 'en' ? ' selected' : ''}>Enemies</option></select>
     <select id="fxsort" aria-label="Sort"><option value="uses"${fxSort === 'uses' ? ' selected' : ''}>Most used</option><option value="dmg"${fxSort === 'dmg' ? ' selected' : ''}>Most damage</option><option value="name"${fxSort === 'name' ? ' selected' : ''}>Name</option></select></div>
   <div class="row" style="gap:6px;margin-bottom:8px"><button class="sm" id="fxall">Show all</button><button class="sm" id="fxnone">Hide all</button><button class="sm" id="fxreset">Reset styles</button>${state.soloSkill !== null ? `<button class="sm" id="fxunsolo" style="border-color:var(--us)">Stop solo: ${esc(skName(state.soloSkill))}</button>` : ''}</div>
   <div class="fxlist">${rows
     .slice(0, 300)
     .map(s => {
       const f = fxOf(s.id);
       const vis = fxDefaults.which === 'ticked' ? f.vis === true : f.vis !== false;
       return `<div class="fxrow${state.soloSkill === s.id ? ' solo' : ''}"><label class="fxv"><input type="checkbox" data-vis="${s.id}"${vis ? ' checked' : ''} aria-label="Show ${esc(skName(s.id))}"></label>${iconHTML(s.id)}
       <div class="fxn"><div class="sn" title="${esc(skName(s.id))}">${esc(skName(s.id))}</div><div class="who">${s.n + s.miss} hits${s.proj ? ` · ${s.proj} projectiles` : ''}${s.buffs ? ` · ${s.buffs} uses` : ''}${s.us && s.en ? ' · both sides' : s.us ? ' · your side' : ' · enemies'}${s.dmg ? ' · ' + fmtN(s.dmg) : ''}</div></div>
       <div class="fxc">${sel_('hit', HIT_STYLES, f.hit || 'auto', s.id)}${s.proj ? sel_('proj', PROJ_STYLES, f.proj || 'auto', s.id) : ''}
       <select data-area="${s.id}" aria-label="Area shape" title="Area effect (wells, domes, walls)">${Object.entries(
         AREA_SHAPES,
       )
         .map(
           ([k, v]) =>
             `<option value="${k}"${k === ((f.area && f.area.shape) || 'auto') ? ' selected' : ''}>${k === 'auto' ? 'Area: ' + (areaSpec(s.id, { pr: '' }) ? AREA_SHAPES[areaSpec(s.id, { pr: '' }).shape] : 'none') : v}</option>`,
         )
         .join(
           '',
         )}</select><input type="number" data-ar="${s.id}" value="${(f.area && f.area.r) || ''}" placeholder="${(areaSpec(s.id, { pr: '' }) || {}).r || 'radius'}" title="Area radius" style="width:70px;min-height:32px;font-size:13px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--ink);padding:0 6px">
       <input type="color" data-col="${s.id}" value="${f.col || '#3fd0c0'}" title="Custom colour"${f.col ? '' : ' class="unset"'}><button class="sm" data-solo="${s.id}" title="Show only this skill">Solo</button></div></div>`;
     })
     .join('')}</div>
   ${rows.length > 300 ? `<p class="note">Showing 300 of ${rows.length}. Use search to find others.</p>` : ''}
   <p class="note">Auto picks a style from the data: projectile skills show their projectile and an impact burst, melee skills a slash arc, skills that hit many targets at once a ground circle.</p>`;
  const P_ = $('#pane-effects');
  P_.querySelectorAll('.seg[data-g] button').forEach(
    b =>
      (b.onclick = () => {
        const g = b.parentElement.dataset.g;
        if (g === 'scope') {
          $('#shots').value = b.dataset.v;
          if (b.dataset.v === 'sel' && !state.selected) alertBox('Click a player on the map to follow them.');
        } else {
          fxDefaults[g] = b.dataset.v;
          saveFXG();
        }
        drawn.feed = '';
        renderEffects();
        draw();
      }),
  );
  P_.querySelectorAll('[data-gk]').forEach(
    el =>
      (el.onchange = () => {
        fxDefaults[el.dataset.gk] = el.checked;
        saveFXG();
        draw();
      }),
  );
  $('#fxq').oninput = e => {
    fxQ = e.target.value.toLowerCase();
    const pos = e.target.selectionStart;
    renderEffects();
    const q = $('#fxq');
    q.focus();
    q.setSelectionRange(pos, pos);
  };
  $('#fxside').onchange = e => {
    fxSide = e.target.value;
    renderEffects();
  };
  $('#fxsort').onchange = e => {
    fxSort = e.target.value;
    renderEffects();
  };
  $('#fxall').onclick = () => {
    for (const s of skillUse.values()) (skillFx[s.id] ??= {}).vis = true;
    state.soloSkill = null;
    saveFX();
    renderEffects();
    draw();
  };
  $('#fxnone').onclick = () => {
    for (const s of skillUse.values()) (skillFx[s.id] ??= {}).vis = false;
    state.soloSkill = null;
    saveFX();
    renderEffects();
    draw();
  };
  $('#fxreset').onclick = () => {
    for (const s of skillUse.values()) {
      const f = skillFx[s.id];
      if (f) {
        delete f.hit;
        delete f.proj;
        delete f.col;
      }
    }
    saveFX();
    renderEffects();
    draw();
  };
  if ($('#fxunsolo')) {
    $('#fxunsolo').onclick = () => {
      state.soloSkill = null;
      renderEffects();
      drawn.feed = '';
      draw();
    };
  }
  P_.querySelectorAll('[data-vis]').forEach(
    el =>
      (el.onchange = () => {
        (skillFx[el.dataset.vis] ??= {}).vis = el.checked;
        saveFX();
        if (fxDefaults.which === 'ticked') renderEffects();
        draw();
      }),
  );
  P_.querySelectorAll('[data-hit]').forEach(
    el =>
      (el.onchange = () => {
        (skillFx[el.dataset.hit] ??= {}).hit = el.value;
        saveFX();
        draw();
      }),
  );
  P_.querySelectorAll('[data-proj]').forEach(
    el =>
      (el.onchange = () => {
        (skillFx[el.dataset.proj] ??= {}).proj = el.value;
        saveFX();
        draw();
      }),
  );
  P_.querySelectorAll('[data-col]').forEach(
    el =>
      (el.oninput = () => {
        (skillFx[el.dataset.col] ??= {}).col = el.value;
        el.classList.remove('unset');
        saveFX();
        buildAreas();
        draw();
      }),
  );
  P_.querySelectorAll('[data-area]').forEach(
    el =>
      (el.onchange = () => {
        const f = (skillFx[el.dataset.area] ??= {});
        f.area = { ...(f.area || {}), shape: el.value };
        saveFX();
        buildAreas();
        draw();
      }),
  );
  P_.querySelectorAll('[data-ar]').forEach(
    el =>
      (el.onchange = () => {
        const f = (skillFx[el.dataset.ar] ??= {});
        f.area = { ...(f.area || {}), r: +el.value || null };
        saveFX();
        buildAreas();
        draw();
      }),
  );
  P_.querySelectorAll('[data-solo]').forEach(
    el =>
      (el.onclick = () => {
        const id = +el.dataset.solo;
        state.soloSkill = state.soloSkill === id ? null : id;
        renderEffects();
        drawn.feed = '';
        draw();
      }),
  );
}
