// Ranger spirits: ghostly twisted trees on a rock.
import { ellipse, fillStroke, linearGradient, mdRGBA, mdShade, seededRandom, segment } from './draw.ts';
import type { Ctx } from '../types.ts';

export const SPIRITS: Record<string, [string, string] | undefined> = {
  'frost spirit': ['#bff3ff', '#59b9c9'],
  'sun spirit': ['#ffd27a', '#d98a1e'],
  'stone spirit': ['#e8d6a0', '#a08a4e'],
  'storm spirit': ['#d6b3ff', '#8a5bd6'],
  'water spirit': ['#9fe6ff', '#2e8fc9'],
};

export function mdSpiritTree(g: Ctx, name: string, t: number, big = false) {
  const [c1, c2] = SPIRITS[name] || ['#c8f5d8', '#4aa070'];
  const R = seededRandom(name.length * 97);
  const k = big ? 1.5 : 1;
  g.save();
  g.scale(k, k);
  g.shadowColor = c1;
  g.shadowBlur = 10;
  g.globalAlpha *= 0.92;
  // rock
  g.beginPath();
  g.moveTo(-22, 0);
  g.quadraticCurveTo(-24, -12, -12, -16);
  g.quadraticCurveTo(-2, -22, 10, -15);
  g.quadraticCurveTo(24, -10, 20, 0);
  g.closePath();
  fillStroke(g, linearGradient(g, 0, -20, 0, 0, mdRGBA(c1, 0.55), mdRGBA(c2, 0.35)), mdRGBA(c2, 0.8), 1.2);
  // trunk: twisted, leaning
  const sway = Math.sin(t * 1.3) * 1.5;
  g.beginPath();
  g.moveTo(-6, -14);
  g.bezierCurveTo(-16, -34, 6, -40, -4 + sway, -58);
  g.bezierCurveTo(-8, -66, 4, -72, 14 + sway, -74);
  g.lineTo(16 + sway, -70);
  g.bezierCurveTo(6, -66, 2, -60, 4 + sway, -54);
  g.bezierCurveTo(12, -40, 0, -30, 6, -14);
  g.closePath();
  fillStroke(g, linearGradient(g, -10, -70, 10, -14, mdRGBA(c1, 0.9), mdRGBA(c2, 0.75)), mdRGBA(c2, 0.9), 1);
  // branches + leaf clouds
  const br = [
    [-2, -46, -26, -56],
    [2, -58, 22, -60],
    [8, -70, 30, -80],
    [-4, -62, -22, -74],
    [12, -74, 2, -90],
  ];
  for (const [x0, y0, x1, y1] of br) {
    segment(g, x0 + sway * 0.5, y0, x1 + sway, y1, 2.2, mdRGBA(c2, 0.9));
    for (let i = 0; i < 5; i++) {
      ellipse(g, x1 + sway + (R() - 0.5) * 14, y1 + (R() - 0.5) * 8, 6 + R() * 5, 3.5 + R() * 2.5, R() - 0.5);
      fillStroke(g, mdRGBA(i % 2 ? c1 : mdShade(c1, -0.1), 0.5));
    }
  }
  // sparkles
  g.shadowBlur = 6;
  for (let i = 0; i < 6; i++) {
    const a = t * 1.5 + i * 1.1;
    const x = Math.cos(a) * 18 + (R() - 0.5) * 10;
    const y = -40 - ((t * 14 + i * 13) % 50);
    ellipse(g, x, y, 1.3, 1.3);
    fillStroke(g, mdRGBA('#ffffff', 0.85));
  }
  g.restore();
}

export function mdNatureSpirit(g: Ctx, t: number) {
  // Spirit of Nature: big glowing tree-creature
  const c1 = '#e8fbff';
  const c2 = '#7fd3e0';
  const b = Math.sin(t * 1.6) * 1.5;
  g.save();
  g.shadowColor = c1;
  g.shadowBlur = 14;
  g.globalAlpha *= 0.9;
  // legs (roots)
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 6, -40);
    g.quadraticCurveTo(s * 14, -20, s * 18, 0);
    g.lineTo(s * 10, 0);
    g.quadraticCurveTo(s * 8, -18, s * 1, -38);
    g.closePath();
    fillStroke(g, mdRGBA(c2, 0.8), mdRGBA('#3d8f9c', 0.8), 1);
  }
  // body
  g.beginPath();
  g.moveTo(-12, -40);
  g.bezierCurveTo(-18, -70, -8, -96 + b, 0, -100 + b);
  g.bezierCurveTo(8, -96 + b, 18, -70, 12, -40);
  g.closePath();
  fillStroke(g, linearGradient(g, 0, -100, 0, -40, mdRGBA(c1, 0.95), mdRGBA(c2, 0.8)), mdRGBA('#3d8f9c', 0.9), 1.2);
  // head + antlers
  ellipse(g, 4, -106 + b, 8, 7);
  fillStroke(g, mdRGBA(c1, 0.95), mdRGBA('#3d8f9c', 0.9), 1);
  ellipse(g, 8, -107 + b, 1.4, 1.4);
  fillStroke(g, '#1d5a66');
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(2, -110 + b);
    g.quadraticCurveTo(s * 14, -126 + b, s * 20, -140 + b);
    g.moveTo(s * 10, -122 + b);
    g.lineTo(s * 22, -124 + b);
    g.moveTo(s * 15, -132 + b);
    g.lineTo(s * 8, -142 + b);
    g.lineWidth = 2.4;
    g.strokeStyle = mdRGBA(c2, 0.95);
    g.lineCap = 'round';
    g.stroke();
    for (const [x, y] of [
      [s * 20, -140],
      [s * 22, -124],
      [s * 8, -142],
    ]) {
      ellipse(g, x, y + b, 6, 3.5);
      fillStroke(g, mdRGBA('#bff5d0', 0.6));
    }
  }
  // arms
  segment(g, -10, -78, -22, -54 + b, 5, mdRGBA(c2, 0.85));
  segment(g, 10, -78, 22, -56 - b, 5, mdRGBA(c2, 0.85));
  g.restore();
}
