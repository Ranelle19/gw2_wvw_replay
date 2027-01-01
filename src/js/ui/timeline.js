// Timeline under the map.
import { COLORS } from '../constants.js';
import { alive } from '../fight/fight.js';
import { pressEps, pressSeries } from '../fight/pressure.js';
import { isUs, teamCol } from '../fight/sides.js';
import { objName, wvwColour, wvwName } from '../map/objectives.js';
import { draw } from '../render/draw.js';
import { focusCol, tagFocus } from '../render/overlays2d.js';
import { QDPR } from '../render/quality.js';
import { opt, state } from '../state.js';
import { NOTES } from './notes-tab.js';
import { $, esc } from '../util/dom.js';
import { fmt, fmtD, fmtN } from '../util/format.js';

const timeline = $('#tl');

const timelineCtx = timeline.getContext('2d');

export function drawTL() {
  const W = timeline.clientWidth;
  const H = timeline.clientHeight;
  const dpr = QDPR();
  if (timeline.width !== Math.round(W * dpr)) {
    timeline.width = Math.round(W * dpr);
    timeline.height = Math.round(H * dpr);
  }
  timelineCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  timelineCtx.clearRect(0, 0, W, H);
  const X = t => (t / state.fight.dur) * W;
  const top = 4;
  const bot = H - 34;
  const mx = Math.max(1, ...Object.values(alive).flat());
  timelineCtx.fillStyle = COLORS.bg;
  timelineCtx.fillRect(0, top, W, bot - top);
  if (state.analysis) {
    state.analysis.spikes.forEach((sp, i) => {
      timelineCtx.fillStyle = '#f0b43c26';
      const x0 = X(sp.t0 - 4000);
      timelineCtx.fillRect(x0, top, Math.max(3, X(sp.t1 + 500) - x0), bot - top);
      timelineCtx.fillStyle = '#f0b43c';
      timelineCtx.font = '700 10px Bahnschrift,"Arial Narrow",sans-serif';
      timelineCtx.fillText('S' + (i + 1), x0 + 2, bot - 3);
    });
  }
  if (state.fight.caps) {
    for (const c of state.fight.caps) {
      const x = X(c.t);
      timelineCtx.fillStyle = wvwColour(c.to) || COLORS.ink;
      timelineCtx.save();
      timelineCtx.translate(x, top + 10);
      timelineCtx.rotate(Math.PI / 4);
      timelineCtx.fillRect(-4, -4, 8, 8);
      timelineCtx.strokeStyle = '#0b0f11';
      timelineCtx.strokeRect(-4, -4, 8, 8);
      timelineCtx.restore();
    }
  }
  if (opt.press) {
    for (const e of pressEps()) {
      const x = X(e.s0 * 1000);
      timelineCtx.fillStyle = focusCol(e.peak);
      timelineCtx.beginPath();
      timelineCtx.moveTo(x, top + 2);
      timelineCtx.lineTo(x + 4, top + 6);
      timelineCtx.lineTo(x, top + 10);
      timelineCtx.lineTo(x - 4, top + 6);
      timelineCtx.fill();
    }
  } else {
    const tf = tagFocus();
    if (tf) {
      for (const e of tf.ep) {
        const x = X(e.t0);
        timelineCtx.fillStyle = focusCol(e.peak);
        timelineCtx.beginPath();
        timelineCtx.moveTo(x, top + 2);
        timelineCtx.lineTo(x + 4, top + 6);
        timelineCtx.lineTo(x, top + 10);
        timelineCtx.lineTo(x - 4, top + 6);
        timelineCtx.fill();
      }
    }
  }
  if (window.NOTES) {
    for (const n of NOTES) {
      timelineCtx.fillStyle = '#ff7ad9';
      timelineCtx.beginPath();
      timelineCtx.moveTo(X(n.t) - 5, top);
      timelineCtx.lineTo(X(n.t) + 5, top);
      timelineCtx.lineTo(X(n.t), top + 8);
      timelineCtx.fill();
    }
  }
  const g = $('#tlg').value;
  let label;
  const line = (arr, col, m) => {
    timelineCtx.strokeStyle = col;
    timelineCtx.lineWidth = 2;
    timelineCtx.beginPath();
    let pen = false;
    arr.forEach((v, i) => {
      if (v === null || v === undefined) {
        pen = false;
        return;
      }
      const x = X(i * 1000);
      const y = bot - (v / m) * (bot - top - 16);
      pen ? timelineCtx.lineTo(x, y) : timelineCtx.moveTo(x, y);
      pen = true;
    });
    timelineCtx.stroke();
  };
  if (g === 'alive' || !state.analysis) {
    for (const k in alive) line(alive[k], teamCol(+k), mx);
    label = 'players alive per side';
  } else if (g === 'dps') {
    const m = Math.max(1, ...state.analysis.dps, ...state.analysis.edps);
    line([...state.analysis.dps], COLORS.us, m);
    line([...state.analysis.edps], COLORS.ea, m);
    label = `damage per second · yours (teal) vs taken (red) · peak ${fmtN(m)}`;
  } else if (g === 'coh') {
    const m = Math.max(1, ...state.analysis.coh.filter(v => v !== null));
    line(state.analysis.coh, COLORS.ink, m);
    label = `blob spread: avg distance to squad centre · peak ${fmtD(m)}`;
  } else if (g === 'press') {
    if (!opt.press) label = 'commander pressure is off: turn it on in Layers (WIP test feature)';
    else {
      const S = pressSeries();
      const m = 6;
      const th = Math.min(m, opt.pressTh);
      const v = S ? Array.from(S.r, x => (isNaN(x) ? null : Math.min(m, x))) : [];
      timelineCtx.save();
      timelineCtx.setLineDash([4, 4]);
      timelineCtx.lineWidth = 1;
      for (const k of [1, th]) {
        timelineCtx.strokeStyle = k === 1 ? '#9aa4ad80' : '#ff7b72a0';
        const y = bot - (k / m) * (bot - top - 16);
        timelineCtx.beginPath();
        timelineCtx.moveTo(0, y);
        timelineCtx.lineTo(W, y);
        timelineCtx.stroke();
      }
      timelineCtx.restore();
      line(v, '#ffb347', m);
      label = `commander pressure (WIP): strikes on the tag vs comparable squadmates · dashed: 1× normal, ${opt.pressTh}× alert · gaps = tag not fighting or no fair comparison`;
    }
  } else if (g === 'focus') {
    const tf = tagFocus();
    const m = 6;
    const v = tf ? tf.r5.map(x => (x === null ? null : Math.min(m, x))) : [];
    timelineCtx.save();
    timelineCtx.setLineDash([4, 4]);
    timelineCtx.strokeStyle = '#9aa4ad80';
    timelineCtx.lineWidth = 1;
    for (const k of [1, 3]) {
      const y = bot - (k / m) * (bot - top - 16);
      timelineCtx.beginPath();
      timelineCtx.moveTo(0, y);
      timelineCtx.lineTo(W, y);
      timelineCtx.stroke();
    }
    timelineCtx.restore();
    line(v, '#ff7ad9', m);
    label =
      tf && tf.overall
        ? `commander focus: share of enemy damage on the tag vs a fair share (dashed: 1× fair, 3× focused) · whole fight ${tf.overall.toFixed(1)}×`
        : 'commander focus: no commander or no enemy damage on the squad in this log';
  } else {
    const m = Math.max(1, ...state.analysis.tagd.filter(v => v !== null));
    line(state.analysis.tagd, '#ff7ad9', m);
    label = state.analysis.tagd.some(v => v !== null)
      ? `average distance to commander · peak ${fmtD(m)}`
      : 'no commander found: select a player and press "Set as commander"';
  }
  for (const a of state.players) {
    for (const e of a.ev) {
      if (e[1] === 'up') continue;
      const us = state.teams[a.t] === 'us';
      timelineCtx.fillStyle = e[1] === 'dead' ? (us ? COLORS.ea : COLORS.us) : COLORS.eb;
      timelineCtx.globalAlpha = e[1] === 'dead' ? 1 : 0.6;
      timelineCtx.fillRect(X(e[0]) - 1, us ? bot + 3 : bot + 10, 2, 6);
    }
  }
  timelineCtx.globalAlpha = 1;
  // time axis
  const step = [5, 10, 15, 30, 60, 120].find(s => ((s * 1000) / state.fight.dur) * W >= 70) || 300;
  timelineCtx.font = '600 11px "Segoe UI",system-ui,sans-serif';
  timelineCtx.fillStyle = COLORS.mute;
  timelineCtx.strokeStyle = COLORS.line;
  for (let t = 0; t <= state.fight.dur; t += step * 1000) {
    const x = X(t);
    timelineCtx.fillRect(x, H - 14, 1, 4);
    const lab = fmt(t).replace(/\.0$/, '');
    timelineCtx.fillText(lab, Math.min(W - timelineCtx.measureText(lab).width, Math.max(0, x - 12)), H - 1);
  }
  timelineCtx.fillStyle = COLORS.mute;
  timelineCtx.font = '600 10px "Segoe UI",system-ui,sans-serif';
  timelineCtx.fillText('yours', W - 30, bot + 9);
  timelineCtx.fillText('enemy', W - 34, bot + 17);
  timelineCtx.fillStyle = COLORS.ink;
  timelineCtx.fillRect(X(state.time) - 1, 0, 2, H - 14);
  timelineCtx.beginPath();
  timelineCtx.moveTo(X(state.time) - 5, 0);
  timelineCtx.lineTo(X(state.time) + 5, 0);
  timelineCtx.lineTo(X(state.time), 6);
  timelineCtx.fill();
  timelineCtx.font = '600 11px "Segoe UI",system-ui,sans-serif';
  timelineCtx.fillStyle = COLORS.mute;
  timelineCtx.fillText(
    label + (W < 560 ? '' : ' · amber S-bands = spikes · ticks below: downs (amber) and deaths'),
    6,
    top + 11,
  );
}

