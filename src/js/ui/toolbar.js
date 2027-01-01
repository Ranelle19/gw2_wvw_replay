// Top bar buttons.
import { doFlip } from '../fight/flip.js';
import { loadSkills } from '../fight/skills.js';
import { loadMap } from '../map/map-info.js';
import { startRec } from '../playback/recorder.js';
import { fit } from '../render/camera2d.js';
import { fig } from '../render/canvas.js';
import { draw } from '../render/draw.js';
import { startTour } from '../render3d/camera-modes.js';
import { c3, fit3d } from '../render3d/camera3d.js';
import { GL } from '../render3d/gl.js';
import { drawn, state } from '../state.js';
import { alertBox } from './alert.js';
import { renderEffects } from './effects-tab.js';
import { TOUCH } from './environment.js';
import { $ } from '../util/dom.js';

export function initToolbar() {
  document.body.classList.toggle('touch', TOUCH);
  {
    const mb = $('#mmenu');
    const setM = on => {
      document.body.classList.toggle('menuopen', on);
      mb.setAttribute('aria-expanded', on);
      mb.textContent = on ? '✕ Close' : '☰ Menu';
    };
    mb.onclick = e => {
      e.stopPropagation();
      setM(!document.body.classList.contains('menuopen'));
    };
    $('header.top .tools').addEventListener('click', e => {
      if (e.target.closest('button') && !e.target.closest('#layers') && !e.target.closest('#evnav')) {
        setTimeout(() => setM(false), 120);
      }
    });
    document.addEventListener(
      'pointerdown',
      e => {
        if (
          document.body.classList.contains('menuopen') &&
          !e.target.closest('header.top') &&
          !e.target.closest('#layers')
        ) {
          setM(false);
        }
      },
      true,
    );
  }
  if (TOUCH) {
    const h = $('#hud');
    if (h) {
      h.textContent = 'Drag to pan · pinch to zoom · tap a player for info · hold for options · double-tap to zoom in';
    }
  }
  $('#cam').onchange = e => {
    state.cameraMode = e.target.value;
    if (state.cameraMode !== 'free' && !state.view3d && state.cameraMode === 'behind') $('#v3').click();
    if (state.cameraMode === 'behind' && !state.selected) {
      alertBox('Select a player first, then the camera follows behind them.');
    }
    draw();
  };
  $('#tour').onclick = () => {
    if (!state.fight) return;
    if (!state.analysis.spikes.length) {
      alertBox('No spikes in this fight.');
      return;
    }
    startTour();
  };
  $('#recbtn').onclick = () => {
    if (state.fight) startRec();
  };
  $('#shots').onchange = () => {
    drawn.feed = '';
    if (state.tab === 'effects') renderEffects();
    draw();
  };
  $('#fit').onclick = () => {
    state.selected = null;
    state.view3d ? fit3d() : fit();
    draw();
  };
  $('#v3').onclick = () => {
    if (!state.fight) return;
    state.view3d = !state.view3d;
    $('#v3').setAttribute('aria-pressed', state.view3d);
    $('#gl').hidden = !(state.view3d && GL.ok);
    fig.classList.toggle('d3', state.view3d);
    $('#hud').textContent = state.view3d
      ? 'Drag to orbit · right-drag to pan · scroll to zoom · double-click to focus · W/A/S/D move · Q/E turn'
      : 'Drag to pan · scroll to zoom · click a player to follow · Ctrl+click = spotlight · space = play';
    if (state.view3d && !c3.init) {
      fit3d();
      c3.init = true;
    }
    draw();
  };
  $('#retry').onclick = () => {
    if (!state.fight) return;
    $('#iconbar').textContent = 'Loading skill icons…';
    loadSkills();
    if (!state.map || !state.map.online) loadMap(state.fight.mapid);
  };
  $('#flip').onclick = () => {
    if (state.fight) doFlip();
  };
}
