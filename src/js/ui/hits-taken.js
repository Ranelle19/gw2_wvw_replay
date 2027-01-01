// "Hits taken" breakdown of the selected player.
import { MISS } from '../core/game-data.js';
import { teamCol } from '../fight/sides.js';
import { iconHTML, skName } from '../fight/skills.js';
import { jump } from '../playback/player.js';
import { draw } from '../render/draw.js';
import { dn } from '../render/tokens.js';
import { drawn, state } from '../state.js';
import { renderBar } from './skill-bar.js';
import { $, esc } from '../util/dom.js';
import { fmt, kfmt } from '../util/format.js';

let hitsScope = '15';

const MISSNAME = { 4: 'evaded', 3: 'blocked', 7: 'blinded', 6: 'invulnerable' };

function takenBy(a, t0, t1) {
  return state.fight.hits.filter(h => h.d === a && h.own !== a && h.t > t0 && h.t <= t1);
}

export function fitHits() {
  const el = $('#hitsp');
  const sb = $('#skillbar');
  if (!el || el.hidden) return;
  el.style.maxHeight = '';
  const r = el.getBoundingClientRect();
  if (sb && !sb.hidden) {
    const q = sb.getBoundingClientRect();
    if (q.right > r.left && q.top > r.top + 160) el.style.maxHeight = q.top - r.top - 10 + 'px';
  }
}

function hitsSummary(list) {
  const sk = new Map();
  const att = new Map();
  const miss = { 4: 0, 3: 0, 7: 0, 6: 0 };
  let tot = 0;
  let n = 0;
  let cr = 0;
  for (const h of list) {
    if (MISS.has(h.r)) {
      miss[h.r] = (miss[h.r] || 0) + 1;
      continue;
    }
    n++;
    tot += h.v;
    if (h.r === 1) cr++;
    let r = sk.get(h.sk);
    if (!r) {
      r = { sk: h.sk, n: 0, cr: 0, v: 0, who: new Map() };
      sk.set(h.sk, r);
    }
    r.n++;
    r.v += h.v;
    if (h.r === 1) r.cr++;
    r.who.set(h.own, (r.who.get(h.own) || 0) + h.v);
    att.set(h.own, (att.get(h.own) || 0) + h.v);
  }
  return {
    rows: [...sk.values()].sort((p, q) => q.v - p.v),
    att: [...att].sort((p, q) => q[1] - p[1]),
    miss,
    tot,
    n,
    cr,
  };
}

function whoTxt(m) {
  const w = [...m].sort((p, q) => q[1] - p[1]);
  const s = w
    .slice(0, 2)
    .map(([a]) => esc(dn(a)))
    .join(', ');
  return s + (w.length > 2 ? ` <em>+${w.length - 2}</em>` : '');
}

