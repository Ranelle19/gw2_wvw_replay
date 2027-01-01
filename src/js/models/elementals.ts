// Elementals.
import {
  TAU,
  ellipse,
  fillStroke,
  linearGradient,
  mdShade,
  poly,
  radialGradient,
  seededRandom,
  segment,
} from './draw.ts';
import type { Ctx } from '../types.ts';

export function mdFireElemental(g: Ctx, t: number, s = 1) {
  g.save();
  g.scale(s, s);
  g.shadowColor = '#ff8a1e';
  g.shadowBlur = 16;
  const f = (k: number) => Math.sin(t * 9 + k) * 2.5;
  // wings
  for (const d of [-1, 1]) {
    g.beginPath();
    g.moveTo(d * 4, -62);
    g.bezierCurveTo(d * 26, -96 + f(1), d * 48, -80, d * 42, -58 + f(2));
    g.bezierCurveTo(d * 34, -64, d * 30, -56, d * 28, -50);
    g.bezierCurveTo(d * 20, -58, d * 12, -52, d * 4, -50);
    g.closePath();
    fillStroke(
      g,
      linearGradient(g, 0, -96, 0, -50, 'rgba(255,230,140,.85)', 'rgba(255,120,20,.75)', 'rgba(190,40,10,.6)'),
    );
  }
  // body: tapering flame
  g.beginPath();
  g.moveTo(0, -2);
  g.bezierCurveTo(-10, -14 + f(3), -14, -40, -10, -58);
  g.bezierCurveTo(-6, -70, 6, -70, 10, -58);
  g.bezierCurveTo(14, -40, 10, -14 + f(4), 0, -2);
  g.closePath();
  fillStroke(g, linearGradient(g, 0, -70, 0, 0, '#fff3b0', '#ffb030', '#e8501a', 'rgba(150,30,10,.4)'));
  // head
  g.beginPath();
  g.moveTo(-6, -70);
  g.quadraticCurveTo(-8, -82, -2, -90 + f(5));
  g.quadraticCurveTo(0, -84, 2, -92 + f(6));
  g.quadraticCurveTo(8, -82, 6, -70);
  g.closePath();
  fillStroke(g, '#ffd36a');
  ellipse(g, 2, -76, 1.6, 1.4);
  fillStroke(g, '#fff');
  // arms
  segment(g, -8, -58, -16, -38 + f(7), 5, 'rgba(255,140,30,.9)');
  segment(g, 8, -58, 17, -40 + f(8), 5, 'rgba(255,140,30,.9)');
  g.restore();
}

export function mdAirElemental(g: Ctx, t: number, s = 1) {
  g.save();
  g.scale(s, s);
  g.translate(0, -46);
  g.shadowColor = '#8fe8ff';
  g.shadowBlur = 18;
  ellipse(g, 0, 0, 17, 17);
  fillStroke(g, radialGradient(g, 0, 0, 2, 18, '#ffffff', 'rgba(170,240,255,.85)', 'rgba(60,170,230,.35)'));
  const R = seededRandom(Math.floor(t * 12) + 5);
  g.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + t * 0.7;
    let x = Math.cos(a) * 14;
    let y = Math.sin(a) * 14;
    g.beginPath();
    g.moveTo(x, y);
    const down = k < 4;
    const len = down ? 44 : 24;
    for (let i = 1; i <= 5; i++) {
      x += ((Math.cos(a) * len) / 5) * (down ? 0.4 : 1) + (R() - 0.5) * 9;
      y += (down ? len / 5 : (Math.sin(a) * len) / 5) + (R() - 0.5) * 6;
      g.lineTo(x, y);
    }
    g.lineWidth = 1.8;
    g.strokeStyle = 'rgba(200,250,255,.9)';
    g.stroke();
  }
  g.restore();
}

export function mdWaterElemental(g: Ctx, t: number, s = 1) {
  g.save();
  g.scale(s, s);
  g.globalAlpha *= 0.85;
  g.shadowColor = '#5fe0ff';
  g.shadowBlur = 10;
  const w = Math.sin(t * 2.5) * 3;
  g.beginPath();
  g.moveTo(-6, 0);
  g.bezierCurveTo(-18 + w, -8, 10, -20, -2, -34);
  g.bezierCurveTo(-12, -48, -12, -66, -6, -74);
  g.bezierCurveTo(0, -80, 8, -76, 9, -66);
  g.bezierCurveTo(12, -50, 6, -40, 10, -28);
  g.bezierCurveTo(16, -14, 14 + w, -4, 8, 0);
  g.closePath();
  fillStroke(
    g,
    linearGradient(g, -10, -80, 10, 0, 'rgba(180,250,255,.9)', 'rgba(60,200,220,.8)', 'rgba(20,120,170,.6)'),
    'rgba(150,240,255,.8)',
    1,
  );
  ellipse(g, 1, -82, 6.5, 7.5);
  fillStroke(g, 'rgba(170,245,255,.9)', 'rgba(80,200,230,.9)', 1);
  ellipse(g, 4, -83, 1.3, 1.3);
  fillStroke(g, '#e8ffff');
  segment(g, -6, -66, -14, -46 + w, 4, 'rgba(120,230,250,.85)');
  segment(g, 7, -66, 16, -48 - w, 4, 'rgba(120,230,250,.85)');
  for (let i = 0; i < 4; i++) {
    ellipse(g, Math.sin(t * 2 + i) * 10, -12 - i * 16, 2, 1.4);
    fillStroke(g, 'rgba(230,255,255,.7)');
  }
  g.restore();
}

export function mdRockGolem(g: Ctx, t: number, s = 1, ice = false) {
  g.save();
  g.scale(s, s);
  const c = ice ? '#cfeaf6' : '#7d7462';
  const d = ice ? '#7fb6cf' : '#4c4538';
  const m = ice ? '#ffffff' : '#6f8a3a';
  const sw = Math.sin(t * 3) * 2;
  const rock = (x: number, y: number, rx: number, ry: number, r = 0) => {
    ellipse(g, x, y, rx, ry, r);
    fillStroke(g, linearGradient(g, x - rx, y - ry, x + rx, y + ry, mdShade(c, 0.25), c, mdShade(c, -0.2)), d, 1.4);
  };
  rock(-9, -10 + sw * 0.3, 7, 10);
  rock(9, -10 - sw * 0.3, 7, 10);
  rock(0, -46, 22, 20, 0.1);
  rock(-6, -34, 14, 10);
  rock(0, -72, 8, 7);
  rock(-24, -46, 8, 10);
  rock(-28, -28 + sw, 9, 9);
  rock(24, -48, 9, 11);
  rock(29, -28 - sw, 10, 10);
  if (ice) {
    for (const [x, y, h] of [
      [-10, -60, 14],
      [6, -62, 18],
      [18, -58, 12],
    ]) {
      poly(g, [
        [x - 3, y],
        [x + 3, y],
        [x, y - h],
      ]);
      fillStroke(g, 'rgba(230,250,255,.9)', '#7fb6cf', 1);
    }
  } else {
    ellipse(g, -8, -58, 6, 2.4);
    fillStroke(g, m);
    ellipse(g, 12, -52, 5, 2);
    fillStroke(g, m);
  }
  ellipse(g, 3, -73, 1.5, 1.5);
  fillStroke(g, ice ? '#2e8fc9' : '#ffb347');
  g.restore();
}
