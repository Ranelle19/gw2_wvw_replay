// Live tab: roster, skill feed and the selected player.
import { PROF_COLORS, RESULT_NAMES } from '../constants.js';
import { MISS } from '../core/game-data.js';
import { cmdAt } from '../fight/analysis.js';
import { boonNow, sample } from '../fight/fight.js';
import { isUs, teamName } from '../fight/sides.js';
import { iconHTML, skName } from '../fight/skills.js';
import { cam } from '../render/camera2d.js';
import { draw } from '../render/draw.js';
import { SPOT, spotToggle } from '../render/spotlight.js';
import { barAt, dn, hpAt, srcName } from '../render/tokens.js';
import { drawn, state } from '../state.js';
import { alertBox } from './alert.js';
import { renderEffects } from './effects-tab.js';
import { renderKillFeed } from './kill-feed.js';
import { renderObjectives } from './objectives-list.js';
import { renderPress } from './pressure-panel.js';
import { renderScore } from './scoreboard.js';
import { renderHud } from './squad-frames.js';
import { $, esc } from '../util/dom.js';
import { fmt, fmtD, fmtN, pct } from '../util/format.js';

export function updPanels() {
  renderScore();
  renderKillFeed();
  renderHud();
  if (state.tab === 'spikes' && Math.floor(state.time / 250) !== drawn.pressure) renderPress();
  const fk =
    Math.floor(state.time / 200) +
    ':' +
    (state.selected ? state.selected.id : '') +
    ':' +
    $('#shots').value +
    ':' +
    state.feedFilter;
  if (fk !== drawn.feed) {
    drawn.feed = fk;
    const src = state.selected
      ? state.fight.hits.filter(
          h =>
            h.t <= state.time &&
            h.t > state.time - 15000 &&
            ((state.feedFilter !== 'in' && h.own === state.selected) ||
              (state.feedFilter !== 'out' && h.d === state.selected && h.own !== state.selected)),
        )
      : state.fight.hits.filter(
          h => h.t <= state.time && h.t > state.time - 4000 && state.teams[h.own.t] === 'us' && !MISS.has(h.r),
        );
    const cs =
      state.selected && state.feedFilter !== 'in'
        ? state.fight.casts
            .filter(c => c.s === state.selected && c.t <= state.time && c.t > state.time - 15000)
            .map(c => ({ ...c, cast: true }))
        : [];
    const L = [...src, ...cs].sort((a, b) => b.t - a.t);
    $('#feedT').textContent = state.selected ? `Skills: ${dn(state.selected)}` : 'Skill feed: your squad';
    $('#feedf').hidden = !state.selected;
    document
      .querySelectorAll('#feedf button')
      .forEach(b => b.setAttribute('aria-pressed', b.dataset.f === state.feedFilter));
    if (state.selected) {
      const w = state.fight.hits.filter(
        h => h.t <= state.time && h.t > state.time - 15000 && h.v > 0 && !MISS.has(h.r),
      );
      const dealt = w.filter(h => h.own === state.selected).reduce((v, h) => v + h.v, 0);
      const taken = w.filter(h => h.d === state.selected && h.own !== state.selected).reduce((v, h) => v + h.v, 0);
      $('#feedsum').innerHTML =
        `Last 15 s: dealt <b style="color:var(--us)">${fmtN(dealt)}</b> · taken <b style="color:var(--ea)">${fmtN(taken)}</b>`;
    } else $('#feedsum').textContent = '';
    const grp = [];
    const gi = new Map();
    for (const h of L) {
      const miss = !h.cast && MISS.has(h.r);
      const dir = state.selected && !h.cast && h.own !== state.selected ? 'in' : 'out';
      const k = [
        h.cast ? 'c' : 'h',
        h.own ? h.own.id : h.s.id,
        h.s ? h.s.id : '',
        h.sk,
        miss ? 'm' : '',
        dir,
        dir === 'in' ? '' : '',
      ].join('|');
      let g = gi.get(k);
      if (!g || g.t0 - h.t > 1500) {
        if (grp.length >= 12) break;
        g = { h, k, n: 0, v: 0, crit: 0, miss, dir, tg: new Set(), t0: h.t, last: h.t };
        gi.set(k, g);
        grp.push(g);
      }
      g.n++;
      g.t0 = h.t;
      if (!h.cast && !miss) {
        g.v += h.v;
        if (h.r === 1) g.crit++;
      }
      if (h.d) g.tg.add(h.d);
    }
    $('#feed').innerHTML =
      grp
        .map(g => {
          const h = g.h;
          const ic = iconHTML(h.sk);
          const name = esc(skName(h.sk)) + (g.n > 1 ? ` <span class="x">×${g.n}</span>` : '');
          if (h.cast) {
            return `<li>${ic}<div><div class="sn">${name}</div><div class="who">cast · ${fmt(h.t)}</div></div><b class="miss">cast</b></li>`;
          }
          const tg = [...g.tg];
          const tgt = tg.length > 1 ? `${tg.length} targets` : esc(dn(tg[0]));
          const who =
            g.dir === 'in' ? `from ${esc(srcName(h))}` : `${state.selected ? '' : esc(srcName(h)) + ' '}→ ${tgt}`;
          return `<li data-sk="${h.sk}" title="Click to show only this skill">${ic}<div><div class="sn">${name}</div><div class="who">${who}</div></div><b class="${g.miss ? 'miss' : g.crit ? 'crit' : ''}" style="${!g.miss && g.dir === 'in' ? 'color:var(--ea)' : ''}">${g.miss ? esc(RESULT_NAMES[h.r]) : (g.dir === 'in' ? '−' : '') + fmtN(g.v)}</b></li>`;
        })
        .join('') || '<li><span></span><span class="who">No hits in the last few seconds.</span><span></span></li>';
    $('#feedN').textContent = state.fight.casts.length
      ? ''
      : 'This log has no skill-cast events, so the feed lists hits, blocks, evades and blinds.';
  }
  const key = Math.floor(state.time / 500) + ':' + (state.selected ? state.selected.id : '');
  if (key === drawn.roster) return;
  drawn.roster = key;
  renderObjectives();
  const groups = {};
  for (const a of state.players.filter(a => a.sq)) (groups[a.g || '?'] ??= []).push(a);
  $('#roster').innerHTML = Object.keys(groups)
    .sort((a, b) => a - b)
    .map(
      g =>
        `<tr class="g"><td colspan="7">Subgroup ${esc(g)}</td></tr>` +
        groups[g]
          .sort((a, b) => b.dmg - a.dmg)
          .map(a => {
            const st = a.cur ? a.cur.st : 'gone';
            const d = a.ev.filter(e => e[0] <= state.time);
            return `<tr class="p ${a === state.selected ? 'sel' : ''}${SPOT.has(a) ? ' spot' : ''} st-${st}" data-id="${a.id}" tabindex="0"><td><span class="dot" style="background:${PROF_COLORS[a.pr]}"></span><span class="nm" title="${esc(a.n)} · ${esc(a.sp)}">${esc(a.n)}</span>${a === cmdAt(state.time) ? ' <span class="ctag" title="Commander"></span>' : ''}</td><td class="n">${fmtN(a.dmg)}</td><td class="n">${a.strips}</td><td class="n">${a.cleanses}</td><td class="n">${d.filter(e => e[1] === 'down').length}/${d.filter(e => e[1] === 'dead').length}</td><td class="n">${pct(a.up ? a.up[1122] : 0)}</td><td class="n">${fmtD(a.tagAvg)}</td></tr>`;
          })
          .join(''),
    )
    .join('');
  if (state.selected) {
    const s = state.selected.cur;
    $('#selbox').innerHTML =
      `<p class="lab">${esc(dn(state.selected))}</p><p class="note" style="margin-top:0">${esc(state.selected.sp)} · ${esc(teamName(state.selected.t))}${state.selected.ac ? ' · ' + esc(state.selected.ac) : ''}</p>
    <p class="note">${s ? `${s.st === 'ok' ? 'Fighting' : s.st === 'down' ? 'Downed' : 'Dead'} · health ${Math.round(hpAt(state.selected, state.time))}%${barAt(state.selected, state.time) > 0 ? ' + ' + Math.round(barAt(state.selected, state.time)) + '% barrier' : ''} · height ${Math.round(s.s[3])}` : 'Not visible right now'}<br>Downs ${state.selected.downs} · deaths ${state.selected.deaths}${state.selected.dmg ? ' · damage ' + fmtN(state.selected.dmg) : ''}</p><div class="row"><button id="unsel">Stop following</button>${state.selected.p && isUs(state.selected) ? `<button id="setcmd" class="sm">${state.manualCommander === state.selected ? 'Clear commander' : 'Set as commander'}</button>` : ''}</div>${state.selected.sq ? `<p class="note">Strips ${state.selected.strips} · cleanses ${state.selected.cleanses} · stab ${pct(state.selected.up[1122])} · aegis ${pct(state.selected.up[743])} · tag distance ${fmtD(state.selected.tagAvg)}</p>` : ''}${state.selected.p ? boonNow(state.selected) : ''}${skillTable(state.selected)}`;
    $('#unsel').onclick = () => {
      state.selected = null;
      drawn.roster = '';
      drawn.feed = '';
      draw();
    };
  } else {
    $('#selbox').innerHTML =
      '<p class="lab">Selected</p><p class="note">Click a player on the map or in the roster to follow them and list their skills.</p>';
  }
}

