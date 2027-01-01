// Spikes tab.
import { cmdAt } from '../fight/analysis.js';
import { iconHTML, skName } from '../fight/skills.js';
import { focusCol, tagFocus } from '../render/overlays2d.js';
import { dn } from '../render/tokens.js';
import { state } from '../state.js';
import { renderPress } from './pressure-panel.js';
import { $, esc } from '../util/dom.js';
import { fmt, fmtD, fmtN } from '../util/format.js';

function focusCard() {
  const tf = tagFocus();
  const c = state.fight.mainCmd || cmdAt(state.time);
  if (!tf || !tf.overall || !c) {
    return `<p class="lab" style="margin-top:14px">Commander focus</p><p class="note">No commander tag in this log, or no enemy damage on the squad. You can pick one with "Set as commander" on a player.</p>`;
  }
  return `<p class="lab" style="margin-top:14px">Commander focus</p><div class="card"><div class="row" style="justify-content:space-between"><b>${esc(dn(c))}</b><b style="color:${focusCol(tf.overall)}">${tf.overall.toFixed(1)}×</b></div>
    <div class="note">The tag took ${(tf.share * 100).toFixed(1)}% of the enemy damage on your squad; a fair share for ${tf.n} players is ${(100 / tf.n).toFixed(1)}%. Only your own squad's tag is used; a tag from another allied squad is ignored.</div>
    ${
      tf.ep.length
        ? `<div class="note" style="margin-top:6px"><b>Focused moments</b> (3× or more over 5 s)</div>` +
          tf.ep
            .slice()
            .sort((a, b) => b.peak - a.peak)
            .slice(0, 8)
            .map(
              e =>
                `<div class="row" style="justify-content:space-between;gap:8px;margin:3px 0"><span>${fmt(e.t0)} · <b style="color:${focusCol(e.peak)}">${e.peak.toFixed(1)}×</b> · ${fmtN(e.dmg)} damage · ${e.att} enem${e.att === 1 ? 'y' : 'ies'}</span><button class="sm" data-jump="${Math.max(0, e.t0 - 3000)}">Watch</button></div>`,
            )
            .join('')
        : '<div class="note" style="margin-top:6px">No moment where the tag took 3× its share.</div>'
    }
    ${
      tf.by.length
        ? `<div class="note" style="margin-top:6px"><b>Who hit the tag most</b></div>` +
          tf.by
            .slice(0, 5)
            .map(
              ([a, v]) =>
                `<div class="row" style="justify-content:space-between"><span>${esc(a.sp || '')} <span class="note">${esc(a.n || '')}</span></span><span>${fmtN(v)}</span></div>`,
            )
            .join('')
        : ''
    }</div>`;
}

export function renderSpikes() {
  $('#pane-spikes').innerHTML =
    `<div id="cpress"></div><p class="lab">Spikes</p><p class="note" style="margin-top:0">Moments where 3+ enemies went down or died within 5 seconds.</p>` +
    (state.analysis.spikes
      .map(
        (
          s,
          i,
        ) => `<div class="card"><div class="row" style="justify-content:space-between"><b>Spike ${i + 1} · ${fmt(s.t0)}</b><button class="sm" data-jump="${Math.max(0, s.t0 - 4000)}">Watch</button></div>
    <div class="note">${s.downs} downs · ${s.deaths} kills · ${fmtN(s.dmg)} squad damage${s.lost ? ` · <span style="color:var(--ea)">${s.lost} of yours died</span>` : ''}</div>
    <div class="note">Blob spread ${fmtD(s.coh)} · avg distance to tag ${fmtD(s.tag)}${s.first ? ` · opened by ${esc(s.first.own.n)} (${esc(skName(s.first.sk))})` : ''}</div>
    <div class="skl">${s.top.map(([sk, v]) => `<span title="${esc(skName(sk))}">${iconHTML(sk)}<em>${fmtN(v)}</em></span>`).join('')}</div></div>`,
      )
      .join('') || '<p class="note">No spikes found in this fight.</p>') +
    focusCard();
  renderPress();
}
