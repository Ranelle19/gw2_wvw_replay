// Phases tab.
import { state } from '../state.js';
import { $ } from '../util/dom.js';
import { fmt, fmtD, fmtN } from '../util/format.js';

export function renderPhases() {
  $('#pane-phases').innerHTML =
    `<p class="lab">Fight phases</p><p class="note" style="margin-top:0">The fight split into pushes wherever damage stopped for more than 6 seconds.</p>` +
    (state.analysis.phases
      .map(
        p => `<div class="card"><div class="row" style="justify-content:space-between"><b>Push ${p.n} · ${fmt(p.t0)}–${fmt(p.t1)}</b><button class="sm" data-jump="${p.t0}">Watch</button></div>
   <table class="tight"><tbody>
   <tr><td>Damage dealt / taken</td><td class="n">${fmtN(p.sd)} / ${fmtN(p.ed)}</td></tr>
   <tr><td>Enemy downs / kills</td><td class="n">${p.eDowns} / ${p.eDeaths}</td></tr>
   <tr><td>Squad downs / deaths</td><td class="n">${p.sDowns} / ${p.sDeaths}</td></tr>
   <tr><td>Strips / cleanses</td><td class="n">${p.strips} / ${p.cleanses}</td></tr>
   <tr><td>Blob spread / tag distance</td><td class="n">${fmtD(p.coh)} / ${fmtD(p.tag)}</td></tr></tbody></table></div>`,
      )
      .join('') || '<p class="note">No clear pushes found.</p>');
}
