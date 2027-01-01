// Totals over all fights of the evening.
import { COLORS } from '../constants.js';
import { readReplay } from '../core/replay-file.js';
import { buildScore } from '../fight/score.js';
import { withLog } from '../fight/stats.js';
import { mapLabel } from '../map/map-info.js';
import { dn } from '../render/tokens.js';
import { drawn, state } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { $, esc } from '../util/dom.js';
import { fmt, fmtN } from '../util/format.js';

async function eveningData() {
  const keep = state.score;
  try {
    for (let i = 0; i < state.evening.length; i++) {
      const e = state.evening[i];
      if (e.sum) continue;
      $('#esumBody').innerHTML = `<p class="note">Reading fight ${i + 1} of ${state.evening.length}…</p>`;
      await new Promise(r => setTimeout(r, 0));
      let Dx;
      try {
        Dx = await readReplay(e.ab.slice(0));
        Dx.file = e.name;
      } catch (x) {
        e.sum = { err: true };
        continue;
      }
      e.sum = withLog(Dx, () => {
        buildScore();
        const sc = state.score.map(s => ({
          k: s.k,
          vu: state.teams[s.vic] === 'us',
          by: s.by == null ? null : state.teams[s.by] === 'us' ? 'us' : 'en',
          who: s.who && s.who.sq ? dn(s.who) : null,
        }));
        return {
          dur: state.fight.dur,
          map: state.fight.mapid,
          sc,
          pl: state.players
            .filter(a => a.sq)
            .map(a => ({
              n: dn(a),
              sp: a.sp,
              dmg: a.dmg || 0,
              st: a.strips || 0,
              cl: a.cleanses || 0,
              dn: a.downs || 0,
              de: a.deaths || 0,
            })),
        };
      });
    }
  } finally {
    state.score = keep;
    drawn.score = '';
  }
  const S = { us: { d: 0, k: 0, ld: 0, lk: 0 }, en: { d: 0, k: 0 }, unk: 0 };
  const ppl = new Map();
  let dur = 0;
  let n = 0;
  const maps = new Map();
  const pp = nm => {
    let p = ppl.get(nm);
    if (!p) ppl.set(nm, (p = { n: nm, f: 0, dmg: 0, kl: 0, dn: 0, downed: 0, deaths: 0, st: 0, cl: 0, sp: {} }));
    return p;
  };
  for (const e of state.evening) {
    const s = e.sum;
    if (!s || s.err) continue;
    n++;
    dur += s.dur;
    maps.set(mapLabel(s.map), (maps.get(mapLabel(s.map)) || 0) + 1);
    for (const x of s.sc) {
      if (x.vu) {
        x.k === 'd' ? S.us.ld++ : S.us.lk++;
      }
      if (x.by === null) {
        S.unk++;
        continue;
      }
      const t = S[x.by];
      x.k === 'd' ? t.d++ : t.k++;
      if (x.by === 'us' && x.who) {
        const p = pp(x.who);
        x.k === 'd' ? p.dn++ : p.kl++;
      }
    }
    for (const a of s.pl) {
      const p = pp(a.n);
      p.f++;
      p.dmg += a.dmg;
      p.st += a.st;
      p.cl += a.cl;
      p.downed += a.dn;
      p.deaths += a.de;
      p.sp[a.sp] = (p.sp[a.sp] || 0) + 1;
    }
  }
  for (const p of ppl.values()) {
    p.spec = Object.entries(p.sp)
      .sort((a, b) => b[1] - a[1])
      .map(x => x[0])
      .join(' / ');
  }
  return {
    n,
    dur,
    maps: [...maps].map(([m, c]) => (c > 1 ? `${m} ×${c}` : m)),
    S,
    ppl: [...ppl.values()].filter(p => p.f),
  };
}

let summary = null;

let esumSort = 'dmg';

const ESCOLS = [
  ['n', 'Player'],
  ['f', 'Fights'],
  ['dmg', 'Damage'],
  ['kl', 'Kills'],
  ['dn', 'Downs'],
  ['downed', 'Downed'],
  ['deaths', 'Deaths'],
  ['st', 'Strips'],
  ['cl', 'Cleanses'],
];

