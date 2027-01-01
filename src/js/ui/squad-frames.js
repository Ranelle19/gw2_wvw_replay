// In-game style squad frames.
import { boonAt, cmdAt } from '../fight/analysis.js';
import { lifeState, sample } from '../fight/fight.js';
import { classIcon } from '../fight/skills.js';
import { draw } from '../render/draw.js';
import { barAt, dn, hpAt } from '../render/tokens.js';
import { drawn, opt, state } from '../state.js';
import { panelW } from './minimap.js';
import { winMin } from './windows.js';
import { $, esc } from '../util/dom.js';

let HUD = null;

export function buildHud() {
  const el = $('#sqhud');
  if (!el) return;
  HUD = null;
  el.innerHTML = '';
  if (!state.fight) return;
  const sq = state.players.filter(a => a.sq);
  if (!sq.length) return;
  const groups = {};
  for (const a of sq) (groups[a.g || 0] = groups[a.g || 0] || []).push(a);
  const ico = a => {
    const im = classIcon(a);
    return im && im.src ? `<img src="${esc(im.src)}" alt="">` : '<span class="ph"></span>';
  };
  el.innerHTML =
    `<div class="hh"><b>Squad</b><span class="note">${sq.length}</span><span style="flex:1"></span><button class="hx" title="Hide squad frames (Layers → Squad frames brings them back)">×</button></div><div class="hg">` +
    Object.keys(groups)
      .sort((x, y) => x - y)
      .map(
        g =>
          `<div class="grp"><div class="gl">${+g ? 'Group ' + g : 'No group'}</div>` +
          groups[g]
            .sort((x, y) => dn(x).localeCompare(dn(y)))
            .map(
              a =>
                `<div class="fr" data-id="${a.id}">${ico(a)}<span class="nm">${esc(dn(a))}</span><span class="bar"><i class="hp"></i><i class="br"></i></span><span class="pp"><i class="st" title="Stability"></i><i class="ae" title="Aegis"></i></span></div>`,
            )
            .join('') +
          '</div>',
      )
      .join('') +
    '</div>';
  HUD = {
    rows: [...el.querySelectorAll('.fr')].map(r => ({
      r,
      a: state.agents.find(x => x.id === +r.dataset.id),
      hp: r.querySelector('.hp'),
      br: r.querySelector('.br'),
      st: r.querySelector('.st'),
      ae: r.querySelector('.ae'),
      last: '',
    })),
  };
}

export function renderHud() {
  const el = $('#sqhud');
  if (!el) return;
  if (!state.fight || !opt.hud || !HUD) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  if (!el.dataset.placed) el.style.left = (panelW() || 0) + 12 + 'px';
  const cmd = cmdAt(state.time);
  for (const o of HUD.rows) {
    const a = o.a;
    if (!a) continue;
    const st = lifeState(a, state.time);
    const hp = st === 'dead' ? 0 : Math.max(0, Math.min(100, hpAt(a, state.time)));
    const br = Math.max(0, Math.min(100, barAt(a, state.time)));
    const stab = boonAt(a, 1122, state.time) > 0;
    const aeg = boonAt(a, 743, state.time) > 0;
    const k = [
      st,
      Math.round(hp),
      Math.round(br),
      stab,
      aeg,
      a === state.selected,
      a === cmd,
      !!sample(a, state.time),
    ].join();
    if (k === o.last) continue;
    o.last = k;
    o.r.className =
      'fr ' +
      st +
      (a === state.selected ? ' sel' : '') +
      (a === cmd ? ' cmd' : '') +
      (sample(a, state.time) ? '' : ' away');
    o.hp.style.width = hp + '%';
    o.br.style.width = Math.min(100 - hp, br) + '%';
    o.st.hidden = !stab;
    o.ae.hidden = !aeg;
  }
}

export function initSquadFrames() {
  $('#sqhud').addEventListener('click', e => {
    if (e.target.closest('.hx')) {
      winMin('hud', true);
      return;
    }
    const r = e.target.closest('.fr');
    if (r) {
      const a = state.agents.find(x => x.id === +r.dataset.id);
      state.selected = state.selected === a ? null : a;
      drawn.skillBar = '';
      draw();
    }
  });
}
