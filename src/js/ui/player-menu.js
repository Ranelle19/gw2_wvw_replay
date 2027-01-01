// Right-click menu on a player.
import { analyze, cmdAt } from '../fight/analysis.js';
import { isUs, teamName } from '../fight/sides.js';
import { jump } from '../playback/player.js';
import { draw } from '../render/draw.js';
import { uiOf } from '../render/player-marks.js';
import { SPOT, renderSpot, spotToggle } from '../render/spotlight.js';
import { dn } from '../render/tokens.js';
import { drawn, state } from '../state.js';
import { NOTES, saveNotes } from './notes-tab.js';
import { renderTab } from './tabs.js';
import { $, esc } from '../util/dom.js';
import { fmt } from '../util/format.js';

function nextEvent(a, kind) {
  const e = a.ev.find(e => e[1] === kind && e[0] > state.time + 50);
  return e ? e[0] : null;
}

function nextKill(a) {
  const h = state.fight.hits.find(h => h.own === a && h.t > state.time + 50 && h.r === 8);
  return h ? h.t : null;
}

export let ctxAt = 0;

export function openCtx(a, x, y) {
  ctxAt = performance.now();
  const u = uiOf(a);
  const m = $('#ctx');
  const nd = nextEvent(a, 'down');
  const nk = nextEvent(a, 'dead');
  const kb = nextKill(a);
  const item = (id, label, right, dis) =>
    `<button data-c="${id}"${dis ? ' disabled' : ''}><span>${label}</span><em>${right || ''}</em></button>`;
  m.innerHTML = `<div class="ch"><span style="color:var(--ink);font-size:14px">${a === cmdAt(state.time) ? '<span class="ctag"></span>' : ''}${esc(dn(a))}</span><span>${esc(a.sp || '')}</span></div>
   ${item('follow', state.selected === a ? 'Stop following' : 'Keep them in view', '')}
   ${item('down', 'Jump to their next down', nd !== null ? fmt(nd) : 'none after ' + fmt(state.time), nd === null)}
   ${item('dead', 'Jump to their next death', nk !== null ? fmt(nk) : 'none after ' + fmt(state.time), nk === null)}
   ${item('hits', 'What hit them', 'panel')}
   ${item('kill', 'Jump to their next killing blow', kb !== null ? fmt(kb) : 'none', kb === null)}
   <hr>${item('spot', SPOT.has(a) ? 'Remove from spotlight' : 'Spotlight them (fade everyone else)', SPOT.has(a) ? '✓' : 'Shift/Ctrl+click')}
   ${a.sq && a.g ? item('spot-party', 'Spotlight party ' + esc(a.g), '') : ''}
   ${item('spot-side', isUs(a) ? 'Spotlight our whole squad' : 'Spotlight all of ' + esc(teamName ? teamName(a.t) : 'their side'), '')}
   ${SPOT.size ? item('spot-clear', 'Clear spotlight', SPOT.size + ' chosen') : ''}
   <hr>${item('path', 'Their path for the whole fight', u.path ? '✓' : '')}
   <div class="rr"><span>Range rings</span>${[300, 600, 900, 1200].map(r => `<button data-ring="${r}" aria-pressed="${u.rings.has(r)}">${r}</button>`).join('')}</div>
   <hr>${item('note', 'Note on them', 'at ' + fmt(state.time))}
   ${item('fx-sel', 'Show only their skill effects', $('#shots').value === 'sel' && state.selected === a ? '✓' : '')}
   ${a.sq ? item('fx-party', 'Show only party ' + esc(a.g), $('#shots').value === 'party' && state.selected && state.selected.g === a.g ? '✓' : '') : ''}
   ${isUs(a) ? item('cmd', state.manualCommander === a ? 'Clear commander' : 'Set as commander', '') : ''}
   ${item('name', 'Their name on the map', u.noname ? '' : '✓')}`;
  m.hidden = false;
  const W = innerWidth;
  const H = innerHeight;
  m.style.left = Math.min(x, W - m.offsetWidth - 8) + 'px';
  m.style.top = Math.min(y, H - m.offsetHeight - 8) + 'px';
  m.onclick = e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.ring) {
      const r = +b.dataset.ring;
      u.rings.has(r) ? u.rings.delete(r) : u.rings.add(r);
      b.setAttribute('aria-pressed', u.rings.has(r));
      draw();
      return;
    }
    const c = b.dataset.c;
    closeCtx();
    if (c === 'follow') {
      state.selected = state.selected === a ? null : a;
    } else if (c === 'hits') {
      state.selected = a;
      state.hitsOpen = true;
      drawn.hits = drawn.skillBar = '';
    } else if (c === 'spot') {
      spotToggle([a]);
    } else if (c === 'spot-party') {
      spotToggle(
        state.players.filter(x => x.sq && x.g === a.g),
        true,
      );
    } else if (c === 'spot-side') {
      spotToggle(isUs(a) ? state.players.filter(x => x.sq) : state.players.filter(x => x.t === a.t), true);
    } else if (c === 'spot-clear') {
      SPOT.clear();
      renderSpot();
    } else if (c === 'down') (jump(nd - 2500), (state.selected = a));
    else if (c === 'dead') (jump(nk - 3000), (state.selected = a));
    else if (c === 'kill') (jump(kb - 2500), (state.selected = a));
    else if (c === 'path') u.path = !u.path;
    else if (c === 'name') u.noname = !u.noname;
    else if (c === 'note') {
      NOTES.push({ t: Math.round(state.time), text: dn(a) + ': ' });
      NOTES.sort((x, y) => x.t - y.t);
      saveNotes();
      state.tab = 'notes';
      renderTab();
      setTimeout(() => {
        const i = $('#notetext');
        if (i) i.focus();
      }, 50);
    } else if (c === 'fx-sel') {
      state.selected = a;
      $('#shots').value = 'sel';
    } else if (c === 'fx-party') {
      state.selected = a;
      $('#shots').value = 'party';
    } else if (c === 'cmd') {
      state.manualCommander = state.manualCommander === a ? null : a;
      analyze();
    }
    drawn.roster = drawn.feed = '';
    draw();
  };
}

function closeCtx() {
  $('#ctx').hidden = true;
}

export function initPlayerMenu() {
  document.addEventListener(
    'pointerdown',
    e => {
      if (!$('#ctx').hidden && !e.target.closest('#ctx')) closeCtx();
    },
    true,
  );
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeCtx();
  });
  document.querySelector('aside').addEventListener('contextmenu', e => {
    const r = e.target.closest('tr.p[data-id]');
    if (!r) return;
    e.preventDefault();
    openCtx(state.agents[+r.dataset.id], e.clientX, e.clientY);
  });
}
