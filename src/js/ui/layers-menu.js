// Layers menu: overlay toggles, presets, focus and slice.
import { propHiddenSave, rbCompose } from '../map/props.js';
import { draw } from '../render/draw.js';
import { setFocus } from '../render/focus.js';
import { GL, glBuildTexture, glTerrainFromGrid, updMapNote } from '../render3d/gl.js';
import { drawn, opt, state } from '../state.js';
import { alertBox } from './alert.js';
import { setPress } from './pressure-panel.js';
import { winReset } from './windows.js';
import { $, saveSetting } from '../util/dom.js';

const setSliceH = v => {
  opt.sliceH = Math.max(-300, Math.min(4000, v));
  $('#sliceH').value = opt.sliceH;
  $('#sliceHv').textContent = opt.sliceH;
  if (!state.playing) draw();
};

const PRESETS = {
  clean: {
    cls: 1,
    names: 1,
    proj: 1,
    map: 1,
    marks: 1,
    contours: 1,
    icons: 0,
    misses: 0,
    defs: 0,
    aoe: 0,
    boons: 0,
    trails: 0,
    blobs: 0,
    grid3d: 0,
    npcs: 0,
    heat: 0,
    height: 0,
    shots: 'big',
  },
  std: {
    cls: 1,
    names: 1,
    proj: 1,
    map: 1,
    marks: 1,
    contours: 1,
    icons: 1,
    misses: 0,
    defs: 1,
    aoe: 0,
    boons: 1,
    trails: 1,
    blobs: 1,
    grid3d: 1,
    npcs: 0,
    heat: 0,
    height: 0,
    shots: 'all',
  },
  all: {
    cls: 1,
    names: 1,
    proj: 1,
    map: 1,
    marks: 1,
    contours: 1,
    icons: 1,
    misses: 1,
    defs: 1,
    aoe: 1,
    boons: 1,
    trails: 1,
    blobs: 1,
    grid3d: 1,
    npcs: 1,
    heat: 0,
    height: 0,
    shots: 'all',
  },
};

export function initLayersMenu() {
  $('#winReset').onclick = () => {
    $('#layers').open = false;
    winReset();
  };
  document.addEventListener(
    'pointerdown',
    e => {
      const L = $('#layers');
      if (L && L.open && !L.contains(e.target)) L.open = false;
      const ep = $('#evep');
      if (ep && !ep.hidden && !ep.contains(e.target) && !e.target.closest('#evnav')) ep.hidden = true;
    },
    true,
  );
  $('#faceSel').value = opt.facing;
  $('#faceSel').onchange = e => {
    opt.facing = e.target.value;
    saveSetting('gw2r_facing', opt.facing);
    draw();
  };
  $('#pressOn').checked = opt.press;
  $('#pressOn').onchange = e => setPress(e.target.checked);
  $('#pressTh').value = String(opt.pressTh);
  if ($('#pressTh').value !== String(opt.pressTh)) {
    opt.pressTh = 3;
    $('#pressTh').value = '3';
  }
  $('#pressTh').onchange = e => {
    opt.pressTh = +e.target.value;
    saveSetting('gw2r_pth', e.target.value);
    draw();
  };
  document.querySelectorAll('input[data-t]').forEach(
    b =>
      (b.onchange = () => {
        opt[b.dataset.t] = b.checked;
        if (b.dataset.t === 'bld' && state.fight && GL.ok && !GL.imported) {
          glTerrainFromGrid();
          glBuildTexture();
          updMapNote();
        }
        draw();
      }),
  );
  $('#detail').onchange = e => {
    opt.detail = +e.target.value;
    draw();
  };
  $('#focusSel').onchange = e => setFocus(e.target.value);
  $('#focusR').onchange = e => {
    opt.focusR = +e.target.value;
    state.focusSmooth = null;
    if (!state.playing) draw();
  };
  $('#focusPin').onclick = () => setFocus('pin');
  $('#focusBtn').onclick = () => setFocus(opt.focus && opt.focus !== 'off' ? 'off' : 'follow');
  document.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey || !state.fight) return;
    if (e.key === 'f' || e.key === 'F') {
      setFocus(opt.focus && opt.focus !== 'off' ? 'off' : 'follow');
      e.preventDefault();
    }
  });
  document.querySelectorAll('input[data-t^="p"]').forEach(b => {
    if (/^p[BRTD]$/.test(b.dataset.t)) b.addEventListener('change', () => rbCompose());
  });
  $('#unhide').onclick = () => {
    if (state.realMap && state.realMap.hidden) {
      state.realMap.hidden.clear();
      propHiddenSave();
      rbCompose();
      alertBox('All hidden objects are shown again.');
    }
  };
  $('#slice').onchange = e => {
    opt.slice = +e.target.value;
    if (opt.slice && !state.view3d) alertBox('Slice works in the 3D view.');
    draw();
  };
  $('#sliceH').oninput = e => setSliceH(+e.target.value);
  $('#sliceR').onchange = e => {
    opt.sliceR = +e.target.value;
    draw();
  };
  document.addEventListener('keydown', e => {
    if (!state.fight || !state.view3d || !opt.slice || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === '[') {
      setSliceH(opt.sliceH - 100);
      e.preventDefault();
    } else if (e.key === ']') {
      setSliceH(opt.sliceH + 100);
      e.preventDefault();
    }
  });
  document.querySelectorAll('[data-preset]').forEach(
    b =>
      (b.onclick = e => {
        e.preventDefault();
        const P_ = PRESETS[b.dataset.preset];
        for (const k in P_) {
          if (k === 'shots') {
            $('#shots').value = P_[k];
            continue;
          }
          opt[k] = !!P_[k];
          const el = document.querySelector(`input[data-t="${k}"]`);
          if (el) el.checked = !!P_[k];
        }
        drawn.feed = '';
        draw();
      }),
  );
}
