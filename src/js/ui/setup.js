// Resets the panels for a newly opened fight.
import { MISS } from '../core/game-data.js';
import { buildScore } from '../fight/score.js';
import { teamCol, teamName } from '../fight/sides.js';
import { mapLabel } from '../map/map-info.js';
import { wvwName } from '../map/objectives.js';
import { hcol } from '../render/ground2d.js';
import { state } from '../state.js';
import { EMBED, SLIM } from './environment.js';
import { helpOpen } from './help.js';
import { buildHud } from './squad-frames.js';
import { $, esc } from '../util/dom.js';
import { fmt } from '../util/format.js';

export function setup() {
  buildScore();
  buildHud();
  // the first log of every visit opens the help, so everyone sees the controls once
  if (!state.helpShown && !navigator.webdriver) {
    state.helpShown = true;
    setTimeout(() => {
      if ($('#help').hidden) helpOpen(true);
    }, 250);
  }
  const sq = state.players.filter(a => a.sq);
  const en = state.players.filter(a => state.teams[a.t] === 'ea' || state.teams[a.t] === 'eb');
  $('#ttl').innerHTML =
    `<span id="ttlm">${esc(mapLabel(state.fight.mapid))}</span>: fight replay <span class="credit tcred" title="Free fan project, not affiliated with ArenaNet or NCSoft. Guild Wars 2 © ArenaNet, LLC.">made by Ranelle</span><small>${esc(state.fight.file)} · ${fmt(state.fight.dur)} long · recorded by ${esc(state.fight.pov)}</small>`;
  $('#kpis').innerHTML = [
    [sq.length, 'squad'],
    [en.length, 'enemy players seen'],
    [en.reduce((v, a) => v + a.deaths, 0), 'enemy deaths'],
    [sq.reduce((v, a) => v + a.deaths, 0), 'squad deaths'],
    [state.fight.hits.filter(h => !MISS.has(h.r)).length, 'skill hits'],
    [state.fight.missiles.length, 'projectiles'],
  ]
    .map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`)
    .join('');
  {
    const c = state.fight.mainCmd || state.manualCommander;
    if (c) {
      $('#kpis').insertAdjacentHTML(
        'beforeend',
        `<div class="kpi"><span class="ctag"></span><b style="font-size:15px">${esc(c.n)}</b><span>commander</span></div>`,
      );
    }
  }
  const ts = Object.keys(state.teams);
  $('#legend').innerHTML =
    `<details><summary>Legend</summary>` +
    ts
      .map(
        t =>
          `<div><i style="border-color:${teamCol(+t)};border-radius:${state.teams[t] === 'us' ? '50%' : '3px'}"></i>${teamName(t)}${wvwName(+t) ? ' · ' + wvwName(+t) : ''} (${state.players.filter(a => String(a.t) === t).length})</div>`,
      )
      .join('') +
    `<div class="lg">● circle = your side · ■ square = enemy<br>icon = class · thick ring = your squad<br>bar under player = health (white = barrier)<br>pulsing amber ring = downed<br>white dot + tail = projectile · line = hit</div></details>`;
  $('#hbar').style.background =
    `linear-gradient(90deg,${hcol(state.minHeight)},${hcol((state.minHeight + state.maxHeight) / 2)},${hcol(state.maxHeight)})`;
  $('#hlt').textContent = `Height: ${Math.round(state.minHeight)} → ${Math.round(state.maxHeight)}`;
}

export function initSetup() {
  if (EMBED) {
    document.body.classList.add('embed');
    state.helpShown = true;
    if (SLIM) document.body.classList.add('slim');
  }
}
