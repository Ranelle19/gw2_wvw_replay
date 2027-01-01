// Guardian spirit weapons: glowing and see-through.
import { ellipse, fillStroke, linearGradient, poly, radialGradient, segment } from './draw.ts';
import type { Ctx } from '../types.ts';

export function mdSpiritWeapon(g: Ctx, name: string, t: number) {
  const f = Math.sin(t * 2) * 4;
  const c = '#7fe8ff';
  g.save();
  g.translate(0, -34 + f);
  g.shadowColor = c;
  g.shadowBlur = 14;
  g.globalAlpha *= 0.88;
  const fill = linearGradient(
    g,
    -8,
    -40,
    8,
    20,
    'rgba(220,250,255,.95)',
    'rgba(110,220,255,.7)',
    'rgba(40,150,210,.55)',
  );
  const line = 'rgba(30,140,200,.9)';
  if (/sword/.test(name)) {
    g.rotate(0.5);
    poly(g, [
      [-3.5, 10],
      [3.5, 10],
      [3, -36],
      [0, -44],
      [-3, -36],
    ]);
    fillStroke(g, fill, line);
    segment(g, -10, 10, 10, 10, 3.2, fill);
    segment(g, 0, 10, 0, 20, 3, fill);
  } else if (/hammer/.test(name)) {
    g.rotate(0.45);
    segment(g, 0, 24, 0, -30, 4, fill);
    poly(g, [
      [-15, -42],
      [15, -42],
      [15, -24],
      [-15, -24],
    ]);
    fillStroke(g, fill, line);
    segment(g, -15, -33, 15, -33, 1.2, line);
  } else if (/bow/.test(name)) {
    g.rotate(0.35);
    g.beginPath();
    g.moveTo(0, -34);
    g.quadraticCurveTo(18, 0, 0, 34);
    g.lineWidth = 4;
    g.strokeStyle = fill;
    g.stroke();
    segment(g, 0, -34, 0, 34, 1.2, 'rgba(230,252,255,.9)');
  } else if (/shield/.test(name)) {
    g.translate(0, 16);
    ellipse(g, 0, 0, 28, 26);
    fillStroke(
      g,
      radialGradient(g, 0, 0, 4, 28, 'rgba(200,250,255,.15)', 'rgba(120,225,255,.35)', 'rgba(60,190,240,.75)'),
      'rgba(150,240,255,.9)',
      1.6,
    );
    poly(g, [
      [-10, -12],
      [10, -12],
      [10, 0],
      [0, 12],
      [-10, 0],
    ]);
    fillStroke(g, fill, line);
  } else {
    ellipse(g, 0, 0, 10, 10);
    fillStroke(g, fill, line);
  }
  // wisps
  g.shadowBlur = 4;
  for (let i = 0; i < 5; i++) {
    const a = t * 2 + i * 1.3;
    ellipse(g, Math.cos(a) * 14, 20 + Math.sin(a * 1.3) * 6 + i * 3, 1.4, 1.4);
    fillStroke(g, 'rgba(200,250,255,.8)');
  }
  g.restore();
}