function skillTable(a) {
  const m = new Map();
  for (const h of state.fight.hits) {
    if (h.own !== a || h.t > state.time) continue;
    const r = m.get(h.sk) || { sk: h.sk, n: 0, v: 0, miss: 0 };
    if (MISS.has(h.r)) r.miss++;
    else {
      r.n++;
      r.v += h.v;
    }
    m.set(h.sk, r);
  }
  for (const c of state.fight.casts) {
    if (c.s !== a || c.t > state.time) continue;
    const r = m.get(c.sk) || { sk: c.sk, n: 0, v: 0, miss: 0 };
    r.cast = (r.cast || 0) + 1;
    m.set(c.sk, r);
  }
  const L = [...m.values()].sort((x, y) => y.v - x.v || (y.cast || 0) - (x.cast || 0)).slice(0, 12);
  if (!L.length) return '<p class="note">No skills used up to this point.</p>';
  return `<p class="lab" style="margin-top:12px;font-size:15px">Skills used so far</p><table id="sk"><thead><tr><th></th><th>Skill</th><th class="n">Hits</th><th class="n">Dmg</th></tr></thead><tbody>${L.map(r => `<tr><td>${iconHTML(r.sk)}</td><td><span class="sn" title="${esc(skName(r.sk))}">${esc(skName(r.sk))}</span></td><td class="n">${r.n}${r.miss ? ` <span style="color:var(--mute)">+${r.miss} miss</span>` : ''}${r.cast ? ` <span style="color:var(--mute)">${r.cast} cast</span>` : ''}</td><td class="n">${fmtN(r.v)}</td></tr>`).join('')}</tbody></table>`;
}

