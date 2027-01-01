// Objectives list in the Live tab.
import { COLORS } from '../constants.js';
import { objName, ownerAt, wvwColour, wvwName } from '../map/objectives.js';
import { state } from '../state.js';
import { $, esc } from '../util/dom.js';
import { fmt } from '../util/format.js';

export function renderObjectives() {
  const el = $('#objlist');
  if (!el) return;
  if (!state.objectives.length || !state.fight.objStat.length) {
    el.innerHTML = '<p class="note">No objective data for this map.</p>';
    return;
  }
  const rows = state.objectives
    .filter(o => o.id != null && o.k !== 'Spawn')
    .sort((a, b) => (({ Keep: 0, Tower: 1, Camp: 2 })[a.k] ?? 3) - ({ Keep: 0, Tower: 1, Camp: 2 }[b.k] ?? 3));
  el.innerHTML = `<table class="tight"><tbody>${rows
    .map(o => {
      const ow = ownerAt(o.id, state.time);
      return `<tr><td><span class="dot" style="background:${ow != null ? wvwColour(ow) || COLORS.mute : COLORS.mute};border-radius:2px"></span>${esc(o.n)}</td><td class="note" style="margin:0">${esc(o.k)}</td><td class="n">${ow != null ? esc(wvwName(ow)) : '–'}${ow === state.fight.squadTeam ? ' (you)' : ''}</td></tr>`;
    })
    .join('')}</tbody></table>
   ${state.fight.caps.length ? `<p class="lab" style="margin-top:10px;font-size:15px">Captures in this fight</p><table class="tight"><tbody>${state.fight.caps.map(c => `<tr class="j" data-t="${c.t + 3000}"><td>${fmt(c.t)}</td><td>${esc(objName(c.id))}</td><td class="n"><span style="color:${wvwColour(c.from) || COLORS.mute}">${esc(wvwName(c.from))}</span> → <b style="color:${wvwColour(c.to) || COLORS.ink}">${esc(wvwName(c.to))}</b></td></tr>`).join('')}</tbody></table>` : '<p class="note">No objective changed hands during this fight.</p>'}`;
}
