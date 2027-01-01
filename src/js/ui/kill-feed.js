// Kill feed.
import { teamCol, teamName } from '../fight/sides.js';
import { classIcon, iconHTML, skName } from '../fight/skills.js';
import { wvwName } from '../map/objectives.js';
import { jump } from '../playback/player.js';
import { draw } from '../render/draw.js';
import { dn } from '../render/tokens.js';
import { opt, state } from '../state.js';
import { $, esc } from '../util/dom.js';

let lastFeedK = '';

export function renderKillFeed() {
  const el = $('#kfeed');
  if (!el) return;
  if (!state.fight || !opt.killfeed || !state.score) {
    el.hidden = true;
    lastFeedK = '';
    return;
  }
  const L = [];
  for (let i = state.score.length - 1; i >= 0 && L.length < 6; i--) {
    const e = state.score[i];
    if (e.t > state.time) continue;
    if (e.t < state.time - 15000) break;
    L.push(e);
  }
  const key = L.map(e => e.t + e.k).join('|') + ':' + Math.floor(state.time / 1000);
  if (key === lastFeedK) return;
  lastFeedK = key;
  el.hidden = !L.length;
  const ico = a => {
    const im = a && classIcon(a);
    return im && im.src ? `<img src="${esc(im.src)}" alt="">` : '';
  };
  const who = (a, side) =>
    a
      ? `<span style="color:${teamCol(a.t)}">${ico(a)}${esc(dn(a))}</span>`
      : side != null
        ? `<span style="color:${teamCol(side)}">${esc(wvwName(side) || teamName(side))}</span>`
        : '<span class="note" title="arcdps only records damage your side deals or takes">someone not in log</span>';
  el.innerHTML =
    '<button class="wx" title="Shrink to a bubble">×</button>' +
    L.reverse()
      .map(e => {
        const age = (state.time - e.t) / 15000;
        return `<div class="kf" data-t="${e.t}" style="opacity:${(1 - age * 0.7).toFixed(2)}">${who(e.who, e.by)} <b class="${e.k === 'k' ? 'kk' : 'kd'}">${e.k === 'k' ? '✖ killed' : '▼ downed'}</b> ${who(e.a, e.vic)}${e.sk ? ` <small>${iconHTML(e.sk)}${esc(skName(e.sk))}</small>` : ''}</div>`;
      })
      .join('');
}

export function initKillFeed() {
  $('#kfeed').addEventListener('click', e => {
    const r = e.target.closest('.kf');
    if (r) {
      jump(Math.max(0, +r.dataset.t - 3000));
      draw();
    }
  });
}
