// Commander pressure readout and the labels people give it.
import { PRESS, pressSeries, pressureAt } from '../fight/pressure.js';
import { jump } from '../playback/player.js';
import { draw } from '../render/draw.js';
import { focusCol } from '../render/overlays2d.js';
import { dn } from '../render/tokens.js';
import { drawn, opt, state } from '../state.js';
import { alertBox } from './alert.js';
import { plabRows, pressSendOpen } from './pressure-send.js';
import { WNVER } from './whats-new.js';
import { $, esc, saveSetting } from '../util/dom.js';
import { fmt } from '../util/format.js';

export function setPress(on) {
  opt.press = !!on;
  saveSetting('gw2r_press', on ? '1' : '0');
  const cb = $('#pressOn');
  if (cb) cb.checked = !!on;
  drawn.pressure = -1;
  renderPress();
  draw();
}

// hand-made labels, kept in this browser until exported
const PLAB_K = 'gw2r_plab';

export function plabAll() {
  try {
    return JSON.parse(localStorage.getItem(PLAB_K) || '{}') || {};
  } catch (e) {
    return {};
  }
}

function plabKey() {
  return (state.fight.file || 'fight') + '|' + Math.round(state.fight.dur / 1000);
}

function plabLog() {
  return plabAll()[plabKey()] || {};
}

function plabSet(t, l, r) {
  const A = plabAll();
  const k = plabKey();
  const L = A[k] || (A[k] = {});
  if (l == null) delete L[t];
  else {
    L[t] = {
      l,
      cmd: dn(r.c),
      manual: !!r.manual,
      map: state.fight.mapid,
      m: {
        ratio: r.ratio,
        tsec: r.tsec,
        peers: r.peers,
        tag: r.tag,
        peerMed: r.peers ? r.base * r.tsec : null,
        def: r.tagDef,
        atk: r.tagAtk,
        peerAtk: r.baseAtk,
        cast: r.tagA,
        peerCast: r.baseA,
        mis: r.tagM,
        peerMis: r.baseM,
        single: r.tagSingle,
        down: r.tagDownN,
        dmgShare: r.dmgShare,
      },
    };
  }
  if (!Object.keys(L).length) delete A[k];
  saveSetting(PLAB_K, JSON.stringify(A));
}

function plabTotal() {
  return Object.values(plabAll()).reduce((s, x) => s + Object.keys(x).length, 0);
}

function pressNext() {
  const S = pressSeries();
  if (!S) return;
  const done = Object.keys(plabLog()).map(Number);
  const c = [];
  for (let s = 5; s < S.r.length; s++) {
    const v = S.r[s];
    if (isNaN(v)) continue;
    const t = s * 1000;
    if (done.some(x => Math.abs(x - t) < 5000)) continue;
    c.push([t, v]);
  }
  if (!c.length) {
    alertBox(
      done.length
        ? 'Every fighting moment of this fight is marked. Load another log, or export your labels.'
        : 'Nothing to mark in this fight: your squad\'s tag was never in a fight with enough squadmates nearby to compare. You can pick a player with "Set as commander" and try again.',
    );
    return;
  }
  c.sort((a, b) => b[1] - a[1]);
  const k = done.length % 3;
  const pick = k === 0 ? c[0] : k === 1 ? c[Math.floor(c.length / 2)] : c[c.length - 1];
  state.playing = false;
  $('#play').textContent = '▶ Play';
  jump(pick[0]);
  drawn.pressure = -1;
  renderPress();
}

