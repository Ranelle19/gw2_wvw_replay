// Compare tab.
import { mergeFile } from '../fight/merge.js';
import { fightStats, withLog } from '../fight/stats.js';
import { readLog } from '../logs/open.js';
import { state } from '../state.js';
import { alertBox } from './alert.js';
import { renderTab } from './tabs.js';
import { $, esc } from '../util/dom.js';
import { fmt, fmtD, fmtN, pct } from '../util/format.js';

export function renderCompare() {
  const me = fightStats();
  const rows = [
    ['Duration', s => fmt(s.dur), 'dur', 0],
    ['Squad size', s => s.squad, 'squad', 0],
    ['Enemies seen', s => s.enemies, 'enemies', 0],
    ['Enemy kills', s => s.kills, 'kills', 1],
    ['Squad deaths', s => s.deaths, 'deaths', -1],
    ['Kill/death ratio', s => s.kdr.toFixed(2), 'kdr', 1],
    ['Enemy downs', s => s.edowns, 'edowns', 1],
    ['Squad downs', s => s.sdowns, 'sdowns', -1],
    ['Damage dealt', s => fmtN(s.dealt), 'dealt', 1],
    ['Damage taken', s => fmtN(s.taken), 'taken', -1],
    ['Squad DPS', s => fmtN(Math.round(s.dps)), 'dps', 1],
    ['Strips', s => s.strips, 'strips', 1],
    ['Cleanses', s => s.cleanses, 'cleanses', 1],
    ['Stability uptime', s => pct(s.stab || 0), 'stab', 1],
    ['Aegis uptime', s => pct(s.aegis || 0), 'aegis', 1],
    ['Resistance uptime', s => pct(s.resist || 0), 'resist', 1],
    ['Downs without stab', s => s.nostab, 'nostab', -1],
    ['Blob spread', s => fmtD(s.coh), 'coh', -1],
    ['Distance to tag', s => fmtD(s.tag), 'tag', -1],
    ['Spikes', s => s.spikes, 'spikes', 1],
  ];
  const col = r => {
    if (!state.compare || !r[3]) return '';
    const a = me[r[2]];
    const b = state.compare[r[2]];
    if (a == null || b == null || a === b) return '';
    return a > b === r[3] > 0 ? 'color:var(--us)' : 'color:var(--ea)';
  };
  $('#pane-compare').innerHTML = `<p class="lab">Compare fights</p>
   <p class="note" style="margin-top:0">Load a second log to compare it with this one. Green means this fight did better.</p>
   <div class="row" style="margin:8px 0"><label class="fbtn" style="margin:0">Choose log to compare<input type="file" id="cmpfile" accept=".zevtc,.evtc,.zip,.gz,.json"></label>${state.compare ? '<button class="sm" id="cmpclear">Clear</button>' : ''}</div>
   <table class="tight"><thead><tr><th></th><th class="n">This fight</th><th class="n" title="${esc(state.compare ? state.compare.file : '')}">${state.compare ? 'Other fight' : '–'}</th></tr></thead>
   <tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="n" style="${col(r)}">${r[1](me)}</td><td class="n">${state.compare ? r[1](state.compare) : ''}</td></tr>`).join('')}</tbody></table>
   ${state.compare ? `<p class="note">Other fight: ${esc(state.compare.file)}</p>` : ''}
   <p class="lab" style="margin-top:16px">Merge logs from the same fight</p>
   <p class="note" style="margin-top:0">If other squad members recorded this fight too, add their logs. Players their game saw but yours didn't are filled in, so you get a fuller picture of the enemy.</p>
   <label class="fbtn">Add a log to merge<input type="file" id="mergefile" accept=".zevtc,.evtc,.zip,.gz,.json" multiple></label><p class="note" id="mergenote">${state.fight.merged ? esc(state.fight.merged) : ''}</p>`;
  $('#cmpfile').onchange = async e => {
    const f = e.target.files[0];
    if (f) await compareWith(f);
  };
  if ($('#cmpclear')) {
    $('#cmpclear').onclick = () => {
      state.compare = null;
      renderCompare();
    };
  }
  $('#mergefile').onchange = async e => {
    for (const f of e.target.files) await mergeFile(f);
  };
}

export async function compareWith(f) {
  try {
    alertBox('Reading ' + f.name + '…');
    const Dx = await readLog(f);
    state.compare = withLog(Dx, fightStats);
    state.tab = 'compare';
    renderTab();
  } catch (e) {
    alertBox('Could not read ' + f.name + ': ' + e.message);
  }
}
