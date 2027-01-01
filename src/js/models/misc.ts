// Other summons and objects.
import { mdEye, mdQuad } from './creatures.ts';
import { TAU, ellipse, fillStroke, linearGradient, poly, radialGradient, segment } from './draw.ts';
import { mdHuman } from './humanoid.ts';
import type { Ctx } from '../types.ts';

export function mdHound(g: Ctx, t: number) {
  mdQuad(
    g,
    {
      col: '#3a2a22',
      belly: '#5a3a2a',
      dk: '#1a120e',
      len: 62,
      h: 26,
      leg: 20,
      head: 11,
      snout: 1,
      ear: 'point',
      tail: 'bushy',
      tailc: '#ff8a1e',
      pat: 'glow',
      pc: '#ffb030',
      glowc: '#ff6a1a',
      ec: '#ffd36a',
      fang: true,
    },
    t,
  );
  g.save();
  g.shadowColor = '#ff8a1e';
  g.shadowBlur = 12;
  for (let i = 0; i < 5; i++) {
    const x = -24 + i * 12;
    g.beginPath();
    g.moveTo(x, -48);
    g.quadraticCurveTo(x + 3, -58 - Math.sin(t * 8 + i) * 4, x, -64);
    g.quadraticCurveTo(x + 6, -56, x + 4, -48);
    fillStroke(g, 'rgba(255,150,40,.8)');
  }
  g.restore();
}

export function mdBlackHole(g: Ctx, t: number) {
  g.save();
  g.translate(0, -30);
  for (let i = 0; i < 3; i++) {
    g.save();
    g.rotate(t * (1 + i * 0.4));
    ellipse(g, 0, 0, 26 - i * 5, 8 - i, 0);
    g.lineWidth = 2;
    g.strokeStyle = `rgba(${190 - i * 30},110,255,${0.7 - i * 0.15})`;
    g.stroke();
    g.restore();
  }
  ellipse(g, 0, 0, 12, 12);
  fillStroke(g, radialGradient(g, 0, 0, 2, 13, '#000', '#14051f', 'rgba(120,60,200,.8)'));
  g.restore();
}

export function mdPortal(g: Ctx, t: number) {
  g.save();
  g.translate(0, -36);
  g.shadowColor = '#c88aff';
  g.shadowBlur = 14;
  ellipse(g, 0, 0, 16, 30);
  fillStroke(
    g,
    radialGradient(g, 0, 0, 2, 30, 'rgba(40,10,60,.9)', 'rgba(120,60,200,.6)', 'rgba(200,140,255,.2)'),
    'rgba(220,170,255,.95)',
    2.4,
  );
  for (let i = 0; i < 6; i++) {
    const a = t * 2 + i;
    ellipse(g, Math.cos(a) * 12, Math.sin(a) * 24, 1.6, 1.6);
    fillStroke(g, '#fff');
  }
  g.restore();
}

export function mdTablet(g: Ctx, t: number) {
  g.save();
  g.translate(0, -34 + Math.sin(t * 2) * 3);
  g.shadowColor = '#7affb0';
  g.shadowBlur = 14;
  poly(g, [
    [-12, -18],
    [12, -18],
    [14, 16],
    [-14, 16],
  ]);
  fillStroke(g, linearGradient(g, 0, -18, 0, 16, '#e8f0e0', '#a8b89a'), '#5a6a4a', 1.4);
  g.beginPath();
  g.arc(0, -18, 12, Math.PI, TAU);
  fillStroke(g, '#e8f0e0', '#5a6a4a', 1.4);
  for (let i = 0; i < 4; i++) segment(g, -7, -6 + i * 6, 7, -6 + i * 6, 1.4, '#5aa070');
  g.restore();
}

export function mdRift(g: Ctx, t: number) {
  g.save();
  g.translate(0, -36);
  g.shadowColor = '#7ad3ff';
  g.shadowBlur = 14;
  poly(g, [
    [0, -30],
    [6, -12],
    [2, -4],
    [8, 10],
    [0, 30],
    [-4, 8],
    [-1, 0],
    [-7, -14],
  ]);
  fillStroke(g, linearGradient(g, 0, -30, 0, 30, '#ffffff', '#7ad3ff', '#7a5aff'), '#e8f6ff', 1.2);
  for (let i = 0; i < 5; i++) {
    const a = t * 1.5 + i * 1.3;
    ellipse(g, Math.cos(a) * 16, Math.sin(a * 1.2) * 26, 1.5, 1.5);
    fillStroke(g, '#bfe8ff');
  }
  g.restore();
}

export function mdMinion(g: Ctx, name: string, t: number) {
  const n = name;
  if (/flesh golem/.test(n)) {
    mdQuad(
      g,
      {
        col: '#b07a7a',
        belly: '#d6a0a0',
        len: 56,
        h: 40,
        leg: 18,
        legW: 12,
        head: 9,
        snout: 0.3,
        ear: 'none',
        tail: 'none',
        spikes: 6,
        sc: '#e8dcc8',
        ec: '#ff3b3b',
      },
      t,
    );
    return;
  }
  if (/bone fiend/.test(n)) {
    mdQuad(
      g,
      {
        col: '#d8ccb0',
        belly: '#efe6cf',
        dk: '#7a6e56',
        len: 50,
        h: 20,
        leg: 16,
        head: 9,
        snout: 0.9,
        ear: 'none',
        tail: 'lizard',
        spikes: 7,
        sc: '#bfb39a',
        ec: '#7affb0',
      },
      t,
    );
    return;
  }
  if (/shadow fiend/.test(n)) {
    g.save();
    g.globalAlpha *= 0.85;
    mdQuad(
      g,
      {
        col: '#2a2238',
        belly: '#3a3050',
        len: 52,
        h: 22,
        leg: 16,
        head: 10,
        snout: 0.7,
        ear: 'point',
        tail: 'lizard',
        ec: '#bf7aff',
        glowc: '#7a4aaa',
      },
      t,
    );
    g.restore();
    return;
  }
  if (/blood fiend/.test(n)) {
    g.save();
    g.translate(0, -36 + Math.sin(t * 3) * 3);
    ellipse(g, 0, 0, 12, 10);
    fillStroke(g, radialGradient(g, 0, 0, 2, 12, '#ff6a6a', '#9a1a1a'), '#5a0a0a', 1.2);
    for (let i = 0; i < 4; i++) segment(g, -6 + i * 4, 8, -8 + i * 5, 22 + Math.sin(t * 4 + i) * 3, 2, '#9a1a1a');
    mdEye(g, 4, -2, 2, '#ffe066');
    g.restore();
    return;
  }
  if (/bone minion/.test(n)) {
    mdHuman(g, { h: 52, cloth: '#d8ccb0', trim: '#7a6e56', skin: '#e8dcc8' }, t);
    return;
  }
  if (/flesh wurm/.test(n)) {
    g.beginPath();
    g.moveTo(-14, 0);
    g.quadraticCurveTo(-16, -30, 0, -40);
    g.quadraticCurveTo(14, -30, 10, 0);
    fillStroke(g, '#a06a6a', '#5a2a2a', 1.2);
    ellipse(g, 0, -40, 7, 6);
    fillStroke(g, '#5a1a1a');
    return;
  }
  mdHuman(g, { h: 70, cloth: '#5a5a62' }, t);
}

export function mdGeneric(g: Ctx, t: number, col?: string) {
  mdQuad(g, { col: col || '#8a8478', len: 50, h: 22, leg: 16, head: 9, snout: 0.8, ear: 'point', tail: 'long' }, t);
}
