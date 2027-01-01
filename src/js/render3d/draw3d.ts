// Draws one frame of the 3D view.
import { COLORS } from '../constants.ts';
import { MISS } from '../core/game-data.ts';
import { cmdAt } from '../fight/analysis.ts';
import { lifeState, lowerBound, sample } from '../fight/fight.ts';
import { teamCol } from '../fight/sides.ts';
import { projStyle, skillCol, skillVisible } from '../fight/skill-settings.ts';
import { drawIcon, icon } from '../fight/skills.ts';
import { mdHeight } from '../models/index.ts';
import { drawAreas3D } from '../render/areas.ts';
import { floorAt } from '../render/buildings2d.ts';
import { canvas, ctx } from '../render/canvas.ts';
import { drawDefs3D } from '../render/defenses.ts';
import { draw } from '../render/draw.ts';
import { drawFace3D, drawFigure } from '../render/figures.ts';
import { drawFocus3D, outF } from '../render/focus.ts';
import { panelW, safeB } from '../render/layout.ts';
import { renderHit, renderProjHead } from '../render/hit-effects.ts';
import { drawObjective3D, drawTerritories3D } from '../render/objectives.ts';
import { GMK, drawPlayerExtras2D, drawTagRing3D } from '../render/overlays2d.ts';
import { drawPlayerUI3D, playerMarks } from '../render/player-marks.ts';
import { mPos } from '../render/projectile-path.ts';
import { QDPR } from '../render/quality.ts';
import { SHOT, shotFilter } from '../render/shots.ts';
import { SPF, skipA, withSpot } from '../render/spotlight.ts';
import { drawGadget, drawSumm, sumKind, sumOn } from '../render/summons.ts';
import { dn, drawToken, hpBar, label } from '../render/tokens.ts';
import { camFollow } from './camera-modes.ts';
import { P3, c3, fogA, setup3dCam } from './camera3d.ts';
import { GL, glDraw } from './gl.ts';
import { groundAt, snapZ, terrain } from './terrain.ts';
import { opt, state } from '../state.ts';
import type { Agent, GroundMarker, ScreenPoint } from '../types.ts';

