// Scoreboard.
import { teamCol, teamName } from '../fight/sides.js';
import { wvwColour, wvwName } from '../map/objectives.js';
import { sumCounts, sumLine } from '../render/summons.js';
import { drawn, opt, state } from '../state.js';
import { winMin } from './windows.js';
import { $ } from '../util/dom.js';

export function renderScore() {
  const el = $('#score');
  if (!el) return;
  {
    const sb = $('#scoreShow');
    if (sb) sb.hidden = true;
  }
  if (!state.fight || !opt.score || !state.score) {
    el.hidden = true;
    drawn.score = '';
    return;
  }
  const ts = Object.keys(state.teams)
    .filter(t => state.players.some(a => String(a.t) === t))
    .sort((x, y) => ({ us: 0, ea: 1, eb: 2 })[state.teams[x]] - { us: 0, ea: 1, eb: 2 }[state.teams[y]]);
  const c = {};
  for (const t of ts) c[t] = { d: 0, k: 0, ld: 0, lk: 0 };
  let unk = 0;
  let ud = 0;
  let uk = 0;
  for (const s of state.score) {
    if (s.t > state.time) break;
    const v = c[s.vic];
    if (v) {
      if (s.k === 'd') v.ld++;
      else v.lk++;
    }
    const b = s.by !== null && c[s.by];
    if (b) {
      if (s.k === 'd') b.d++;
      else b.k++;
    } else {
      unk++;
      if (s.k === 'd') ud++;
      else uk++;
    }
  }
  const key =
    ts.map(t => [c[t].d, c[t].k, c[t].ld, c[t].lk].join(',')).join('|') +
    ':' +
    opt.wvwcol +
    ':' +
    (opt.summons !== false ? JSON.stringify(sumCounts()) : '');
  if (key === drawn.score && !el.hidden) return;
  const prev = drawn.score.split(':')[0].split('|');
  drawn.score = key;
  el.hidden = false;
  el.innerHTML =
    ts
      .map((t, i) => {
        const v = c[t];
        const nm = wvwName(+t);
        const col = wvwColour(+t) || teamCol(+t);
        const pop =
          prev[i] &&
          prev[i] !== [v.d, v.k, v.ld, v.lk].join(',') &&
          v.d + v.k > 0 &&
          prev[i].split(',').slice(0, 2).join() !== [v.d, v.k].join();
        return `<div class="sc${pop ? ' pop' : ''}" style="--c:${col}"><h4>${nm ? nm + ' · ' : ''}${teamName(t)}</h4><div class="nums"><span>${v.d}<small>downs</small></span><span>${v.k}<small>kills</small></span></div><div class="lost">lost ${v.ld} downed · ${v.lk} dead</div>${opt.summons !== false ? sumLine(t) : ''}</div>`;
      })
      .join('') +
    (unk
      ? `<div class="sc" style="--c:var(--mute)" title="Downs and deaths where the log has no hit on that player: arcdps only records damage your side deals or takes, so fights between the two other sides (or far away) can't be credited"><h4>Not in this log</h4><div class="nums"><span>${ud}<small>downs</small></span><span>${uk}<small>kills</small></span></div><div class="lost">other sides / out of range</div></div>`
      : '') +
    '<button class="schide" title="Hide the scoreboard (Layers → Scoreboard brings it back)">×</button>';
}

const setScore = on => {
  opt.score = on;
  const cb = document.querySelector('input[data-t="score"]');
  if (cb) cb.checked = on;
  drawn.score = '';
  renderScore();
};

export function initScoreboard() {
  $('#score').addEventListener('click', e => {
    if (e.target.closest('.schide')) winMin('score', true);
  });
  $('#scoreShow').onclick = () => setScore(true);
}
