// Draws one frame in 2D and hands over to the 3D view when that is on.
import { COLORS } from '../constants.js';
import { cmdAt } from '../fight/analysis.js';
import { heat, lifeState, sample } from '../fight/fight.js';
import { teamCol } from '../fight/sides.js';
import { recFrame } from '../playback/recorder.js';
import { drawAreas2D } from './areas.js';
import { drawRB2D } from './buildings2d.js';
import { S2W, W2S, cam } from './camera2d.js';
import { canvas, ctx, fig } from './canvas.js';
import { drawDefs2D } from './defenses.js';
import { drawFightInfo } from './fight-info.js';
import { drawFace2D } from './figures.js';
import { drawFocus2D, focusNow } from './focus.js';
import { drawTiles } from './ground2d.js';
import { drawObjective2D, drawTerritories2D } from './objectives.js';
import { drawOverlays2D, drawPlayerExtras2D, drawTagRing2D } from './overlays2d.js';
import { drawPlayerUI2D, playerMarks } from './player-marks.js';
import { QDPR } from './quality.js';
import { drawCasts, drawMissiles, drawShots } from './shots.js';
import { SPF, skipA, withSpot } from './spotlight.js';
import { drawGadget, drawSumm, sumFacing, sumOn, sumPx2D } from './summons.js';
import { dn, drawToken, label } from './tokens.js';
import { draw3d } from '../render3d/draw3d.js';
import { opt, state } from '../state.js';
import { updPanels } from '../ui/live-panel.js';
import { drawMini, overlay, panelW, safeB } from '../ui/minimap.js';
import { renderBar } from '../ui/skill-bar.js';
import { drawTL } from '../ui/timeline.js';
import { $ } from '../util/dom.js';
import { fmt } from '../util/format.js';

