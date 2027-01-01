// Drawing helpers for the hand-drawn models. Models are side views with their feet at (0,0), facing right, up is -y.
import type { Ctx, Point } from '../types.ts';

export type Fill = string | CanvasGradient;

export const TAU = Math.PI * 2;

function mdHex(h: string) {
  h = h.replace('#', '');
  if (h.length === 3) {
    h = h
      .split('')
      .map(c => c + c)
      .join('');
  }
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function mdShade(h: string, k: number) {
  const c = mdHex(h).map(v => (k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  return (
    '#' +
    c
      .map(v =>
        Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

export function mdRGBA(h: string, a: number) {
  const c = mdHex(h);
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

export function ellipse(g: Ctx, x: number, y: number, rx: number, ry: number, r = 0) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), r, 0, TAU);
}

export function fillStroke(g: Ctx, f: Fill, s?: string | null, w = 1.4) {
  g.fillStyle = f;
  g.fill();
  if (s) {
    g.strokeStyle = s;
    g.lineWidth = w;
    g.lineJoin = 'round';
    g.stroke();
  }
}

export function linearGradient(g: Ctx, x0: number, y0: number, x1: number, y1: number, ...st: string[]) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  st.forEach((c, i) => gr.addColorStop(i / (st.length - 1), c));
  return gr;
}

export function radialGradient(g: Ctx, x: number, y: number, r0: number, r1: number, ...st: string[]) {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  st.forEach((c, i) => gr.addColorStop(i / (st.length - 1), c));
  return gr;
}

export function poly(g: Ctx, pts: Point[]) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.closePath();
}

export function segment(
  g: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  c: Fill,
  cap: CanvasLineCap = 'round',
) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.lineWidth = w;
  g.strokeStyle = c;
  g.lineCap = cap;
  g.stroke();
}

export function seededRandom(seed: number) {
  let s = seed >>> 0 || 1;
  return () =>
    ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), (s ^= s >>> 16) >>> 0) /
    4294967296;
}
