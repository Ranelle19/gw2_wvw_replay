// Notes and bookmarks.
import { draw } from '../render/draw.js';
import { state } from '../state.js';
import { alertBox } from './alert.js';
import { $, esc } from '../util/dom.js';
import { fmt } from '../util/format.js';

export const NOTES = [];

const noteKey = () => (state.fight ? 'gw2replay-notes:' + state.fight.file + ':' + state.fight.dur : '');

export function loadNotes() {
  try {
    window.NOTES = JSON.parse(localStorage.getItem(noteKey()) || '[]');
  } catch (e) {
    window.NOTES = [];
  }
}

export function saveNotes() {
  try {
    localStorage.setItem(noteKey(), JSON.stringify(NOTES));
  } catch (e) {}
}

export function renderNotes() {
  $('#pane-notes').innerHTML =
    `<p class="lab">Notes</p><p class="note" style="margin-top:0">Pin moments of this fight. Notes are saved in this browser for this log file and shown as pink flags on the timeline.</p>
   <form id="noteform" class="row" style="margin:8px 0"><input id="notetext" placeholder="e.g. bad push into their bomb" style="flex:1;min-width:0;font-size:16px;min-height:38px;padding:0 10px;border-radius:7px;border:1px solid var(--line);background:var(--bg);color:var(--ink)"><button>Add at ${fmt(state.time)}</button></form>
   <table class="tight"><tbody>${NOTES.map((n, i) => `<tr class="j" data-t="${n.t + 3000}"><td style="width:58px">${fmt(n.t)}</td><td style="white-space:normal">${esc(n.text)}</td><td class="n"><button class="sm" data-del="${i}" aria-label="Delete note">✕</button></td></tr>`).join('') || '<tr><td class="note">No notes yet.</td></tr>'}</tbody></table>
   <div class="row" style="margin-top:10px"><button class="sm" id="notecopy">Copy as text</button><button class="sm" id="noteexp">Save notes file</button><label class="fbtn" style="margin:0">Load notes file<input type="file" id="noteimp" accept=".json"></label></div>`;
  $('#noteform').onsubmit = e => {
    e.preventDefault();
    const v = $('#notetext').value.trim();
    if (!v) return;
    NOTES.push({ t: Math.round(state.time), text: v });
    NOTES.sort((a, b) => a.t - b.t);
    saveNotes();
    renderNotes();
    draw();
  };
  $('#pane-notes')
    .querySelectorAll('[data-del]')
    .forEach(
      b =>
        (b.onclick = e => {
          e.stopPropagation();
          NOTES.splice(+b.dataset.del, 1);
          saveNotes();
          renderNotes();
          draw();
        }),
    );
  $('#notecopy').onclick = async () => {
    const txt =
      `${state.fight.file} (${state.map ? state.map.name : 'map ' + state.fight.mapid})\n` +
      NOTES.map(n => `${fmt(n.t)}  ${n.text}`).join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      alertBox('Notes copied.');
    } catch (e) {
      alertBox('Copy failed: your browser blocked clipboard access.');
    }
  };
  $('#noteexp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ file: state.fight.file, notes: NOTES }, null, 1)], { type: 'application/json' }),
    );
    a.download = state.fight.file.replace(/\.z?evtc$/i, '') + '-notes.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 1000);
  };
  $('#noteimp').onchange = async e => {
    try {
      const j = JSON.parse(await e.target.files[0].text());
      const L = Array.isArray(j) ? j : j.notes;
      for (const n of L) if (typeof n.t === 'number' && n.text) NOTES.push({ t: n.t, text: String(n.text) });
      NOTES.sort((a, b) => a.t - b.t);
      saveNotes();
      renderNotes();
      draw();
    } catch (err) {
      alertBox('That is not a notes file.');
    }
  };
}