export function draw3d() {
  const fight = state.fight!;
  snapZ();
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const dpr = QDPR();
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (GL.ok) ctx.clearRect(0, 0, W, H);
  else {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1b2a33');
    sky.addColorStop(1, '#0e1316');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
  }
  for (const a of state.agents) {
    const s = sample(a, state.time);
    a.cur = s ? { s, st: a.p || a.ev.length ? lifeState(a, state.time) : 'ok' } : null;
  }
  if (c3.goal) {
    c3.tx += (c3.goal[0] - c3.tx) * 0.18;
    c3.ty += (c3.goal[1] - c3.ty) * 0.18;
    c3.tz += (c3.goal[2] - c3.tz) * 0.18;
    if (Math.hypot(c3.goal[0] - c3.tx, c3.goal[2] - c3.tz) < 5) c3.goal = null;
    else if (!state.playing) requestAnimationFrame(() => draw());
  }
  if (state.cameraMode === 'behind' && state.selected) camFollow(state.selected);
  else if (state.cameraMode === 'cmd') camFollow(cmdAt(state.time));
  else if (state.selected && state.selected.cur) {
    const s = state.selected.cur.s;
    c3.tx += (s[1] - c3.tx) * 0.15;
    c3.tz += (s[2] - c3.tz) * 0.15;
    c3.ty += (s[3] * state.heightScale - c3.ty) * 0.15;
  }
  for (const a of state.agents) a.hb = null;
  setup3dCam();
  if (GL.ok) glDraw();
  // terrain, painter's order (fallback without WebGL)
  if (terrain && !GL.ok) {
    const L = [-0.45, 0.8, -0.35];
    const Ln = Math.hypot(...L);
    const G = terrain.G;
    const list: [number, (typeof terrain.quads)[number]][] = [];
    for (const q of terrain.quads) {
      const X = terrain.x0 + (q.i + 0.5) * G;
      const Z = terrain.y0 + (q.j + 0.5) * G;
      const hc = (q.h[0] + q.h[1] + q.h[2] + q.h[3]) / 4;
      const dx = X - c3.pos[0];
      const dy = hc * state.heightScale - c3.pos[1];
      const dz = Z - c3.pos[2];
      const zc = dx * c3.f[0] + dy * c3.f[1] + dz * c3.f[2];
      if (zc < 40) continue;
      const xc = dx * c3.r[0] + dy * c3.r[1] + dz * c3.r[2];
      if (Math.abs((xc * c3.F) / zc) > W * 0.8 + (G * c3.F) / zc) continue;
      list.push([zc, q]);
    }
    list.sort((a, b) => b[0] - a[0]);
    for (const [, q] of list) {
      const X = terrain.x0 + q.i * G;
      const Z = terrain.y0 + q.j * G;
      const p = [P3(X, q.h[0], Z), P3(X + G, q.h[1], Z), P3(X + G, q.h[2], Z + G), P3(X, q.h[3], Z + G)];
      if (!p.every(v => v !== null)) continue;
      const gx = (((q.h[1] + q.h[2] - (q.h[0] + q.h[3])) / 2) * state.heightScale) / G;
      const gz = (((q.h[3] + q.h[2] - (q.h[0] + q.h[1])) / 2) * state.heightScale) / G;
      const nl = Math.hypot(gx, 1, gz);
      const lam = Math.max(0, (-gx * L[0] + L[1] - gz * L[2]) / (nl * Ln));
      const f = Math.max(0, Math.min(1, ((q.h[0] + q.h[2]) / 2 - terrain.lo) / (terrain.hi - terrain.lo || 1)));
      const li = Math.round(10 + 30 * lam + 10 * f);
      const col = `hsl(${opt.height ? 230 - 200 * f : 150 - 60 * f} ${opt.height ? 55 : 18}% ${li}%)`;
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]);
      for (let k = 1; k < 4; k++) ctx.lineTo(p[k][0], p[k][1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // objectives as pillars
  ctx.font = '700 13px Bahnschrift,"Arial Narrow",sans-serif';
  drawTerritories3D();
  for (const o of state.objectives) drawObjective3D(o);
  const ents3 = () => {
    drawPlayerUI3D();
    drawDefs3D();
    // trails
    if (opt.trails) {
      for (const a of state.players) {
        if (!a.cur || a.cur.st === 'dead' || skipA(a)) continue;
        ctx.strokeStyle = teamCol(a.t);
        ctx.lineWidth = a === state.selected ? 2.5 : 1.3;
        let prev: ScreenPoint | null = null;
        for (const s of a.tr) {
          if (s[0] < state.time - 4000) continue;
          if (s[0] > state.time) break;
          const p = P3(s[1], s[3] + 20, s[2]);
          if (p && prev) {
            ctx.globalAlpha = 0.1 + 0.5 * (1 - (state.time - s[0]) / 4000);
            ctx.beginPath();
            ctx.moveTo(prev[0], prev[1]);
            ctx.lineTo(p[0], p[1]);
            ctx.stroke();
          }
          prev = p;
        }
        ctx.globalAlpha = 1;
      }
    }
    // hits
    if (state.shots !== 'none') {
      const Hh = fight.hits;
      for (let i = lowerBound(Hh, state.time - SHOT); i < Hh.length && Hh[i].t <= state.time; i++) {
        const h = Hh[i];
        if (!shotFilter(h) || !skillVisible(h.sk)) continue;
        const miss = MISS.has(h.r);
        if (miss && !opt.misses) continue;
        const a = sample(h.s, h.t) || sample(h.own, h.t);
        const b = sample(h.d, h.t);
        if (!a || !b) continue;
        if (state.focusCircle && outF(a[1], a[2]) && outF(b[1], b[2])) continue;
        const p = P3(a[1], a[3] + 80, a[2]);
        const q = P3(b[1], b[3] + 80, b[2]);
        if (!p || !q) continue;
        const r = renderHit(h, p, q, c3.F / q[2], fogA((p[2] + q[2]) / 2));
        if (!r || r.dup) continue;
        const { hx, hy, fly, age, col } = r;
        if (fly >= 1 && opt.icons && (h.own === state.selected || (h.v >= 800 && q[2] < 5000))) {
          const im = icon(h.sk);
          if (im) drawIcon(im, hx, hy - 18 - 14 * age, 14, miss ? COLORS.mute : col, 1 - age);
        }
        ctx.globalAlpha = 1;
      }
    }
    // AoE fields and squad markers on the ground
    if (opt.aoe) {
      const F = fight.fx;
      let i = 0;
      while (i < F.length && F[i].t < state.time - 30000) i++;
      for (; i < F.length && F[i].t <= state.time; i++) {
        const f = F[i];
        if (state.time > f.t1 || !shotFilter({ own: f.own, d: null }, 'fx')) continue;
        const g = groundAt(f.x, f.y) ?? f.h;
        const pts: ScreenPoint[] = [];
        for (let k = 0; k < 20; k++) {
          const an = (k / 20) * Math.PI * 2;
          const pp = P3(f.x + Math.cos(an) * f.r, g + 10, f.y + Math.sin(an) * f.r);
          if (!pp) {
            pts.length = 0;
            break;
          }
          pts.push(pp);
        }
        if (!pts.length) continue;
        const col = teamCol(f.own.t);
        const fade = Math.min(1, (f.t1 - state.time) / 400);
        ctx.beginPath();
        pts.forEach((pp, k) => (k ? ctx.lineTo(pp[0], pp[1]) : ctx.moveTo(pp[0], pp[1])));
        ctx.closePath();
        ctx.globalAlpha = 0.08 * fade;
        ctx.fillStyle = col;
        ctx.fill();
        ctx.globalAlpha = 0.5 * fade;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }
    if (opt.marks && SPF !== 'others') {
      const last = new Map<number, GroundMarker>();
      for (const g of fight.gm) {
        if (g.t > state.time) break;
        last.set(g.i, g);
      }
      for (const g of last.values()) {
        if (g.rm) continue;
        const pp = P3(g.x, g.h + 150, g.y);
        if (!pp) continue;
        ctx.font = '700 22px sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#000a';
        ctx.strokeText(GMK[g.i] || '◆', pp[0] - 9, pp[1]);
        ctx.fillStyle = '#ff7ad9';
        ctx.fillText(GMK[g.i] || '◆', pp[0] - 9, pp[1]);
      }
    }
    drawAreas3D();
    drawTagRing3D();
    drawFocus3D();
    // players and npcs, far to near
    const ents: [depth: number, a: Agent, ground: number | null][] = [];
    for (const a of state.agents) {
      if (!a.cur || (!a.p && !(a.gad ? opt.siege || sumOn(a) : opt.npcs || sumOn(a)))) continue;
      if (!a.p && !a.gad && sumOn(a) && a.cur.st === 'dead') continue;
      const s = a.cur.s;
      const g = floorAt(s[1], s[2], s[3]);
      const p = P3(s[1], s[3], s[2]);
      if (!p) continue;
      a.scr = p;
      ents.push([p[2], a, g]);
    }
    for (const a of state.agents) if (!ents.some(e => e[1] === a)) a.scr = null;
    ents.sort((a, b) => b[0] - a[0]);
    for (const [zc, a, g] of ents) {
      if (skipA(a)) continue;
      const s = a.cur!.s;
      const p = a.scr!;
      const R = Math.max(a.p ? 3.5 : 2, Math.min(19, ((a.p ? 60 : 30) * c3.F) / zc));
      if (g !== null) {
        const gp = P3(s[1], g, s[2]);
        if (gp) {
          const air = s[3] - g > 40;
          if (air) {
            ctx.strokeStyle = '#ffffff55';
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            ctx.moveTo(gp[0], gp[1]);
            ctx.lineTo(p[0], p[1] - R);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          const sh = ctx.createRadialGradient(gp[0], gp[1], 0, gp[0], gp[1], R * 1.2);
          sh.addColorStop(0, '#000a');
          sh.addColorStop(1, '#0000');
          ctx.fillStyle = sh;
          ctx.beginPath();
          ctx.ellipse(gp[0], gp[1], R * 1.2, R * 0.5, 0, 0, 7);
          ctx.fill();
        }
      }
      if (a.gad) {
        if (!opt.siege && !sumOn(a)) continue;
        drawGadget(a, p[0], p[1] - R * 0.8, Math.max(5, R * 0.8));
        continue;
      }
      if (!a.p && sumOn(a)) {
        const top = P3(s[1], s[3] + mdHeight(sumKind(a), a.n) * 1.1, s[2]);
        if (top) {
          const px = Math.max(8, Math.min(260, p[1] - top[1]));
          const q = a._p3 ? a._p3 : null;
          if (q && Math.abs(p[0] - q) > 1.5) a._fl = p[0] < q;
          a._p3 = p[0];
          drawSumm(a, p[0], p[1], px, !!a._fl);
          continue;
        }
      }
      if (!a.p) {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = teamCol(a.t);
        ctx.beginPath();
        ctx.arc(p[0], p[1] - R, R, 0, 7);
        ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }
      const st = a.cur!.st;
      const fa = a === state.selected ? 1 : fogA(zc);
      let y = p[1] - R;
      let Rr = R;
      if (fa > 0.25) drawFace3D(a, s, g, st);
      const hd = opt.figures ? P3(s[1], s[3] + 95 / state.heightScale, s[2]) : null;
      if (hd && drawFigure(a, p, hd, st, fa)) {
        y = hd[1] - 8;
        Rr = 6;
        if (st !== 'dead') hpBar(a, p[0], hd[1] - 22, 6);
      } else {
        a.hb = [p[0] - R - 3, y - R - 3, p[0] + R + 3, y + R + 3];
        if (fa < 1) {
          ctx.save();
          ctx.globalAlpha = fa;
        }
        drawToken(a, p[0], y, R, st, true);
        if (fa < 1) ctx.restore();
      }
      {
        const R = Rr;
        drawPlayerExtras2D(a, p[0], y, R);
        if (a === state.selected) {
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p[0], y, R + 9, 0, 7);
          ctx.stroke();
        }
        if (
          opt.names &&
          !playerMarks.get(a)?.noname &&
          st !== 'dead' &&
          (a === state.selected || (a.sq && (R >= 7 || hd)))
        ) {
          ctx.globalAlpha = 1;
          label(dn(a), p[0] + R + (opt.boons ? 9 : 4), y - R + 2, a === state.selected);
        }
      }
      ctx.globalAlpha = 1;
    }
    // projectiles
    if (opt.proj && state.shots !== 'none') {
      const M = fight.missiles;
      let lo = 0;
      let hi = M.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (M[m].t0 < state.time - 12000) lo = m + 1;
        else hi = m;
      }
      for (let i = lo; i < M.length && M[i].t0 <= state.time; i++) {
        const m = M[i];
        if (
          state.time > m.t1 + 400 ||
          !shotFilter({ own: m.own, d: null, sk: m.sk }, 'proj') ||
          !skillVisible(m.sk) ||
          projStyle(m.sk) === 'hide'
        ) {
          continue;
        }
        const col = skillCol(m.sk, teamCol(m.own.t));
        if (state.time > m.t1) {
          if (!m.end) continue;
          const p = P3(m.end[0], m.end[2], m.end[1]);
          if (!p) continue;
          const f = (state.time - m.t1) / 400;
          if (m.kf.length > 1) {
            const pts = m.kf.map(k => P3(k[1], k[3], k[2]));
            if (pts.every(p => p !== null)) {
              ctx.globalAlpha = (1 - f) * 0.45;
              ctx.strokeStyle = col;
              ctx.lineWidth = 2;
              ctx.beginPath();
              pts.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
              ctx.stroke();
              ctx.globalAlpha = 1;
            }
          }
          ctx.globalAlpha = 1 - f;
          ctx.strokeStyle = m.hit ? col : COLORS.mute;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p[0], p[1], 3 + 9 * f, 0, 7);
          ctx.stroke();
          ctx.globalAlpha = 1;
          continue;
        }
        const g = mPos(m, state.time);
        if (!g) continue;
        {
          const gh = groundAt(g[0], g[1]);
          if (gh !== null) {
            const sp = P3(g[0], gh, g[1]);
            const tp = P3(g[0], g[2], g[1]);
            if (sp && tp) {
              ctx.globalAlpha = 0.55 * fogA(sp[2]);
              ctx.fillStyle = '#000';
              ctx.beginPath();
              ctx.ellipse(sp[0], sp[1], 4, 1.8, 0, 0, 7);
              ctx.fill();
              if (g[2] - gh > 140) {
                ctx.strokeStyle = col;
                ctx.globalAlpha = 0.35 * fogA(sp[2]);
                ctx.lineWidth = 1;
                ctx.setLineDash([2, 3]);
                ctx.beginPath();
                ctx.moveTo(sp[0], sp[1]);
                ctx.lineTo(tp[0], tp[1]);
                ctx.stroke();
                ctx.setLineDash([]);
              }
              ctx.globalAlpha = 1;
            }
          }
        }
        const p = P3(g[0], g[2], g[1]);
        const b = P3(
          g[0] - g[3] * Math.min(g[6], 260),
          g[2] - g[5] * Math.min(g[6], 260),
          g[1] - g[4] * Math.min(g[6], 260),
        );
        if (!p || !b) continue;
        ctx.globalAlpha = fogA(p[2]);
        const gr = ctx.createLinearGradient(b[0], b[1], p[0], p[1]);
        gr.addColorStop(0, col + '00');
        gr.addColorStop(1, col);
        ctx.strokeStyle = gr;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b[0], b[1]);
        ctx.lineTo(p[0], p[1]);
        ctx.stroke();
        renderProjHead(
          m,
          p[0],
          p[1],
          p[0] - b[0],
          p[1] - b[1],
          col,
          p[2] < 2000 ? 18 : 13,
          fogA(p[2]),
          !(p[2] < 4000 || m.own === state.selected),
        );
        ctx.globalAlpha = 1;
      }
    }
  };
  withSpot(ents3);
  // compass
  const cxp = W - 46 - (state.minimap ? 250 : 0);
  const cyp = H - safeB() - 46;
  const ang = Math.atan2(-c3.f[0], -c3.f[2]);
  ctx.fillStyle = '#12171acc';
  ctx.beginPath();
  ctx.arc(cxp, cyp, 24, 0, 7);
  ctx.fill();
  ctx.strokeStyle = COLORS.line;
  ctx.stroke();
  ctx.save();
  ctx.translate(cxp, cyp);
  ctx.rotate(ang);
  ctx.fillStyle = COLORS.ea;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(5, 0);
  ctx.lineTo(-5, 0);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 11px sans-serif';
  ctx.fillText('N', -4, -21 + 0);
  ctx.restore();
  ctx.fillStyle = COLORS.mute;
  ctx.font = '600 12px "Segoe UI",system-ui,sans-serif';
  ctx.fillText(
    `${GL.meshKind === 'imported' ? 'imported terrain' : GL.meshKind === 'real' ? (state.realMap && state.realMap.ni ? 'real ground, buildings and walls from the game files' : 'real ground and map picture from the game files') : 'terrain rebuilt from where players walked'}`,
    panelW() + 14,
    H - safeB() - 10,
  );
}
