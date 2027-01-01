// Spotlight: chosen players stay bright, everyone else fades.
import { teamCol } from '../fight/sides.js';
import { canvas, ctx, setContext } from './canvas.js';
import { draw } from './draw.js';
import { outF } from './focus.js';
import { QDPR } from './quality.js';
import { dn } from './tokens.js';
import { drawn, state } from '../state.js';
import { $, esc } from '../util/dom.js';

export const SPOT = new Set();

export let SPF = null;

let spotA = +(localStorage.getItem('gw2spotA') || 0.18);

let spotLayer = null;

export const skipA = a => {
  if (state.focusCircle && a.cur && a.cur.s && outF(a.cur.s[1], a.cur.s[2], 150)) return true;
  if (!SPF) return false;
  const s = SPOT.has(a);
  return SPF === 'spot' ? !s : s;
};

export function withSpot(fn) {
  if (!SPOT.size) {
    fn();
    return;
  }
  const main = ctx;
  const dpr = QDPR();
  if (!spotLayer) spotLayer = document.createElement('canvas');
  if (spotLayer.width !== canvas.width || spotLayer.height !== canvas.height) {
    spotLayer.width = canvas.width;
    spotLayer.height = canvas.height;
  }
  const lc = spotLayer.getContext('2d');
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.clearRect(0, 0, spotLayer.width, spotLayer.height);
  lc.setTransform(dpr, 0, 0, dpr, 0, 0);
  setContext(lc);
  SPF = 'others';
  try {
    fn();
  } finally {
    setContext(main);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = spotA;
  ctx.drawImage(spotLayer, 0, 0);
  ctx.restore();
  SPF = 'spot';
  try {
    fn();
  } finally {
    SPF = null;
  }
}

export function spotToggle(list, on) {
  for (const a of list) {
    if (!a) continue;
    const want = on ?? !SPOT.has(a);
    want ? SPOT.add(a) : SPOT.delete(a);
  }
  renderSpot();
  drawn.roster = '';
  draw();
}

export function renderSpot() {
  const el = $('#spotbar');
  if (!el) return;
  if (!SPOT.size || !state.fight) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const L = [...SPOT];
  el.innerHTML = `<b>Spotlight</b>${L.slice(0, 8)
    .map(
      a =>
        `<button class="sm sp" data-sid="${a.id}" style="--c:${teamCol(a.t)}" title="Remove from spotlight">${esc(dn(a))} ×</button>`,
    )
    .join('')}${L.length > 8 ? `<span class="note" style="margin:0">+${L.length - 8} more</span>` : ''}
   <label title="How visible everyone else is">Others <input type="range" id="spotA" min="0" max="0.6" step="0.02" value="${spotA}"> <span id="spotAv">${Math.round(spotA * 100)}%</span></label><button class="sm" id="spotclr">Clear</button>`;
  el.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'spotclr') {
      SPOT.clear();
      renderSpot();
      drawn.roster = '';
      draw();
      return;
    }
    if (b.dataset.sid) {
      const a = state.agents.find(x => x.id === +b.dataset.sid);
      spotToggle([a], false);
    }
  };
  $('#spotA').oninput = e => {
    spotA = +e.target.value;
    $('#spotAv').textContent = Math.round(spotA * 100) + '%';
    try {
      localStorage.setItem('gw2spotA', spotA);
    } catch (_) {}
    draw();
  };
}