function renderEsum() {
  const X = summary;
  if (!X) return;
  const S = X.S;
  const L = X.ppl
    .slice()
    .sort((a, b) => (esumSort === 'n' ? a.n.localeCompare(b.n) : b[esumSort] - a[esumSort] || b.dmg - a.dmg));
  const tile = (v, l, c) => `<div class="kpi"><b${c ? ` style="color:${c}"` : ''}>${v}</b><span>${l}</span></div>`;
  $('#esumBody').innerHTML =
    `<div class="kpis" style="margin:4px 0 10px">${tile(X.n, 'fights')}${tile(fmt(X.dur), 'fight time')}${tile(S.us.k, 'kills by your side', COLORS.us)}${tile(S.us.lk, 'your side died', COLORS.ea)}${tile(S.us.d, 'downs by your side')}${tile(S.us.ld, 'your side downed')}${tile(S.us.lk ? (S.us.k / S.us.lk).toFixed(2) : S.us.k, 'kill / death')}</div>` +
    `<p class="note" style="margin:0 0 8px">${esc(X.maps.join(' · '))}${S.unk ? ` · ${S.unk} downs/kills between other sides are not counted (not in the logs)` : ''}</p>` +
    `<div style="max-height:52vh;overflow:auto"><table class="tight evt esumt"><thead><tr>${ESCOLS.map(([k, l]) => `<th class="${k === 'n' ? '' : 'n'}${k === esumSort ? ' on' : ''}" data-k="${k}">${l}${k === esumSort ? ' ▾' : ''}</th>`).join('')}</tr></thead><tbody>` +
    L.map(
      p =>
        `<tr><td><b>${esc(p.n)}</b> <span class="note">${esc(p.spec)}</span></td><td class="n">${p.f}</td><td class="n">${fmtN(p.dmg)}</td><td class="n">${p.kl}</td><td class="n">${p.dn}</td><td class="n">${p.downed}</td><td class="n">${p.deaths}</td><td class="n">${p.st}</td><td class="n">${p.cl}</td></tr>`,
    ).join('') +
    '</tbody></table></div>' +
    `<p class="note" style="margin:8px 0 0">Kills and downs per player go to whoever did the most damage just before; damage, strips and cleanses are what the logs recorded for your squad.</p>`;
}

async function openEsum() {
  if (!state.evening.length) {
    alertBox('Open some logs first: the summary adds up every fight in the list.');
    return;
  }
  $('#evep').hidden = true;
  $('#esum').hidden = false;
  $('#esumBody').innerHTML = '<p class="note">Reading the fights…</p>';
  try {
    summary = await eveningData();
    renderEsum();
  } catch (e) {
    $('#esumBody').innerHTML = '<p class="note">Could not build the summary: ' + esc(e.message || String(e)) + '</p>';
  }
}

function esumText() {
  const X = summary;
  if (!X) return '';
  const S = X.S;
  const top = (k, n = 3) =>
    X.ppl
      .slice()
      .sort((a, b) => b[k] - a[k])
      .slice(0, n)
      .filter(p => p[k] > 0)
      .map(p => `${p.n} ${k === 'dmg' ? fmtN(p.dmg) : p[k]}`)
      .join(', ');
  return [
    `**WvW evening** · ${X.n} fights · ${fmt(X.dur)} · ${X.maps.join(', ')}`,
    `Kills ${S.us.k} · Deaths ${S.us.lk} · Downs ${S.us.d} / downed ${S.us.ld}`,
    `Damage: ${top('dmg')}`,
    `Kills: ${top('kl')}`,
    `Strips: ${top('st')}`,
    `Cleanses: ${top('cl')}`,
    '— GW2 WvW Replay by Ranelle',
  ].join('\n');
}

export function initEveningSummary() {
  $('#evsum').onclick = () => openEsum();
  $('#esumClose').onclick = () => ($('#esum').hidden = true);
  $('#esum').addEventListener('click', e => {
    if (e.target.id === 'esum') $('#esum').hidden = true;
    const th = e.target.closest('th[data-k]');
    if (th) {
      esumSort = th.dataset.k;
      renderEsum();
    }
  });
  $('#esumCopy').onclick = async () => {
    const t = esumText();
    if (!t) return;
    try {
      await navigator.clipboard.writeText(t);
      alertBox('Summary copied: paste it in Discord.');
    } catch (e) {
      prompt('Copy this summary:', t);
    }
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#esum').hidden) {
      $('#esum').hidden = true;
      e.preventDefault();
    }
  });
}
