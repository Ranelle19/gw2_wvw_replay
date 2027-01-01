// Log folder browser.
import { MAPNAMES } from '../constants.js';
import { mergeFile } from '../fight/merge.js';
import { fightStats, withLog } from '../fight/stats.js';
import { addToEvening } from './evening.js';
import { readLog } from './open.js';
import { state } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { compareWith } from '../ui/compare-tab.js';
import { $, esc } from '../util/dom.js';
import { fmt } from '../util/format.js';

let FOLDER = [];

function openFolder(files) {
  FOLDER = [...files]
    .filter(f => /\.(zevtc|evtc)$/i.test(f.name))
    .map(f => {
      const m = f.name.match(/(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/);
      return {
        f,
        when: m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : new Date(f.lastModified),
        dir: (f.webkitRelativePath || '').split('/').slice(-2, -1)[0] || '',
        st: null,
      };
    })
    .sort((a, b) => b.when - a.when);
  renderFolder();
  $('#browser').hidden = false;
  $('#drop').style.display = 'none';
}

function renderFolder() {
  const q = (($('#bq') && $('#bq').value) || '').toLowerCase();
  const L = FOLDER.filter(
    r => !q || (r.f.name + ' ' + r.dir + ' ' + (r.st ? r.st.mapName : '')).toLowerCase().includes(q),
  );
  $('#blist').innerHTML =
    L.slice(0, 400)
      .map((r, i) => {
        const s = r.st;
        const k = FOLDER.indexOf(r);
        return `<tr><td>${r.when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td><td>${esc(r.dir)}</td><td class="n">${(r.f.size / 1e6).toFixed(1)} MB</td>
      <td>${s ? (s.err ? `<span class="note">${esc(s.err)}</span>` : `${esc(s.mapName)} · ${fmt(s.dur)} · ${s.squad} vs ${s.enemies} · <b style="color:var(--us)">${s.kills}</b>/<b style="color:var(--ea)">${s.deaths}</b>`) : '<span class="note">not scanned</span>'}</td>
      <td class="n"><button class="sm" data-open="${k}">Open</button>${state.fight ? ` <button class="sm" data-cmp="${k}">Compare</button> <button class="sm" data-merge="${k}">Merge</button>` : ''}</td></tr>`;
      })
      .join('') || '<tr><td colspan="5" class="note">No arcdps logs in this folder.</td></tr>';
  $('#bcount').textContent = `${FOLDER.length} logs${L.length !== FOLDER.length ? `, ${L.length} shown` : ''}`;
}

async function scanFolder() {
  const btn = $('#bscan');
  btn.disabled = true;
  let n = 0;
  for (const r of FOLDER) {
    if (r.st) continue;
    if ($('#browser').hidden) break;
    try {
      const Dx = await readLog(r.f);
      const s = withLog(Dx, () => {
        const st = fightStats();
        return st;
      });
      s.mapName = MAPNAMES[Dx.mapid] || 'Map ' + Dx.mapid;
      r.st = s;
    } catch (e) {
      r.st = { err: 'unreadable: ' + e.message };
    }
    n++;
    btn.textContent = `Scanning… ${n}`;
    if (n % 3 === 0) renderFolder();
    await new Promise(res => setTimeout(res, 0));
  }
  btn.disabled = false;
  btn.textContent = 'Scan details';
  renderFolder();
}

export function initFolder() {
  $('#dir').onchange = e => {
    if (e.target.files.length) openFolder(e.target.files);
  };
  $('#openDir').onclick = () => {
    if (FOLDER.length) {
      renderFolder();
      $('#browser').hidden = false;
    } else $('#dir').click();
  };
  $('#bclose').onclick = () => {
    $('#browser').hidden = true;
    if (!state.fight) $('#drop').style.display = 'grid';
  };
  $('#bq').oninput = () => renderFolder();
  $('#bscan').onclick = () => scanFolder();
  $('#badd').onclick = async () => {
    const q = ($('#bq').value || '').toLowerCase();
    const L = FOLDER.filter(
      r => !q || (r.f.name + ' ' + r.dir + ' ' + (r.st ? r.st.mapName : '')).toLowerCase().includes(q),
    );
    if (!L.length) {
      alertBox('No logs in the list.');
      return;
    }
    if (
      L.length > 40 &&
      !confirm(`Add ${L.length} logs? Type a date in the filter (e.g. 20261201) to pick one evening.`)
    ) {
      return;
    }
    $('#browser').hidden = true;
    await addToEvening(
      L.map(r => r.f),
      'first',
    );
  };
  $('#blist').addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.open) {
      $('#browser').hidden = true;
      addToEvening([FOLDER[+b.dataset.open].f], 'last');
    } else if (b.dataset.cmp) {
      $('#browser').hidden = true;
      await compareWith(FOLDER[+b.dataset.cmp].f);
    } else if (b.dataset.merge) {
      $('#browser').hidden = true;
      await mergeFile(FOLDER[+b.dataset.merge].f);
    }
  });
}