export function renderHits() {
  const el = $('#hitsp');
  if (!el) return;
  if (!state.hitsOpen || !state.selected || !state.fight) {
    el.hidden = true;
    drawn.hits = '';
    return;
  }
  const key = state.selected.id + ':' + hitsScope + ':' + Math.floor(state.time / 250);
  if (key === drawn.hits && !el.hidden) return;
  drawn.hits = key;
  el.hidden = false;
  const seg = (v, l) => `<button data-hs="${v}" aria-pressed="${hitsScope === v}">${l}</button>`;
  let body = '';
  if (hitsScope === 'recap') {
    const evs = state.selected.ev.filter(e => e[1] === 'down' || e[1] === 'dead');
    if (!evs.length) body = '<p class="note">They never went down or died in this fight.</p>';
    for (const [t, k] of evs) {
      const list = takenBy(state.selected, t - 6000, t + 60).sort((p, q) => p.t - q.t);
      const S = hitsSummary(list);
      const fut = t > state.time;
      body +=
        `<div class="hrc${fut ? ' fut' : ''}"><div class="hrh"><b style="color:${k === 'dead' ? '#ff5f5a' : '#f0b43c'}">${k === 'dead' ? 'Died' : 'Downed'}</b> at ${fmt(t)}${fut ? ' <em>(later in the fight)</em>' : ''}<span style="flex:1"></span><span class="note" style="margin:0">${kfmt(S.tot)} dmg in 6 s</span><button class="sm" data-hj="${t}">Jump</button></div>` +
        (list.length
          ? `<table class="ht">${list
              .map(h => {
                const m = MISS.has(h.r);
                return `<tr class="${m ? 'mi' : ''}"><td class="tt">${((h.t - t) / 1000).toFixed(1)}s</td><td class="ic">${iconHTML(h.sk)}</td><td>${esc(skName(h.sk))}${h.r === 8 ? ' <em class="kb">killing blow</em>' : h.r === 9 ? ' <em class="kb">downed</em>' : ''}</td><td class="wh">${esc(dn(h.own))}</td><td class="n">${m ? MISSNAME[h.r] : kfmt(h.v) + (h.r === 1 ? '<i class="crit">!</i>' : '')}</td></tr>`;
              })
              .join('')}</table>`
          : '<p class="note">No hits logged in the 6 s before. Probably conditions or falling.</p>') +
        '</div>';
    }
  } else {
    const t0 = hitsScope === '15' ? state.time - 15000 : -1;
    const S = hitsSummary(takenBy(state.selected, t0, state.time));
    const ms = Object.entries(S.miss)
      .filter(([, v]) => v)
      .map(([r, v]) => `<span class="hm r${r}">${v} ${MISSNAME[r]}</span>`)
      .join('');
    body =
      `<div class="hsum"><div><b>${kfmt(S.tot)}</b><span>damage</span></div><div><b>${S.n}</b><span>hits</span></div><div><b>${S.n ? Math.round((S.cr / S.n) * 100) : 0}%</b><span>crits</span></div><div><b>${S.att.length}</b><span>attackers</span></div></div>
      <div class="hms">${ms || '<span class="note" style="margin:0">Nothing evaded, blocked or blinded</span>'}</div>` +
      (S.rows.length
        ? `<table class="ht"><tr class="hd"><th></th><th>Skill</th><th>From</th><th class="n">Hits</th><th class="n">Dmg</th><th class="n">%</th></tr>${S.rows
            .slice(0, 30)
            .map(r => {
              const pc = S.tot ? (r.v / S.tot) * 100 : 0;
              return `<tr title="${r.cr} crits"><td class="ic">${iconHTML(r.sk)}</td><td>${esc(skName(r.sk))}</td><td class="wh">${whoTxt(r.who)}</td><td class="n">${r.n}</td><td class="n">${kfmt(r.v)}</td><td class="n pc"><span style="width:${pc.toFixed(0)}%"></span>${pc.toFixed(0)}</td></tr>`;
            })
            .join('')}</table>`
        : `<p class="note">No damage taken ${hitsScope === '15' ? 'in the last 15 s' : 'so far'}.</p>`) +
      (S.att.length
        ? `<div class="hat"><span class="cl">Top attackers</span>${S.att
            .slice(0, 6)
            .map(
              ([a, v]) =>
                `<button class="sm" data-ha="${a.id}" style="--c:${teamCol(a.t)}">${esc(dn(a))} · ${kfmt(v)}</button>`,
            )
            .join('')}</div>`
        : '');
  }
  el.innerHTML = `<div class="sbh"><b>What hit ${esc(dn(state.selected))}</b><span style="flex:1"></span><button class="sm" id="hclose" title="Close">×</button></div>
    <div class="seg">${seg('15', 'Last 15 s')}${seg('all', 'Whole fight so far')}${seg('recap', 'Downs & deaths')}</div>${body}`;
  fitHits();
  el.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'hclose') {
      state.hitsOpen = false;
      renderHits();
      drawn.skillBar = '';
      renderBar();
      return;
    }
    if (b.dataset.hs) {
      hitsScope = b.dataset.hs;
      drawn.hits = '';
      renderHits();
      return;
    }
    if (b.dataset.hj) {
      jump(+b.dataset.hj - 4000);
      return;
    }
    if (b.dataset.ha) {
      const a = state.agents.find(x => x.id === +b.dataset.ha);
      if (a) {
        state.selected = a;
        drawn.roster = drawn.feed = drawn.skillBar = '';
        draw();
      }
    }
  };
}
