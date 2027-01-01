// Player tokens, health bars and labels.
import { COLORS, PROF_COLORS } from '../constants.js';
import { isUs, teamCol } from '../fight/sides.js';
import { classIcon } from '../fight/skills.js';
import { ctx } from './canvas.js';
import { hcol } from './ground2d.js';
import { SPF } from './spotlight.js';
import { opt, state } from '../state.js';

export function label(t, x, y, force) {
  ctx.font = '600 12px "Segoe UI",system-ui,sans-serif';
  const w = ctx.measureText(t).width;
  const r = [x - 1, y - 11, x + w + 1, y + 3];
  if (!force && SPF !== 'spot' && state.labels.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) {
    return;
  }
  state.labels.push(r);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#12171ad0';
  ctx.strokeText(t, x, y);
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(t, x, y);
}

export const valAt = (L, t, d) => {
  if (!L || !L.length || t < L[0][0]) return d;
  let lo = 0;
  let hi = L.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (L[m][0] <= t) lo = m;
    else hi = m - 1;
  }
  return L[lo][1];
};

export const hpAt = (a, t) => valAt(a.hp, t, 100);

export const barAt = (a, t) => valAt(a.br, t, 0);

export function dn(a) {
  if (!a) return '?';
  if (a.p) return isUs(a) || a.sq ? a.n : 'Enemy ' + a.sp;
  return a.n;
}

export function srcName(h) {
  return h.s !== h.own && h.s ? `${dn(h.own)}'s ${h.s.n}` : dn(h.own);
}

function tokenPath(x, y, R, enemy) {
  ctx.beginPath();
  if (enemy) {
    const r = R * 0.95;
    const k = R * 0.38;
    ctx.moveTo(x - r + k, y - r);
    ctx.arcTo(x + r, y - r, x + r, y + r, k);
    ctx.arcTo(x + r, y + r, x - r, y + r, k);
    ctx.arcTo(x - r, y + r, x - r, y - r, k);
    ctx.arcTo(x - r, y - r, x + r, y - r, k);
    ctx.closePath();
  } else ctx.arc(x, y, R, 0, 7);
}

export function hpBar(a, x, y, R) {
  const hp = hpAt(a, state.time);
  const br = barAt(a, state.time);
  if (hp >= 99.5 && br <= 0) return;
  const w = Math.max(18, R * 2.4);
  const h = 4;
  const x0 = x - w / 2;
  const y0 = y + R + 4;
  ctx.fillStyle = '#000000b0';
  ctx.fillRect(x0 - 1, y0 - 1, w + 2, h + 2);
  ctx.fillStyle = hp > 60 ? '#5bd46b' : hp > 30 ? '#f0b43c' : '#ff5f5a';
  ctx.fillRect(x0, y0, w * Math.max(0, Math.min(1, hp / 100)), h);
  if (br > 0) {
    ctx.fillStyle = '#f4e7b8';
    ctx.fillRect(x0, y0, w * Math.min(1, br / 100), 1.6);
  }
}

export const darker = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(((n >> 16) & 255) * f) | 0},${(((n >> 8) & 255) * f) | 0},${((n & 255) * f) | 0})`;
};

export function drawToken(a, x, y, R, st, shade) {
  const enemy = !isUs(a);
  const base = opt.height && a.cur ? hcol(a.cur.s[3]) : PROF_COLORS[a.pr] || '#aaaaaa';
  const im = opt.cls && R >= 5.5 ? classIcon(a) : null;
  const dead = st === 'dead';
  const down = st === 'down';
  const A0 = ctx.globalAlpha;
  ctx.globalAlpha = A0 * (dead ? 0.4 : 1);
  const fill = dead ? '#3a4246' : im && base[0] === '#' ? darker(base, 0.42) : base;
  ctx.save();
  ctx.shadowColor = '#000000c0';
  ctx.shadowBlur = shade ? 6 : 4;
  ctx.shadowOffsetY = 1;
  if (shade && !dead) {
    const gr = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R * 1.1);
    gr.addColorStop(0, im ? '#ffffff55' : '#ffffffcc');
    gr.addColorStop(0.35, fill);
    gr.addColorStop(1, base[0] === '#' ? darker(base, im ? 0.28 : 0.6) : fill);
    ctx.fillStyle = gr;
  } else ctx.fillStyle = fill;
  tokenPath(x, y, R, enemy);
  ctx.fill();
  ctx.restore();
  if (im && !dead) {
    const s = R * (enemy ? 1.45 : 1.5);
    ctx.save();
    tokenPath(x, y, R, enemy);
    ctx.clip();
    if (down) ctx.globalAlpha = A0 * 0.55;
    ctx.drawImage(im, x - s / 2, y - s / 2, s, s);
    ctx.restore();
  } else if (opt.cls && R >= 8 && !dead) {
    ctx.fillStyle = '#000000c0';
    ctx.font = `700 ${Math.round(R * 0.9)}px Bahnschrift,"Arial Narrow",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((a.sp || '?').slice(0, 2), x, y + 0.5);
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }
  ctx.strokeStyle = teamCol(a.t);
  ctx.lineWidth = a.sq ? 3 : 2;
  tokenPath(x, y, R, enemy);
  ctx.stroke();
  if (down) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
    ctx.strokeStyle = COLORS.eb;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = A0 * (0.5 + 0.5 * pulse);
    tokenPath(x, y, R + 4 + 2 * pulse, enemy);
    ctx.stroke();
    ctx.globalAlpha = A0;
    if (R >= 6) {
      ctx.font = '800 10px Bahnschrift,"Arial Narrow",sans-serif';
      const w = ctx.measureText('DOWN').width + 6;
      ctx.fillStyle = COLORS.eb;
      ctx.fillRect(x - w / 2, y - R - 17, w, 12);
      ctx.fillStyle = '#1a1200';
      ctx.fillText('DOWN', x - w / 2 + 3, y - R - 8);
    }
  }
  if (dead) {
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    const r = R * 0.6;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
  ctx.globalAlpha = A0;
  if (!dead && (R >= 6 || a === state.selected)) hpBar(a, x, y, R);
}
