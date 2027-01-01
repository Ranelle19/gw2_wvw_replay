// The fight list: several logs from one evening.
import { readReplay } from '../core/replay-file.js';
import { fightStats, withLog } from '../fight/stats.js';
import { openFile } from './open.js';
import { mapLabel } from '../map/map-info.js';
import { state } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { $, esc } from '../util/dom.js';
import { fmt } from '../util/format.js';

let eveningIndex = -1;

export function logWhen(name, f) {
  const m = /(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(name || '');
  return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : new Date((f && f.lastModified) || 0);
}

function sameBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

export async function addToEvening(files, openWhich) {
  const added = [];
  for (const f of files) {
    if (!/\.(zevtc|evtc|zip|gz|json)$/i.test(f.name)) continue;
    const ab = await f.arrayBuffer();
    let e = state.evening.find(x => x.name === f.name && sameBytes(x.ab, ab));
    if (!e) {
      e = { name: f.name, ab, when: logWhen(f.name, f), st: null };
      state.evening.push(e);
    }
    added.push(e);
  }
  state.evening.sort((a, b) => a.when - b.when);
  renderEve();
  if (openWhich && added.length) {
    const e = openWhich === 'last' ? added[added.length - 1] : added.reduce((a, b) => (a.when <= b.when ? a : b));
    await openEve(state.evening.indexOf(e));
  }
  if (state.evening.length > 1 && added.length > 1) {
    alertBox(
      `${state.evening.length} fights in this evening's list. Use Fights, ◀ ▶ or Page Up / Page Down to switch.`,
    );
  }
  scanEve();
}

export async function openEve(i) {
  const e = state.evening[i];
  if (!e) return false;
  $('#evep').hidden = true;
  const ok = await openFile(new File([e.ab], e.name), e);
  if (!ok) {
    const k = state.evening.indexOf(e);
    if (k >= 0) state.evening.splice(k, 1);
    renderEve();
    alertBox(e.name + ' is not a readable log, so it was taken out of the fight list.');
  }
  return ok;
}

let eveScanning = false;

export async function scanEve() {
  if (eveScanning) return;
  eveScanning = true;
  try {
    for (const e of state.evening) {
      if (e.st) continue;
      try {
        const Dx = await readReplay(e.ab.slice(0));
        Dx.file = e.name;
        const st = withLog(Dx, fightStats);
        e.st = { map: Dx.mapid, dur: st.dur, squad: st.squad, enemies: st.enemies, kills: st.kills, deaths: st.deaths };
      } catch (x) {
        e.st = { err: 'unreadable' };
      }
      renderEve();
      await new Promise(r => setTimeout(r, 0));
    }
  } finally {
    eveScanning = false;
  }
}

export function renderEve() {
  eveningIndex = state.openFight ? state.evening.indexOf(state.openFight) : -1;
  const n = state.evening.length;
  $('#evnav').hidden = n < 2;
  $('#evebtn').textContent = n > 1 ? `Fights ${eveningIndex + 1}/${n}` : 'Fights';
  $('#evcount').textContent = n ? `(${n})` : '';
  $('#evprev').disabled = eveningIndex <= 0;
  $('#evnext').disabled = eveningIndex < 0 || eveningIndex >= n - 1;
  const mb = (state.evening.reduce((v, e) => v + e.ab.byteLength, 0) * 1.37) / 1e6;
  $('#evsave').textContent = `Save evening as one file (~${Math.round(mb + 3)} MB)`;
  $('#evlist').innerHTML = state.evening
    .map((e, i) => {
      const s = e.st;
      return (
        `<tr data-i="${i}" class="${i === eveningIndex ? 'cur' : ''}"><td>${i + 1}</td><td>${e.when.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</td>` +
        (s
          ? s.err
            ? `<td colspan="4" class="note">${esc(e.name)} · unreadable</td>`
            : `<td>${esc(mapLabel(s.map))}</td><td class="n">${fmt(s.dur)}</td><td class="n">${s.squad} v ${s.enemies}</td><td class="n"><b style="color:var(--us)">${s.kills}</b> / <b style="color:var(--ea)">${s.deaths}</b></td>`
          : `<td colspan="4" class="note">${esc(e.name)} · reading…</td>`) +
        '</tr>'
      );
    })
    .join('');
}

export function initEvening() {
  $('#file').onchange = e => {
    const F = [...e.target.files];
    if (F.length) addToEvening(F, F.length > 1 ? 'first' : 'last');
    e.target.value = '';
  };
  $('#evadd').onchange = e => {
    const F = [...e.target.files];
    if (F.length) addToEvening(F, null);
    e.target.value = '';
  };
  $('#evebtn').onclick = () => {
    renderEve();
    $('#evep').hidden = !$('#evep').hidden;
  };
  $('#evclose').onclick = () => ($('#evep').hidden = true);
  $('#evprev').onclick = () => openEve(eveningIndex - 1);
  $('#evnext').onclick = () => openEve(eveningIndex + 1);
  $('#evlist').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-i]');
    if (tr) openEve(+tr.dataset.i);
  });
  $('#evclear').onclick = () => {
    const c = state.openFight;
    state.evening = c ? [c] : [];
    renderEve();
    alertBox('Fight list cleared; the open fight stays.');
  };
  document.addEventListener('keydown', e => {
    if (state.evening.length < 2 || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'PageDown' && eveningIndex < state.evening.length - 1) {
      openEve(eveningIndex + 1);
      e.preventDefault();
    } else if (e.key === 'PageUp' && eveningIndex > 0) {
      openEve(eveningIndex - 1);
      e.preventDefault();
    }
  });
}