export function draw() {
  if (!state.fight) return;
  state.labels = [];
  state.gadgets = [];
  state.effectsSeen = new Set();
  state.focusCircle = focusNow();
  if (state.view3d) {
    draw3d();
    drawFightInfo(true);
    $('#clock').textContent = fmt(state.time);
    $('#hl').style.display = opt.height ? 'block' : 'none';
    drawTL();
    updPanels();
    renderBar();
    drawMini();
    fig.style.setProperty('--safeb', safeB() + 'px');
    recFrame();
    return;
  }
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const dpr = QDPR();
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  {
    const fol = state.cameraMode === 'cmd' ? cmdAt(state.time) : state.selected;
    const s = fol && sample(fol, state.time);
    if (s) {
      cam.x += (s[1] - cam.x) * 0.15;
      cam.y += (s[2] - cam.y) * 0.15;
    }
  }
  const mapOn = drawTiles(W, H);
  if (mapOn) {
    ctx.fillStyle = '#12171a59';
    ctx.fillRect(0, 0, W, H);
  }
  const step = [250, 500, 1000, 2000, 5000, 10000].find(s => s * cam.z > 70) || 10000;
  const [wx0, wy0] = S2W(0, 0);
  const [wx1, wy1] = S2W(W, H);
  ctx.strokeStyle = mapOn ? '#ffffff14' : COLORS.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.floor(wx0 / step) * step; x < wx1; x += step) {
    const [sx] = W2S(x, 0);
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, H);
  }
  for (let y = Math.floor(wy0 / step) * step; y < wy1; y += step) {
    const [, sy] = W2S(0, y);
    ctx.moveTo(0, sy);
    ctx.lineTo(W, sy);
  }
  ctx.stroke();
  drawRB2D();
  {
    const HB = H - safeB();
    const LX =
      overlay() && !$('aside').hidden && $('aside').offsetTop + $('aside').offsetHeight > HB - 40 ? panelW() + 14 : 14;
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(LX, HB - 22, 1200 * cam.z, 3);
    ctx.font = '600 12px "Segoe UI",system-ui,sans-serif';
    ctx.fillText('1200 range', LX, HB - 28);
  }
  if (opt.heat && heat) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    const [sx, sy] = W2S(heat.x0, heat.y0);
    ctx.drawImage(heat.c, sx, sy, heat.c.width * heat.C * cam.z, heat.c.height * heat.C * cam.z);
    ctx.restore();
  }
  ctx.font = '700 13px Bahnschrift,"Arial Narrow",sans-serif';
  drawTerritories2D();
  for (const o of state.objectives) {
    const [sx, sy] = W2S(o.x, o.y);
    if (sx < -160 || sy < -40 || sx > W + 40 || sy > H + 40) continue;
    drawObjective2D(o, sx, sy);
  }
  const ents2 = () => {
    {
      const L = [];
      for (const a of state.agents) {
        if (a.p || a.gad || skipA(a)) continue;
        const so = sumOn(a);
        if (!so && !opt.npcs) continue;
        const s = sample(a, state.time);
        if (!s || (so && lifeState(a, state.time) === 'dead')) continue;
        const [sx, sy] = W2S(s[1], s[2]);
        if (so) L.push([sy, a, sx, s]);
        else {
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = teamCol(a.t);
          ctx.beginPath();
          ctx.arc(sx, sy, 2.5, 0, 7);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      L.sort((p, q) => p[0] - q[0]);
      for (const [sy, a, sx, s] of L) drawSumm(a, sx, sy, sumPx2D(a), sumFacing(a, s));
    }
    if (opt.trails) {
      for (const a of state.players) {
        if (lifeState(a, state.time) === 'dead' || skipA(a)) continue;
        ctx.strokeStyle = teamCol(a.t);
        ctx.lineWidth = a === state.selected ? 2.5 : 1.3;
        let prev = null;
        for (const p of a.tr) {
          if (p[0] < state.time - 4000) continue;
          if (p[0] > state.time) break;
          const [sx, sy] = W2S(p[1], p[2]);
          if (prev) {
            ctx.globalAlpha = 0.08 + 0.5 * (1 - (state.time - p[0]) / 4000);
            ctx.beginPath();
            ctx.moveTo(prev[0], prev[1]);
            ctx.lineTo(sx, sy);
            ctx.stroke();
          }
          prev = [sx, sy];
        }
        ctx.globalAlpha = 1;
      }
    }
    const cen = {};
    for (const a of state.agents) {
      const s = sample(a, state.time);
      a.cur = s ? { s, st: a.p || a.ev.length ? lifeState(a, state.time) : 'ok' } : null;
    }
    for (const a of state.players) {
      if (!a.cur || a.cur.st === 'dead') continue;
      (cen[a.t] ??= []).push(a.cur.s);
    }
    if (opt.blobs && SPF !== 'spot') {
      for (const t in cen) {
        const L = cen[t];
        if (L.length < 3) continue;
        const mx = L.reduce((v, p) => v + p[1], 0) / L.length;
        const my = L.reduce((v, p) => v + p[2], 0) / L.length;
        const [sx, sy] = W2S(mx, my);
        ctx.strokeStyle = teamCol(+t);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(18, 240 * cam.z), 0, 7);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy);
        ctx.lineTo(sx + 6, sy);
        ctx.moveTo(sx, sy - 6);
        ctx.lineTo(sx, sy + 6);
        ctx.stroke();
      }
    }
    {
      const GR = Math.max(5, Math.min(9, 80 * cam.z));
      for (const a of state.agents) {
        if (!a.gad || !a.cur || skipA(a) || (!opt.siege && !sumOn(a))) continue;
        const [sx, sy] = W2S(a.cur.s[1], a.cur.s[2]);
        drawGadget(a, sx, sy, GR);
      }
    }
    drawFocus2D();
    drawAreas2D();
    drawTagRing2D();
    drawOverlays2D();
    drawPlayerUI2D();
    drawDefs2D();
    drawShots();
    drawMissiles();
    const R = Math.max(4.5, Math.min(opt.cls ? 12 : 9, (opt.cls ? 110 : 90) * cam.z));
    for (const a of [...state.players].sort((a, b) => (a === state.selected) - (b === state.selected))) {
      if (!a.cur || skipA(a)) continue;
      const { s, st } = a.cur;
      const [sx, sy] = W2S(s[1], s[2]);
      drawToken(a, sx, sy, R, st, false);
      drawFace2D(a, sx, sy, R, st);
      drawPlayerExtras2D(a, sx, sy, R);
      if (a === state.selected) {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, R + 9, 0, 7);
        ctx.stroke();
      }
      if (
        opt.names &&
        !(playerMarks.get(a) && playerMarks.get(a).noname) &&
        ((a.sq && cam.z >= 0.14) || a === state.selected) &&
        st !== 'dead'
      ) {
        ctx.globalAlpha = 1;
        label(dn(a), sx + R + (opt.boons ? 9 : 4), sy - R + 2, a === state.selected);
      }
      ctx.globalAlpha = 1;
    }
    drawCasts(R);
  };
  withSpot(ents2);
  drawFightInfo(false);
  $('#clock').textContent = fmt(state.time);
  $('#hl').style.display = opt.height ? 'block' : 'none';
  drawTL();
  updPanels();
  renderBar();
  drawMini();
  fig.style.setProperty('--safeb', safeB() + 'px');
  recFrame();
}
