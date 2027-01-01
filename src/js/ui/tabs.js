// Side panel tabs.
import { analyze } from '../fight/analysis.js';
import { jump } from '../playback/player.js';
import { draw } from '../render/draw.js';
import { drawn, state } from '../state.js';
import { renderBoons } from './boons-tab.js';
import { renderCompare } from './compare-tab.js';
import { renderEffects } from './effects-tab.js';
import { renderNotes } from './notes-tab.js';
import { renderPhases } from './phases-tab.js';
import { renderSpikes } from './spikes-tab.js';

export function renderTab() {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === state.tab));
  document.querySelectorAll('.pane').forEach(p => (p.hidden = p.id !== 'pane-' + state.tab));
  if (!state.fight || !state.analysis) return;
  if (state.tab === 'boons') renderBoons();
  else if (state.tab === 'spikes') renderSpikes();
  else if (state.tab === 'phases') renderPhases();
  else if (state.tab === 'effects') renderEffects();
  else if (state.tab === 'notes') renderNotes();
  else if (state.tab === 'compare') renderCompare();
}

export function initTabs() {
  document.querySelectorAll('.tabs button').forEach(
    b =>
      (b.onclick = () => {
        state.tab = b.dataset.tab;
        renderTab();
      }),
  );
  document.querySelector('aside').addEventListener('click', e => {
    const j = e.target.closest('[data-jump]');
    if (j) {
      jump(+j.dataset.jump);
      return;
    }
    const r = e.target.closest('tr.j');
    if (r) {
      jump(+r.dataset.t - 3000);
      return;
    }
    const pr = e.target.closest('#pane-boons tr.p');
    if (pr) {
      state.selected = state.agents[+pr.dataset.id];
      drawn.roster = drawn.feed = '';
      state.tab = 'live';
      renderTab();
      draw();
    }
    if (e.target.id === 'setcmd' && state.selected) {
      state.manualCommander = state.manualCommander === state.selected ? null : state.selected;
      analyze();
      drawn.roster = '';
      renderTab();
      draw();
    }
  });
}