export function initLivePanel() {
  $('#roster').addEventListener('click', e => {
    const r = e.target.closest('tr.p');
    if (!r) return;
    const a = state.agents[+r.dataset.id];
    if (e.ctrlKey || e.shiftKey || e.metaKey) {
      spotToggle([a]);
      return;
    }
    state.selected = state.selected === a ? null : a;
    drawn.roster = drawn.feed = '';
    if (state.selected && !sample(state.selected, state.time) && state.selected.tr[0][0] > state.time) {
      state.time = state.selected.tr[0][0];
    }
    if (state.selected) cam.z = Math.max(cam.z, 0.25);
    draw();
  });
  $('#roster').addEventListener('keydown', e => {
    if (e.key === 'Enter') e.target.click();
  });
  $('#feed').addEventListener('click', e => {
    const li = e.target.closest('li[data-sk]');
    if (!li) return;
    const id = +li.dataset.sk;
    state.soloSkill = state.soloSkill === id ? null : id;
    drawn.feed = '';
    if (state.tab === 'effects') renderEffects();
    alertBox(
      state.soloSkill !== null
        ? `Showing only ${skName(id)}. Click it again (or Effects → Stop solo) to show all skills.`
        : 'Showing all skills again.',
    );
    draw();
  });
  document.querySelectorAll('#feedf button').forEach(
    b =>
      (b.onclick = () => {
        state.feedFilter = b.dataset.f;
        drawn.feed = '';
        draw();
      }),
  );
}