let tdrag = false;

const seek = e => {
  if (!state.fight) return;
  const r = timeline.getBoundingClientRect();
  state.time = Math.max(0, Math.min(state.fight.dur, ((e.clientX - r.left) / r.width) * state.fight.dur));
  draw();
};

export function initTimeline() {
  timeline.addEventListener('pointerdown', e => {
    tdrag = true;
    timeline.setPointerCapture(e.pointerId);
    seek(e);
  });
  timeline.addEventListener('pointermove', e => {
    if (tdrag) seek(e);
  });
  timeline.addEventListener('pointerup', () => (tdrag = false));
  timeline.addEventListener('pointerleave', () => ($('#tltip').style.display = 'none'));
  timeline.addEventListener('pointermove', e => {
    if (!state.fight || !state.analysis) return;
    const r = timeline.getBoundingClientRect();
    const t = ((e.clientX - r.left) / r.width) * state.fight.dur;
    const tip = $('#tltip');
    const ev = [];
    for (const a of state.players) {
      for (const x of a.ev) if (x[1] !== 'up' && Math.abs(x[0] - t) < 1500) ev.push([isUs(a), x[1]]);
    }
    const c = k => ev.filter(([u, kk]) => u === k[0] && kk === k[1]).length;
    const sp = state.analysis.spikes.findIndex(s => t >= s.t0 - 4000 && t <= s.t1 + 500);
    const nt = NOTES.find(n => Math.abs(n.t - t) < 1500);
    const i = Math.max(0, Math.min(state.analysis.secs - 1, Math.floor(t / 1000)));
    const parts = [`<b>${fmt(t)}</b>`];
    if (sp >= 0) parts.push(`<span style="color:var(--eb)">Spike ${sp + 1}</span>`);
    const k1 = c([false, 'down']);
    const k2 = c([false, 'dead']);
    const l1 = c([true, 'down']);
    const l2 = c([true, 'dead']);
    if (k1 || k2) parts.push(`enemies: ${k1} down, ${k2} dead`);
    if (l1 || l2) parts.push(`yours: ${l1} down, ${l2} dead`);
    for (const c of state.fight.caps || []) {
      if (Math.abs(c.t - t) < 1500) {
        parts.push(`<b style="color:${wvwColour(c.to)}">${esc(objName(c.id))} captured by ${esc(wvwName(c.to))}</b>`);
      }
    }
    parts.push(`squad dps ${fmtN(Math.round(state.analysis.dps[i]))}`);
    if (nt) parts.push(`📌 ${esc(nt.text)}`);
    tip.innerHTML = parts.join(' · ');
    tip.style.display = 'block';
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 12) + 'px';
    tip.style.top = r.top - 34 + 'px';
  });
  $('#tlg').onchange = () => draw();
}
