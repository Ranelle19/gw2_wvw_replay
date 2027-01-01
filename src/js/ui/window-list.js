// Registers the movable windows and picks which start as bubbles.
import { drawn, state } from '../state.js';
import { PHONE, SLIM } from './environment.js';
import { WIN, WKEY, winMin, winReg, winSave } from './windows.js';
import { $ } from '../util/dom.js';

export function initWindowList() {
  for (const id of ['#kfeed', '#sqhud']) {
    for (const ev of ['pointerdown', 'mousedown', 'dblclick', 'wheel']) {
      $(id).addEventListener(ev, e => e.stopPropagation());
    }
  }
  winReg('panel', $('aside'), {
    title: 'Squad & analysis',
    icon: '📋',
    drag: false,
    onRestore: () => {
      $('aside').hidden = false;
      $('#panelbtn').setAttribute('aria-pressed', true);
    },
  });
  winReg('hud', $('#sqhud'), { title: 'Squad frames', icon: '👥' });
  winReg('score', $('#score'), { title: 'Scoreboard', icon: '⚔' });
  winReg('kfeed', $('#kfeed'), { title: 'Kill feed', icon: '☠' });
  winReg('legend', $('#legend'), { title: 'Legend', icon: 'ℹ' });
  winReg('mini', $('#miniwrap'), { title: 'Minimap', icon: '🗺' });
  winReg('kpis', $('#kpis'), { title: 'Fight stats', icon: '📊' });
  winReg('skillbar', $('#skillbar'), {
    title: 'Skill bar',
    icon: '🗡️',
    onRestore: () => {
      drawn.skillBar = '';
    },
  });
  winReg('hits', $('#hitsp'), { title: 'What hit them', icon: '🎯' });
  {
    const SW = WIN.skillbar;
    if (SW && SW.bub && !state.selected) SW.bub.hidden = true;
  }
  // first visit on a phone: start with a clear map, everything else as bubbles
  try {
    if (PHONE() && !localStorage.getItem('gw2r_win_m')) {
      for (const id of ['panel', 'hud', 'kfeed', 'mini', 'legend', 'kpis']) winMin(id, true, true);
      $('aside').hidden = true;
      winSave();
    } else if (!PHONE() && (SLIM || innerWidth <= 1100) && !localStorage.getItem(WKEY())) {
      for (const id of SLIM ? ['panel', 'hud', 'kpis'] : ['hud', 'mini', 'kpis']) winMin(id, true, true);
      winSave();
    }
  } catch (e) {}
  for (const id of ['#score', '#scoreShow']) {
    for (const ev of ['pointerdown', 'mousedown', 'dblclick', 'wheel']) {
      $(id).addEventListener(ev, e => e.stopPropagation());
    }
  }
}