function pressExport() {
  const rows = plabRows('all');
  const blob = new Blob(
    [JSON.stringify({ made: new Date().toISOString(), version: WNVER, settings: PRESS, labels: rows }, null, 1)],
    { type: 'application/json' },
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'commander-pressure-labels.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1500);
  alertBox(
    `Saved commander-pressure-labels.json with ${rows.length} marked moment${rows.length === 1 ? '' : 's'}. Send it to Ranelle so the alert level can be tuned.`,
  );
}

function plabBar(r) {
  const key = Math.round(state.time / 500) * 500;
  const cur = plabLog()[key];
  const n = Object.keys(plabLog()).length;
  const tot = plabTotal();
  const lb = (v, t, c) =>
    `<button class="sm" data-plab="${v}" style="${cur && cur.l === v ? `background:${c};color:#111;border-color:${c}` : ''}">${t}</button>`;
  return `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #ffffff1a"><div class="note" style="margin:0 0 5px"><b>Your call:</b> did the enemy go for the tag in these 5 s? Watch the clip, then mark it. <span style="opacity:.75">(${n} marked in this fight · ${tot} in total)</span></div>
    <div class="row" style="gap:6px;flex-wrap:wrap">${r ? lb('y', '🎯 Focused', '#ff7b72') + lb('n', 'Not focused', '#7bd88f') + lb('u', 'Not sure', '#c9ccd1') : ''}<button class="sm" data-pnext title="Jump to a fight moment you haven't marked yet (mixes high, middle and low numbers)">Next moment ▸</button>${tot || plabRows('pending').length ? `<button class="sm" data-psend style="background:#f2c14e;color:#1b1400;border-color:#f2c14e;font-weight:700" title="Send your marks to Ranelle so the alert level can be tuned">Send labels${plabRows('pending').length ? ` (${plabRows('pending').length} new)` : ''}</button>` : ''}<button class="sm" data-pexp ${tot ? '' : 'disabled'} title="Download all your marks as a file">Export</button></div></div>`;
}

export function renderPress() {
  const el = $('#cpress');
  if (!el || !state.fight) return;
  drawn.pressure = Math.floor(state.time / 250);
  if (!opt.press) {
    el.innerHTML = `<div class="card"><b>Commander pressure</b> <span class="wip" title="Work in progress: a test feature. The numbers and thresholds can still change. Feedback welcome!">WIP · Test</span><div class="note" style="margin:4px 0 6px">A test feature that checks whether the enemy goes for your tag, compared with squadmates standing just as close. It also adds a pill under the tag and marks on the timeline. You can switch it off again in Layers.</div><button class="sm" data-pon>Turn it on</button></div>`;
    return;
  }
  const r = pressureAt(Math.round(state.time / 500) * 500);
  const f = n => n.toFixed(n < 10 ? 1 : 0);
  if (r.none) {
    el.innerHTML = `<div class="card"><b>Commander pressure</b> <span class="wip" title="Work in progress: a test feature. The numbers and thresholds can still change. Feedback welcome!">WIP · Test</span><div class="note">No commander tag was logged at this moment${r.main ? (r.main.sq ? ` (the log's main commander, ${esc(dn(r.main))}, had no tag up here)` : `. The only tag in this log belongs to ${esc(dn(r.main))}, an allied commander outside your squad`) : ''}. To check someone anyway, right-click them and pick "Set as commander"; the card then marks it as a manual tag.</div>${plabBar(null)}</div>`;
    return;
  }
  const head = `<div class="row" style="justify-content:space-between"><b>Commander pressure · ${fmt(r.t0)}–${fmt(r.t1)}</b> <span class="wip" title="Work in progress: a test feature. The numbers and thresholds can still change. Feedback welcome!">WIP · Test</span><span class="note">${esc(dn(r.c))}${r.manual ? ' <b title="Set by hand with “Set as commander”">(manual tag)</b>' : ''}</span></div>`;
  if (!r.engaged) {
    el.innerHTML = `<div class="card">${head}<div class="note">Tag not in a fight in these 5 s (no enemy within ${PRESS.gate} range).${r.tagDownN ? ` ${r.tagDownN} strikes while downed.` : ''}</div>${plabBar(null)}</div>`;
    return;
  }
  const big =
    r.ratio != null
      ? `<div style="font:800 26px Bahnschrift,'Arial Narrow',sans-serif;color:${focusCol(r.ratio)}">${r.ratio.toFixed(1)}×</div><div class="note" style="margin-top:-2px">strikes on the tag vs ${r.peers} squadmates at the same distance from these enemies</div>`
      : `<div style="font:800 17px Bahnschrift,'Arial Narrow',sans-serif;color:var(--mute)">No comparable front-liners</div><div class="note">Only ${r.peers} squadmate${r.peers === 1 ? ' was' : 's were'} as close to these enemies, so there is no fair comparison: raw counts below.</div>`;
  const row = (k, a, b) => `<tr><td>${k}</td><td class="n"><b>${a}</b></td><td class="n">${b}</td></tr>`;
  el.innerHTML = `<div class="card">${head}${big}
    <table class="t" style="margin-top:6px"><thead><tr><th></th><th class="n">tag</th><th class="n" title="Median of the comparable squadmates">peers</th></tr></thead><tbody>
    ${row('Strikes', `${r.tag}`, r.peers ? f(r.base * r.tsec) : '–')}
    ${row('· blocked / evaded', r.tagDef, '')}
    ${row('Enemies attacking', r.tagAtk, r.peers ? f(r.baseAtk) : '–')}
    ${row('Skills aimed (cast)', r.tagA, r.peers ? f(r.baseA) : '–')}
    ${row('Missiles aimed', r.tagM, r.peers ? f(r.baseM) : '–')}
    ${row('<span title="No other squad member got a contact from the same enemy and skill within 0.3 s either side">Single observed recipient</span>', r.tagSingle, '')}
    ${r.tagDownN ? row('Strikes while downed', r.tagDownN, '') : ''}
    ${row('Damage share (old)', r.dmgShare != null ? r.dmgShare.toFixed(1) + '×' : '–', '')}
    </tbody></table>
    <div class="note" style="margin-top:4px">Strikes = hits from an enemy player or their summon while the tag was up, including blocked, evaded, absorbed and blinded ones; condition ticks, crowd-control rows and down/kill results are not counted, and hits while downed are listed separately. Peers are squadmates within ${PRESS.band} range of the tag's distance to the nearest ${PRESS.front} enemies, counted only for the time they were there. The log records which skills and missiles were aimed at someone, but not who an enemy had selected the whole time. <b>This is a test feature:</b> the numbers are not final yet. Mark moments below and press Send labels to help tune it.</div>${plabBar(r)}</div>`;
}

export function initPressurePanel() {
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('#cpress button');
    if (!b || !state.fight) return;
    e.preventDefault();
    if (b.dataset.pon !== undefined) {
      setPress(true);
      return;
    }
    if (b.dataset.plab) {
      const key = Math.round(state.time / 500) * 500;
      const cur = plabLog()[key];
      plabSet(key, cur && cur.l === b.dataset.plab ? null : b.dataset.plab, pressureAt(key));
      drawn.pressure = -1;
      renderPress();
      return;
    }
    if (b.dataset.pnext !== undefined) {
      pressNext();
      return;
    }
    if (b.dataset.psend !== undefined) {
      pressSendOpen();
      return;
    }
    if (b.dataset.pexp !== undefined) pressExport();
  });
}
