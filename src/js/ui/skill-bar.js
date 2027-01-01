// Reconstructed skill bar of the followed player.
import { BN, CN } from '../core/game-data.js';
import { cmdAt } from '../fight/analysis.js';
import { SETNAME, barSlots, lastUse } from '../fight/skill-uses.js';
import { iconHTML, skName } from '../fight/skills.js';
import { draw } from '../render/draw.js';
import { weaponAt } from '../render/figures.js';
import { barAt, dn, hpAt } from '../render/tokens.js';
import { drawn, state } from '../state.js';
import { fitHits, renderHits } from './hits-taken.js';
import { WIN } from './windows.js';
import { $, esc } from '../util/dom.js';
import { fmt } from '../util/format.js';

function boonLeft(a, id, t) {
  const L = a.bf && a.bf[id];
  if (!L) return null;
  let n = 0;
  let end = 0;
  for (const [s, e] of L) {
    if (s <= t && e > t) {
      n++;
      end = Math.max(end, e);
    }
  }
  return n ? { n, left: end - t } : null;
}

function buffIcon(name) {
  if (!state.buffIcons) {
    state.buffIcons = {};
    for (const s of Object.values(state.skills)) {
      for (const f of s.facts || []) {
        if ((f.type === 'Buff' || f.type === 'PrefixedBuff') && f.status && f.icon && !state.buffIcons[f.status]) {
          state.buffIcons[f.status] = f.icon;
        }
      }
    }
    if (!Object.keys(state.buffIcons).length) {
      state.buffIcons = null;
      return null;
    }
  }
  return state.buffIcons[name] || null;
}

const secs = ms => (ms >= 10000 ? Math.round(ms / 1000) + 's' : (ms / 1000).toFixed(1) + 's');

function chip(nm, col, b, cond) {
  const ic = buffIcon(nm);
  if (ic) {
    return `<span class="bi${cond ? ' cond' : ''}" style="--c:${col}" title="${nm}${b.n > 1 ? ' ×' + b.n : ''} · ${secs(b.left)} left"><img src="${esc(ic)}" alt="${nm}">${b.n > 1 ? `<em>${b.n}</em>` : ''}<i>${secs(b.left)}</i></span>`;
  }
  return `<span class="bc${cond ? ' cond' : ''}" style="--c:${col}" title="${nm}"><b>${nm.slice(0, cond ? 5 : 4)}</b>${b.n > 1 ? `<em>×${b.n}</em>` : ''}<i>${secs(b.left)}</i></span>`;
}

function condChips(a) {
  const out = [];
  for (const id in CN) {
    const b = boonLeft(a, id, state.time);
    if (!b) continue;
    const [nm, col] = CN[id];
    out.push(chip(nm, col, b, true));
  }
  return out.length ? out.join('') : '<span class="note" style="margin:0;font-size:12px">no conditions</span>';
}

function boonChips(a) {
  const ids = [1122, 743, 26980, 1187, 30328, 717, 740, 725, 873, 5974];
  const out = [];
  for (const id of ids) {
    const b = boonLeft(a, id, state.time);
    if (!b) continue;
    const [nm, col] = BN[id];
    out.push(chip(nm, col, b, false));
  }
  return out.join('') || '<span class="note" style="margin:0;font-size:12px">no boons</span>';
}

function hpRow(a) {
  const hp = hpAt(a, state.time);
  const br = barAt(a, state.time);
  const st = a.cur ? a.cur.st : 'gone';
  return `<div class="sbhp" title="Health ${Math.round(hp)}%${br > 0 ? ' + ' + Math.round(br) + '% barrier' : ''}"><span style="width:${Math.max(0, Math.min(100, hp))}%;background:${st === 'down' ? '#f0b43c' : hp > 60 ? '#5bd46b' : hp > 30 ? '#f0b43c' : '#ff5f5a'}"></span>${br > 0 ? `<span class="bar" style="width:${Math.min(100, br)}%"></span>` : ''}<b>${st === 'dead' ? 'dead' : st === 'down' ? 'downed' : Math.round(hp) + '%'}${br > 0 ? ' + ' + Math.round(br) + '% barrier' : ''}</b></div>`;
}

export function renderBar() {
  renderHits();
  renderBar_();
  wireBar();
  fitHits();
}

