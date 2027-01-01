// Boons tab.
import { PROF_COLORS } from '../constants.js';
import { BN } from '../core/game-data.js';
import { SPOT } from '../render/spotlight.js';
import { state } from '../state.js';
import { $, esc } from '../util/dom.js';
import { avg, fmt, fmtD, pct } from '../util/format.js';

export function renderBoons() {
  const sq = state.players.filter(a => a.sq).sort((a, b) => (b.up[1122] || 0) - (a.up[1122] || 0));
  const ids = [1122, 743, 26980, 1187, 30328, 717];
  const cell = v => `<td class="n" style="background:rgba(63,208,192,${(v * 0.45).toFixed(2)})">${pct(v)}</td>`;
  const sqAvg = id => avg(sq.map(a => a.up[id]));
  const nd = state.analysis.downs.length;
  const nos = state.analysis.downs.filter(d => !d.stab).length;
  $('#pane-boons').innerHTML = `<p class="lab">Boon uptime (your squad)</p>
   <div class="kpis" style="margin:4px 0 10px">${ids
     .slice(0, 3)
     .map(
       id => `<div class="kpi"><b style="color:${BN[id][1]}">${pct(sqAvg(id) || 0)}</b><span>${BN[id][0]}</span></div>`,
     )
     .join('')}<div class="kpi"><b>${nos}/${nd}</b><span>downs without stab</span></div></div>
   <div class="scroll"><table class="tight"><thead><tr><th>Player</th>${ids.map(id => `<th class="n" title="${BN[id][0]}" style="color:${BN[id][1]}">${BN[id][0].slice(0, 4)}</th>`).join('')}<th class="n" style="color:${BN[740][1]}">Might</th></tr></thead>
   <tbody>${sq.map(a => `<tr class="p${SPOT.has(a) ? ' spot' : ''}" data-id="${a.id}"><td><span class="dot" style="background:${PROF_COLORS[a.pr]}"></span><span class="nm">${esc(a.n)}</span></td>${ids.map(id => cell(a.up[id] || 0)).join('')}<td class="n">${(a.up[740] || 0).toFixed(1)}</td></tr>`).join('')}</tbody></table></div>
   <p class="note">Share of time alive with the boon. Might = average stacks.</p>
   <p class="lab" style="margin-top:14px">Squad downs</p>
   <table class="tight"><thead><tr><th>Time</th><th>Player</th><th class="n">Stab</th><th class="n">Tag dist</th></tr></thead><tbody>${state.analysis.downs.map(d => `<tr class="j" data-t="${d.t}"><td>${fmt(d.t)}</td><td><span class="nm">${esc(d.a.n)}</span></td><td class="n" style="color:${d.stab ? '' : 'var(--ea)'}">${d.stab ? d.stab + ' stacks' : 'none'}</td><td class="n">${fmtD(d.tag)}</td></tr>`).join('') || '<tr><td colspan="4" class="note">No squad downs.</td></tr>'}</tbody></table>
   <p class="note">${state.analysis.stabStrips.length} stability stacks were stripped off your squad by enemies.</p>`;
}
