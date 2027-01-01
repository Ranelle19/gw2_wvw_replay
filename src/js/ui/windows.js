// Movable windows: drag to move, × shrinks them to a round bubble, click the bubble to bring them back.
import { draw } from '../render/draw.js';
import { state } from '../state.js';
import { alertBox } from './alert.js';
import { PHONE, SLIM } from './environment.js';
import { $ } from '../util/dom.js';

export const WIN = {};

let winZ = 30; // ?embed=slim: only the replay, with most windows starting as bubbles

export const WKEY = () => (innerWidth <= 760 ? 'gw2r_win_m' : SLIM ? 'gw2r_win_slim' : 'gw2r_win');

const winStore = () => {
  try {
    return JSON.parse(localStorage.getItem(WKEY()) || '{}');
  } catch (e) {
    return {};
  }
};

export const winSave = () => {
  const o = {};
  for (const w of Object.values(WIN)) o[w.id] = { pos: w.pos || null, min: w.min, bpos: w.bpos || null };
  try {
    localStorage.setItem(WKEY(), JSON.stringify(o));
  } catch (e) {}
};

const clampXY = (x, y, wd, ht) => [
  Math.max(0, Math.min(innerWidth - Math.min(wd, innerWidth) - 0, x)),
  Math.max(0, Math.min(innerHeight - ht, y)),
];

// w.pos and w.bpos are where the user wants a window, winFit and bubFit show it at the nearest spot on screen
function winFit(w) {
  if (!w.pos) return;
  const el = w.el;
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const [x, y] = clampXY(w.pos[0], w.pos[1], r.width, r.height);
  el.style.position = 'fixed';
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  el.style.right = 'auto';
  el.style.bottom = 'auto';
  el.style.transform = 'none';
  el.dataset.placed = '1';
  return [x, y];
}

function bubFit(w) {
  if (!w.bub || !w.bpos) return;
  const s = PHONE() ? 44 : 40;
  const [x, y] = clampXY(w.bpos[0], w.bpos[1], s, s);
  w.bub.style.left = x + 'px';
  w.bub.style.top = y + 'px';
  return [x, y];
}

// a hidden window has no size, so it is fitted once it shows
const winRO = new ResizeObserver(es => {
  for (const e of es) {
    const w = Object.values(WIN).find(v => v.el === e.target);
    if (w) winFit(w);
  }
});

function dragger(node, { onMove, onEnd, onClick, skip }) {
  node.addEventListener('pointerdown', e => {
    if (e.button !== 0 || (skip && e.target.closest(skip))) return;
    e.stopPropagation();
    const x0 = e.clientX;
    const y0 = e.clientY;
    let moved = false;
    const mv = ev => {
      const dx = ev.clientX - x0;
      const dy = ev.clientY - y0;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) {
        moved = true;
        document.body.classList.add('wdrag');
        onMove('start', 0, 0);
      }
      onMove('move', dx, dy);
      ev.preventDefault();
    };
    const up = ev => {
      removeEventListener('pointermove', mv, true);
      removeEventListener('pointerup', up, true);
      removeEventListener('pointercancel', up, true);
      document.body.classList.remove('wdrag');
      if (moved) {
        onEnd && onEnd();
        const sw = c => {
          c.stopPropagation();
          c.preventDefault();
        };
        addEventListener('click', sw, true);
        setTimeout(() => removeEventListener('click', sw, true), 60);
      } else if (onClick && ev.type === 'pointerup') onClick(ev);
    };
    addEventListener('pointermove', mv, true);
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', up, true);
  });
  for (const ev of ['mousedown', 'dblclick', 'wheel']) node.addEventListener(ev, e => e.stopPropagation());
}

export function winReg(id, el, { title, icon, drag = true, onRestore, onMin }) {
  if (!el) return;
  const w = { id, el, title, icon, min: false, pos: null, bpos: null, onRestore, onMin };
  WIN[id] = w;
  if (drag) {
    let s0 = null;
    dragger(el, {
      skip: 'button,a,input,select,textarea,canvas,.tabs,.pbody',
      onMove: (ph, dx, dy) => {
        if (ph === 'start') {
          const r = el.getBoundingClientRect();
          s0 = [r.left, r.top];
          el.style.zIndex = ++winZ;
        } else {
          w.pos = [s0[0] + dx, s0[1] + dy];
          w.pos = winFit(w) || w.pos;
        }
      },
      onEnd: () => {
        winSave();
        if (!state.playing) draw();
      },
    });
  }
  el.addEventListener('click', e => {
    if (e.target.closest('.wx')) {
      e.stopPropagation();
      winMin(w, true);
    }
  });
  const st = winStore()[id];
  if (st) {
    w.bpos = st.bpos || null;
    w.pos = st.pos || null;
    if (st.min) winMin(w, true, true);
  }
  winRO.observe(el);
}

export function winMin(w, on, quiet) {
  if (typeof w === 'string') w = WIN[w];
  if (!w) return;
  const r0 = w.el.getBoundingClientRect();
  w.min = on;
  w.el.classList.toggle('wmin', on);
  if (on) {
    if (!w.bub) {
      const b = document.createElement('button');
      b.className = 'wbub';
      b.textContent = w.icon;
      b.title = w.title + ' · click to open, drag to move';
      document.body.appendChild(b);
      w.bub = b;
      let s0 = null;
      dragger(b, {
        onMove: (ph, dx, dy) => {
          if (ph === 'start') {
            const r = b.getBoundingClientRect();
            s0 = [r.left, r.top];
          } else {
            w.bpos = [s0[0] + dx, s0[1] + dy];
            w.bpos = bubFit(w);
          }
        },
        onEnd: winSave,
      });
      b.addEventListener('click', () => winMin(w, false));
    }
    let p = w.bpos;
    if (!p && (SLIM || innerWidth <= 1100)) {
      const k = Object.values(WIN).filter(v => v.min && v !== w && v.bub && !v.bub.hidden).length;
      p = [innerWidth - 52, ($('header.top').offsetHeight || 48) + 70 + k * 50];
    }
    if (!p) {
      const k = Object.keys(WIN).indexOf(w.id);
      p = r0.width ? [r0.left + 4, r0.top + 4] : [16, innerHeight * 0.3 + k * 48];
      p = clampXY(p[0], p[1], 40, 40);
    }
    w.bpos = p;
    bubFit(w);
    w.bub.hidden = false;
    w.onMin && w.onMin();
  } else {
    if (w.bub) w.bub.hidden = true;
    w.onRestore && w.onRestore();
  }
  if (!quiet) winSave();
  if (state.fight && !state.playing) draw();
}

export function winReset() {
  try {
    localStorage.removeItem(WKEY());
  } catch (e) {}
  for (const w of Object.values(WIN)) {
    const el = w.el;
    for (const k of ['position', 'left', 'top', 'right', 'bottom', 'transform', 'zIndex']) el.style[k] = '';
    delete el.dataset.placed;
    w.pos = null;
    w.bpos = null;
    if (w.min) winMin(w, false, true);
    if (w.bub) {
      w.bub.remove();
      w.bub = null;
    }
  }
  alertBox('Windows are back in their default places.');
  if (state.fight) draw();
}

export function winDecorate() {
  for (const id of ['kpis', 'legend']) {
    const el = $('#' + id);
    if (el && !el.querySelector(':scope > .wx')) {
      el.insertAdjacentHTML('beforeend', '<button class="wx" title="Shrink to a bubble">×</button>');
    }
  }
}

export function initWindows() {
  addEventListener('resize', () => {
    for (const w of Object.values(WIN)) {
      winFit(w);
      bubFit(w);
    }
  });
}