function renderBar_() {
  const el = $('#skillbar');
  if (!el) return;
  {
    const SW = WIN.skillbar;
    if (SW && SW.bub) SW.bub.hidden = !(SW.min && state.selected && state.selected.p && state.fight);
  }
  if (!state.selected || !state.selected.p || !state.fight) {
    el.hidden = true;
    drawn.skillBar = '';
    return;
  }
  const anySlot = Object.values(state.skills).some(s => s.slot);
  const key = state.selected.id + ':' + Math.floor(state.time / 100);
  if (key === drawn.skillBar && !el.hidden) return;
  drawn.skillBar = key;
  el.hidden = false;
  if (!anySlot) {
    el.innerHTML = `<div class="sbh">${state.selected === cmdAt(state.time) ? '<span class="ctag" title="Commander"></span>' : ''}<b>${esc(dn(state.selected))}</b> · ${esc(state.selected.sp)}<span style="flex:1"></span><button class="sm" id="sbhits" aria-pressed="${state.hitsOpen}" title="What hit them: skills, attackers, evades, down recaps">Hits taken</button><button class="sm" id="sbclose" title="Stop following this player">Unfollow</button><button class="sm wx" style="position:static;font-size:16px;padding:0 9px" title="Shrink to a bubble (drag the bar to move it)">×</button></div><div class="conds"><span class="cl">Conditions</span>${condChips(state.selected)}</div><div class="conds"><span class="cl">Boons</span>${boonChips(state.selected)}</div>${hpRow(state.selected)}<p class="note" style="margin:4px 0 0;font-size:12px">Skill slots need skill data from the GW2 API (open the file in Chrome or Edge while online).</p>`;
    $('#sbclose').onclick = () => {
      state.selected = null;
      drawn.roster = drawn.feed = '';
      draw();
    };
    return;
  }
  const b = barSlots(state.selected, state.time) || {
    set: -1,
    prof: [null, null, null, null, null],
    wep: [null, null, null, null, null],
    heal: null,
    util: [null, null, null],
    elite: null,
  };
  const w = weaponAt(state.selected, state.time);
  const cell = (sk, lab) => {
    if (!sk) return `<div class="sb empty"><i>${lab}</i></div>`;
    const s = state.skills[sk];
    const u = lastUse(state.selected, sk, state.time);
    const cd = s && s.cd ? s.cd * 1000 : 0;
    let rem = 0;
    let flash = false;
    if (u) {
      const dt = state.time - u.t;
      flash = dt >= 0 && dt < 450;
      if (cd) rem = Math.max(0, cd - dt);
    }
    const f = cd ? rem / cd : 0;
    return `<div class="sb${flash ? ' flash' : ''}${u ? '' : ' unused'}" title="${esc(skName(sk))}${s && s.cd ? ` · ${s.cd}s cooldown` : ''}${u ? ` · last used ${fmt(u.t)}` : ''}">${iconHTML(sk)}${rem > 0 ? `<span class="cd" style="--f:${(f * 360).toFixed(0)}deg"></span><span class="cdt">${rem >= 10000 ? Math.ceil(rem / 1000) : (rem / 1000).toFixed(1)}</span>` : ''}<i>${lab}</i></div>`;
  };
  const wtxt = w ? [w.main, w.off].filter(Boolean).join(' + ') : 'unknown';
  el.innerHTML = `<div class="sbh">${state.selected === cmdAt(state.time) ? '<span class="ctag" title="Commander"></span>' : ''}<b>${esc(dn(state.selected))}</b> · ${esc(state.selected.sp)} <span class="note" style="margin:0 0 0 8px">${b && b.group ? `<b style="color:var(--us)">${esc(b.group)}</b>` : `Weapons: ${esc(wtxt)}${b && SETNAME[b.set] ? ` (${SETNAME[b.set]})` : ''}`}</span><span style="flex:1"></span><button class="sm" id="sbhits" aria-pressed="${state.hitsOpen}" title="What hit them: skills, attackers, evades, down recaps">Hits taken</button><button class="sm" id="sbclose" title="Stop following this player">Unfollow</button><button class="sm wx" style="position:static;font-size:16px;padding:0 9px" title="Shrink to a bubble (drag the bar to move it)">×</button></div>
   <div class="conds"><span class="cl">Conditions</span>${condChips(state.selected)}</div>
   <div class="sbrow">${b.prof.map((sk, i) => cell(sk, 'F' + (i + 1))).join('')}<span class="sbgap"></span><div class="boons">${boonChips(state.selected)}</div></div>
   ${hpRow(state.selected)}
   <div class="sbrow">${b.wep.map((sk, i) => cell(sk, String(i + 1))).join('')}<span class="sbgap"></span>${cell(b.heal, '6')}${b.util.map((sk, i) => cell(sk, String(7 + i))).join('')}${cell(b.elite, '0')}</div>
   <p class="note" style="margin:4px 0 0;font-size:12px">${!state.fight.casts.length ? '<b>This log has no cast data</b> (older arcdps). A skill only shows when it hits someone, gives a buff with its own name, or summons something, so blocks, stances and most support skills stay invisible. ' : ''}Bright = seen in this fight (hits, the buffs a skill gives, or what it summons) · dim = their weapon's skill from the GW2 API · cooldowns approximate</p>`;
  $('#sbclose').onclick = () => {
    state.selected = null;
    drawn.roster = drawn.feed = '';
    draw();
  };
}

function wireBar() {
  const b = $('#sbhits');
  if (b) {
    b.onclick = () => {
      state.hitsOpen = !state.hitsOpen;
      drawn.hits = drawn.skillBar = '';
      renderHits();
      renderBar();
    };
  }
  const c = $('#sbclose');
  if (c) {
    c.onclick = () => {
      state.selected = null;
      drawn.roster = drawn.feed = '';
      draw();
    };
  }
}
