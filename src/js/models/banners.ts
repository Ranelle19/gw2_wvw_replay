// Banners.
import { TAU, ellipse, fillStroke, linearGradient, mdShade, poly, segment } from './draw.ts';
import type { Ctx } from '../types.ts';

interface Banner {
  /** Cloth and trim. */
  c: string;
  c2: string;
  /** Emblem. */
  e: string;
  big?: boolean;
  wood?: boolean;
  /** Has a crossbar. */
  cross?: boolean;
}

const PLAIN: Banner = { c: '#7a6f5a', c2: '#3c362a', e: 'none' };

export const BANNERS: Record<string, Banner | undefined> = {
  'banner of strength': { c: '#b3202a', c2: '#6e0f15', e: 'sword' },
  'banner of discipline': { c: '#2f7d32', c2: '#174a19', e: 'target' },
  'banner of tactics': { c: '#1f5fa8', c2: '#0f3463', e: 'chevrons' },
  'banner of defense': { c: '#d0761c', c2: '#7a3f08', e: 'shield' },
  'battle standard': { c: '#e9e1c8', c2: '#b08d2e', e: 'wings', big: true },
  'spirit banner': { c: '#b8322c', c2: '#5e1210', e: 'flame', wood: true },
  'guild heroes banner': { c: '#2d6b3c', c2: '#c9a43a', e: 'crest', cross: true },
  banner: PLAIN,
};

function mdEmblem(g: Ctx, e: string, x: number, y: number, s: number, col: string) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = col;
  g.strokeStyle = col;
  switch (e) {
    case 'sword':
      poly(g, [
        [-1.6, 6],
        [1.6, 6],
        [1.3, -9],
        [0, -12],
        [-1.3, -9],
      ]);
      g.fill();
      segment(g, -5, 6, 5, 6, 2, col);
      segment(g, 0, 6, 0, 11, 2, col);
      break;
    case 'target':
      for (const r of [9, 5.5]) {
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.lineWidth = 2;
        g.stroke();
      }
      ellipse(g, 0, 0, 2, 2);
      g.fill();
      break;
    case 'chevrons':
      for (const d of [-5, 1, 7]) {
        g.beginPath();
        g.moveTo(-7, d);
        g.lineTo(0, d - 6);
        g.lineTo(7, d);
        g.lineWidth = 2.4;
        g.stroke();
      }
      break;
    case 'shield':
      poly(g, [
        [-7, -9],
        [7, -9],
        [7, 0],
        [0, 9],
        [-7, 0],
      ]);
      g.lineWidth = 2.2;
      g.stroke();
      segment(g, 0, -7, 0, 6, 1.6, col);
      break;
    case 'wings':
      g.beginPath();
      g.moveTo(0, 4);
      g.quadraticCurveTo(-6, -10, -13, -6);
      g.quadraticCurveTo(-9, -2, -10, 2);
      g.quadraticCurveTo(-5, 1, 0, 6);
      g.quadraticCurveTo(5, 1, 10, 2);
      g.quadraticCurveTo(9, -2, 13, -6);
      g.quadraticCurveTo(6, -10, 0, 4);
      g.fill();
      ellipse(g, 0, -4, 2.6, 2.6);
      g.fill();
      break;
    case 'flame':
      g.beginPath();
      g.moveTo(0, 9);
      g.quadraticCurveTo(-9, 2, -3, -6);
      g.quadraticCurveTo(-2, -1, 0, -2);
      g.quadraticCurveTo(-1, -8, 3, -12);
      g.quadraticCurveTo(9, -2, 6, 3);
      g.quadraticCurveTo(5, 8, 0, 9);
      g.fill();
      break;
    case 'crest':
      poly(g, [
        [-7, -9],
        [7, -9],
        [7, 1],
        [0, 9],
        [-7, 1],
      ]);
      g.fill();
      g.fillStyle = '#2d6b3c';
      ellipse(g, 0, -2, 3, 3);
      g.fill();
      break;
  }
  g.restore();
}

export function mdBanner(g: Ctx, name: string, t: number) {
  const b = BANNERS[name] || PLAIN;
  const H = b.big ? 112 : 96;
  const wv = Math.sin(t * 2.4) * 3;
  // pole
  const pc = b.wood ? '#6b4a2b' : '#4c4f54';
  segment(g, 0, 0, 0, -H, b.big ? 4 : 3.2, linearGradient(g, -2, 0, 2, 0, mdShade(pc, 0.3), pc));
  ellipse(g, 0, -1, 6, 2);
  fillStroke(g, '#00000044');
  if (b.cross) segment(g, -2, -H + 8, 30, -H + 8, 2.6, pc);
  // top ornament
  g.beginPath();
  g.moveTo(-4, -H);
  g.lineTo(0, -H - 12);
  g.lineTo(4, -H);
  g.closePath();
  fillStroke(g, '#d9b65c', '#8a6a1e', 1);
  ellipse(g, 0, -H, 4, 2.4);
  fillStroke(g, '#d9b65c');
  // cloth (hangs from the top, waves)
  const w = b.big ? 40 : 30;
  const top = -H + 4;
  const bot = -H + (b.big ? 78 : 64);
  g.beginPath();
  g.moveTo(2, top);
  g.lineTo(2 + w, top + wv * 0.3);
  g.quadraticCurveTo(2 + w + wv, (top + bot) / 2, 2 + w + wv * 0.5, bot - 8);
  if (b.big) {
    g.lineTo(2 + w * 0.75 + wv * 0.4, bot);
    g.lineTo(2 + w * 0.5 + wv * 0.4, bot - 9);
    g.lineTo(2 + w * 0.25 + wv * 0.3, bot);
  } else g.lineTo(2 + w / 2 + wv * 0.4, bot);
  g.lineTo(2, bot - 8);
  g.closePath();
  fillStroke(
    g,
    linearGradient(g, 2, 0, 2 + w, 0, mdShade(b.c, -0.15), b.c, mdShade(b.c, 0.18), mdShade(b.c, -0.1)),
    b.c2,
    1.8,
  );
  // trim
  segment(g, 2, top + 3, 2 + w, top + 3 + wv * 0.3, 2.2, b.c2, 'butt');
  if (b.e !== 'none') {
    mdEmblem(g, b.e, 2 + w / 2 + wv * 0.25, (top + bot) / 2 - 2, b.big ? 1.3 : 1, b.big ? '#b08d2e' : '#f3e7c4');
  }
}
