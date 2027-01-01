// Draws dodges, blocks and invulnerability.
import { DEFC, DEFL, defVisible, defsNow } from '../fight/defenses.ts';
import { trackAt } from '../fight/merge.ts';
import { W2S } from './camera2d.ts';
import { ctx } from './canvas.ts';
import { facingAt } from './figures.ts';
import { skipA } from './spotlight.ts';
import { P3 } from '../render3d/camera3d.ts';
import { opt, state } from '../state.ts';
import type { Defense } from '../types.ts';

export function drawDefs2D() {
  if (!state.fight || opt.defs === false) return;
  for (const d of defsNow()) {
    const a = d.a;
    if (!defVisible(a) || skipA(a)) continue;
    const age = state.time - d.t0;
    const col = DEFC[d.k];
    const s = a.cur!.s;
    const [x, y] = W2S(s[1], s[2]);
    ctx.save();
    if (d.k === 'evade' || d.k === 'dodge') {
      // afterimages along their path
      const fade = 1 - Math.min(1, (state.time - d.t1) / 700);
      for (let k = 4; k >= 1; k--) {
        const p = trackAt(a.tr, state.time - k * 130);
        if (!p) continue;
        const [gx, gy] = W2S(p[1], p[2]);
        if (Math.hypot(gx - x, gy - y) < 4) continue;
        ctx.globalAlpha = Math.max(0, 0.55 - k * 0.11) * fade;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(gx, gy, 11, 0, 7);
        ctx.fill();
        ctx.globalAlpha *= 1.4;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      const f = Math.min(1, age / 450);
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.globalAlpha = Math.max(0.0, 1 - f) * 0.95;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, 13 + f * 20, 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 0.55 * fade;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.lineDashOffset = -state.time / 40;
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
    } else if (d.k === 'block') {
      // shield arc facing the attacker side
      const f = facingAt(a, state.time);
      const an = f ? Math.atan2(f[1], f[0]) : -Math.PI / 2;
      ctx.globalAlpha = 0.85 * (1 - Math.min(1, (state.time - d.t1) / 700));
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 17, an - 1, an + 1);
      ctx.stroke();
    } else if (d.k === 'invuln') {
      ctx.globalAlpha = 0.6 * (1 - Math.min(1, (state.time - d.t1) / 700));
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, 7);
      ctx.stroke();
    }
    defPop(x, y - 22, d, age);
    ctx.restore();
  }
}

function defPop(x: number, y: number, d: Defense, age: number) {
  if (d.k === 'miss' && d.a !== state.selected) return;
  const rise = Math.min(1, age / 1100);
  ctx.globalAlpha = age < 150 ? age / 150 : 1 - Math.max(0, (age - 650) / 450);
  ctx.setLineDash([]);
  ctx.font = `800 ${d.k === 'miss' ? 11 : 13}px "Segoe UI",system-ui,sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#000c';
  const txt = DEFL[d.k] + (d.n > 1 ? ' ×' + d.n : '');
  const yy = y - rise * 16;
  ctx.strokeText(txt, x, yy);
  ctx.fillStyle = DEFC[d.k];
  ctx.fillText(txt, x, yy);
  ctx.textAlign = 'left';
}

export function drawDefs3D() {
  if (!state.fight || opt.defs === false) return;
  for (const d of defsNow()) {
    const a = d.a;
    if (!defVisible(a) || skipA(a)) continue;
    const age = state.time - d.t0;
    const col = DEFC[d.k];
    const s = a.cur!.s;
    const head = P3(s[1], s[3] + 95, s[2]);
    if (!head) continue;
    ctx.save();
    if (d.k === 'evade' || d.k === 'dodge') {
      for (let k = 3; k >= 1; k--) {
        const p = trackAt(a.tr, state.time - k * 110);
        if (!p) continue;
        const f0 = P3(p[1], p[3], p[2]);
        const f1 = P3(p[1], p[3] + 70, p[2]);
        if (!f0 || !f1) continue;
        ctx.globalAlpha = Math.max(0, 0.45 - k * 0.1) * (1 - Math.min(1, (state.time - d.t1) / 700));
        ctx.strokeStyle = col;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(3, Math.min(14, (f0[1] - f1[1]) * 0.35));
        ctx.beginPath();
        ctx.moveTo(f0[0], f0[1]);
        ctx.lineTo(f1[0], f1[1]);
        ctx.stroke();
      }
      const ft = P3(s[1], s[3] + 5, s[2]);
      if (ft) {
        const f = Math.min(1, age / 350);
        ctx.globalAlpha = (1 - f) * 0.9;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(ft[0], ft[1], 14 + f * 22, (14 + f * 22) * 0.4, 0, 0, 7);
        ctx.stroke();
      }
    } else if (d.k === 'block' || d.k === 'invuln') {
      const m = P3(s[1], s[3] + 40, s[2]);
      if (m) {
        ctx.globalAlpha = 0.7 * (1 - Math.min(1, (state.time - d.t1) / 700));
        ctx.strokeStyle = col;
        ctx.lineWidth = d.k === 'block' ? 4 : 2;
        if (d.k === 'invuln') ctx.setLineDash([3, 3]);
        const r = Math.max(10, Math.abs(m[1] - head[1]) * 1.1);
        ctx.beginPath();
        d.k === 'block' ? ctx.arc(m[0], m[1], r, -2.4, -0.7) : ctx.arc(m[0], m[1], r, 0, 7);
        ctx.stroke();
      }
    }
    const ft0 = P3(s[1], s[3], s[2]);
    if (d.a === state.selected || (ft0 && ft0[1] - head[1] > 16)) defPop(head[0], head[1] - 6, d, age);
    ctx.restore();
  }
}
