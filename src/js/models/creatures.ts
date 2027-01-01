// Body plans for animals.
import {
  TAU,
  ellipse,
  fillStroke,
  linearGradient,
  mdRGBA,
  mdShade,
  poly,
  radialGradient,
  seededRandom,
  segment,
} from './draw.ts';
import type { Ctx } from '../types.ts';

/** The shape and colours of an animal. Each body plan uses some of them. */
export interface Body {
  col: string;
  belly?: string;
  pat?: string;
  pc?: string;
  ear?: string;
  tail?: string;
  ec?: string;
  sc?: string;
  dk?: string;
  bc?: string;
  lc?: string;
  crest?: string;
  muzzle?: string;
  tipc?: string;
  mane?: string;
  hc?: string;
  mark?: string;
  plates?: string;
  wc?: string;
  spark?: string;
  glow?: string;
  horn?: string;
  glowc?: string;
  shell?: string;
  armor?: string;
  tailc?: string;
  tc?: string;
  len?: number;
  h?: number;
  leg?: number;
  head?: number;
  snout?: number;
  seed?: number;
  tusk?: number;
  spikes?: number;
  legW?: number;
  tailW?: number;
  alt?: number;
  bw?: number;
  bh?: number;
  beak?: number;
  neck?: number;
  tl?: number;
  hx?: number;
  k?: number;
  hoof?: boolean;
  fang?: boolean;
  fly?: boolean;
  fin?: boolean;
  teeth?: boolean;
  hook?: boolean;
  owl?: boolean;
  rainbow?: boolean;
  smoke?: boolean;
  fire?: boolean;
  cannon?: boolean;
  blade?: boolean;
  sting?: boolean;
  walk?: boolean;
  leaves?: string[];
  wings?: string;
}

export function mdEye(g: Ctx, x: number, y: number, r = 1.6, c = '#1b1b1b') {
  ellipse(g, x, y, r, r);
  fillStroke(g, c);
  ellipse(g, x + r * 0.35, y - r * 0.35, r * 0.35, r * 0.35);
  fillStroke(g, '#ffffffcc');
}

function mdPattern(g: Ctx, p: Body, cx: number, cy: number, rx: number, ry: number) {
  if (!p.pat) return;
  g.save();
  ellipse(g, cx, cy, rx, ry);
  g.clip();
  const R = seededRandom(p.seed || 7);
  if (p.pat === 'stripes') {
    for (let x = cx - rx; x < cx + rx; x += 7) {
      g.beginPath();
      g.moveTo(x, cy - ry);
      g.quadraticCurveTo(x + 4, cy, x - 1, cy + ry * 0.4);
      g.lineWidth = 2.6;
      g.strokeStyle = p.pc || '#1a1410';
      g.stroke();
    }
  } else if (p.pat === 'spots' || p.pat === 'rosettes') {
    for (let i = 0; i < 22; i++) {
      const x = cx + (R() - 0.5) * rx * 2;
      const y = cy + (R() - 0.6) * ry * 1.6;
      ellipse(g, x, y, 2 + R() * 1.6, 1.6 + R());
      if (p.pat === 'rosettes') {
        g.lineWidth = 1.2;
        g.strokeStyle = p.pc || '#2a1d10';
        g.stroke();
      } else fillStroke(g, p.pc || '#2a1d10');
    }
  } else if (p.pat === 'bands') {
    for (let x = cx - rx; x < cx + rx; x += 10) {
      g.fillStyle = p.pc || p.col;
      g.fillRect(x, cy - ry, 4, ry * 2);
    }
  } else if (p.pat === 'scales') {
    for (let x = cx - rx; x < cx + rx; x += 5) {
      for (let y = cy - ry; y < cy + ry; y += 5) {
        g.beginPath();
        g.arc(x + ((y / 5) % 2) * 2.5, y, 2.6, 0, Math.PI);
        g.lineWidth = 0.8;
        g.strokeStyle = p.pc || mdShade(p.col, -0.35);
        g.stroke();
      }
    }
  } else if (p.pat === 'glow') {
    for (let i = 0; i < 9; i++) {
      const x = cx + (R() - 0.5) * rx * 1.8;
      const y = cy + (R() - 0.5) * ry * 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (R() - 0.5) * 10, y + (R() - 0.5) * 8);
      g.lineWidth = 1.6;
      g.strokeStyle = p.pc || '#ffb030';
      g.stroke();
    }
  }
  g.restore();
}

function mdLeg(
  g: Ctx,
  x: number,
  top: number,
  len: number,
  w: number,
  col: string,
  dk: string,
  paw: boolean,
  bend = 0,
  hoof = false,
) {
  g.beginPath();
  g.moveTo(x - w / 2, top);
  g.quadraticCurveTo(x - w / 2 + bend, top + len * 0.55, x - w * 0.38, -1);
  g.lineTo(x + w * 0.42, -1);
  g.quadraticCurveTo(x + w / 2 + bend, top + len * 0.55, x + w / 2, top);
  g.closePath();
  fillStroke(g, col, dk, 1);
  if (hoof) {
    poly(g, [
      [x - w * 0.42, -4],
      [x + w * 0.45, -4],
      [x + w * 0.5, 0],
      [x - w * 0.45, 0],
    ]);
    fillStroke(g, '#2a2420');
  } else if (paw) {
    ellipse(g, x + w * 0.2, -1.5, w * 0.62, 2.2);
    fillStroke(g, col, dk, 0.8);
  }
}

function mdTail(g: Ctx, p: Body, x: number, y: number, col: string, dk: string, t: number) {
  const tl = p.tail;
  if (!tl || tl === 'none') return;
  const sw = Math.sin(t * 4) * 3;
  g.lineCap = 'round';
  if (tl === 'long' || tl === 'cat') {
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x - 14, y + 4, x - 22, y - 10 + sw, x - 26, y - 20 + sw);
    g.lineWidth = p.tailW || 4;
    g.strokeStyle = col;
    g.stroke();
    if (p.tipc) {
      ellipse(g, x - 26, y - 20 + sw, 2.6, 2.6);
      fillStroke(g, p.tipc);
    }
  } else if (tl === 'bushy') {
    g.beginPath();
    g.moveTo(x + 2, y - 3);
    g.bezierCurveTo(x - 10, y - 8 + sw, x - 22, y - 2 + sw, x - 26, y + 8 + sw);
    g.bezierCurveTo(x - 18, y + 10, x - 8, y + 6, x + 2, y + 3);
    g.closePath();
    fillStroke(g, col, dk, 1);
    if (p.tipc) {
      ellipse(g, x - 24, y + 7 + sw, 3.5, 2.5, 0.6);
      fillStroke(g, p.tipc);
    }
  } else if (tl === 'short') {
    ellipse(g, x - 3, y - 2, 4, 3, -0.5);
    fillStroke(g, col, dk, 1);
  } else if (tl === 'lizard' || tl === 'drake') {
    g.beginPath();
    g.moveTo(x + 2, y - 5);
    g.quadraticCurveTo(x - 20, y - 2 + sw, x - 38, y + 14 + sw);
    g.quadraticCurveTo(x - 18, y + 6, x + 2, y + 5);
    g.closePath();
    fillStroke(g, col, dk, 1);
    if (tl === 'drake') {
      for (let i = 0; i < 4; i++) {
        poly(g, [
          [x - 6 - i * 8, y - 3 + i * 3],
          [x - 10 - i * 8, y - 9 + i * 3],
          [x - 13 - i * 8, y - 1 + i * 3],
        ]);
        fillStroke(g, p.sc || dk);
      }
    }
  } else if (tl === 'curl') {
    g.beginPath();
    g.arc(x - 5, y - 4, 4, 0, TAU * 0.8);
    g.lineWidth = 2.4;
    g.strokeStyle = col;
    g.stroke();
  } else if (tl === 'club') {
    segment(g, x, y, x - 22, y - 6 + sw, 5, col);
    ellipse(g, x - 24, y - 7 + sw, 5, 4);
    fillStroke(g, dk);
  } else if (tl === 'leaf') {
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x - 12, y - 14, x - 22, y - 6 + sw, x - 30, y - 18 + sw);
    g.lineWidth = 3;
    g.strokeStyle = col;
    g.stroke();
    for (let i = 0; i < 4; i++) {
      ellipse(g, x - 8 - i * 6, y - 10 - i * 2 + sw * 0.5, 4, 2.2, 0.6);
      fillStroke(g, p.lc || '#5fae3c');
    }
  }
}

function mdHead(g: Ctx, p: Body, hx: number, hy: number, col: string, dk: string) {
  const hs = p.head || 10;
  const sn = p.snout ?? 0.9;
  // ears behind
  const ear = p.ear || 'point';
  if (ear === 'point') {
    poly(g, [
      [hx - hs * 0.5, hy - hs * 0.55],
      [hx - hs * 0.2, hy - hs * 1.5],
      [hx + hs * 0.15, hy - hs * 0.65],
    ]);
    fillStroke(g, col, dk, 1);
  } else if (ear === 'round') {
    ellipse(g, hx - hs * 0.3, hy - hs * 0.8, hs * 0.33, hs * 0.33);
    fillStroke(g, col, dk, 1);
  } else if (ear === 'long') {
    ellipse(g, hx - hs * 0.5, hy - hs * 1.2, hs * 0.22, hs * 0.7, -0.4);
    fillStroke(g, col, dk, 1);
  } else if (ear === 'tuft') {
    poly(g, [
      [hx - hs * 0.5, hy - hs * 0.5],
      [hx - hs * 0.25, hy - hs * 1.7],
      [hx + hs * 0.1, hy - hs * 0.6],
    ]);
    fillStroke(g, col, dk, 1);
    segment(g, hx - hs * 0.25, hy - hs * 1.7, hx - hs * 0.2, hy - hs * 2.1, 1.2, '#111');
  }
  if (p.mane) {
    ellipse(g, hx - hs * 0.35, hy + hs * 0.1, hs * 1.45, hs * 1.4);
    fillStroke(g, p.mane, mdShade(p.mane, -0.35), 1);
  }
  // head + snout
  ellipse(g, hx, hy, hs, hs * 0.85);
  fillStroke(g, linearGradient(g, hx, hy - hs, hx, hy + hs, mdShade(col, 0.12), col), dk, 1.2);
  if (sn > 0) {
    ellipse(g, hx + hs * 0.85, hy + hs * 0.22, hs * 0.62 * sn + 2, hs * 0.45);
    fillStroke(g, p.muzzle || mdShade(col, 0.25), dk, 1);
    ellipse(g, hx + hs * (0.85 + 0.55 * sn), hy + hs * 0.05, hs * 0.16, hs * 0.13);
    fillStroke(g, '#1a1a1a');
  }
  if (p.beak) {
    poly(g, [
      [hx + hs * 0.6, hy - hs * 0.2],
      [hx + hs * (1.2 + p.beak), hy + hs * 0.15],
      [hx + hs * 0.6, hy + hs * 0.45],
    ]);
    fillStroke(g, p.bc || '#e0a030', mdShade(p.bc || '#e0a030', -0.4), 1);
  }
  mdEye(g, hx + hs * 0.32, hy - hs * 0.2, Math.max(1.2, hs * 0.16), p.ec || '#1b1b1b');
  if (p.tusk) {
    g.beginPath();
    g.moveTo(hx + hs * 0.9, hy + hs * 0.4);
    g.quadraticCurveTo(hx + hs * 1.6, hy + hs * 0.4, hx + hs * 1.5, hy - hs * 0.3);
    g.lineWidth = p.tusk;
    g.strokeStyle = '#efe6cf';
    g.lineCap = 'round';
    g.stroke();
  }
  if (p.horn) {
    g.beginPath();
    g.moveTo(hx - hs * 0.1, hy - hs * 0.7);
    g.quadraticCurveTo(hx - hs * 0.6, hy - hs * 2, hx - hs * 1.4, hy - hs * 2.1);
    g.lineWidth = 3;
    g.strokeStyle = p.horn;
    g.lineCap = 'round';
    g.stroke();
    g.beginPath();
    g.moveTo(hx + hs * 0.15, hy - hs * 0.75);
    g.quadraticCurveTo(hx - hs * 0.2, hy - hs * 1.8, hx - hs * 0.7, hy - hs * 2.3);
    g.stroke();
  }
  if (p.fang) {
    poly(g, [
      [hx + hs * 1.1, hy + hs * 0.55],
      [hx + hs * 1.25, hy + hs * 0.55],
      [hx + hs * 1.17, hy + hs * 0.95],
    ]);
    fillStroke(g, '#fff');
  }
  if (p.crest) {
    for (let i = 0; i < 4; i++) {
      poly(g, [
        [hx - hs * 0.6 + i * hs * 0.35, hy - hs * 0.7],
        [hx - hs * 0.9 + i * hs * 0.35, hy - hs * 1.5 - (i % 2) * hs * 0.3],
        [hx - hs * 0.3 + i * hs * 0.35, hy - hs * 0.8],
      ]);
      fillStroke(g, p.crest);
    }
  }
}

export function mdQuad(g: Ctx, p: Body, t: number) {
  const L = p.len || 60;
  const H = p.h || 26;
  const leg = p.leg || 20;
  const lw = p.legW || 7;
  const col = p.col;
  const dk = p.dk || mdShade(col, -0.4);
  const lt = p.belly || mdShade(col, 0.3);
  const gait = Math.sin(t * 7) * (p.walk ? 3 : 0);
  const by = -(leg + H * 0.42);
  const bx = 0;
  const far = mdShade(col, -0.22);
  // far legs
  mdLeg(g, bx + L * 0.3 + 2, by + H * 0.2, leg, lw, far, dk, !p.hoof, gait, p.hoof);
  mdLeg(g, bx - L * 0.3 + 2, by + H * 0.2, leg, lw * 1.05, far, dk, !p.hoof, -gait, p.hoof);
  mdTail(g, p, bx - L * 0.46, by - H * 0.12, p.tailc || col, dk, t);
  // wings behind body
  if (p.wings) {
    g.save();
    g.globalAlpha *= 0.9;
    g.beginPath();
    g.moveTo(bx - 4, by - H * 0.35);
    g.bezierCurveTo(bx - 10, by - H * 1.8 + gait, bx + 20, by - H * 2.4 + gait, bx + 18, by - H * 0.5);
    g.closePath();
    fillStroke(g, p.wings, mdShade(p.wings, -0.4), 1);
    g.restore();
  }
  // body
  ellipse(g, bx, by, L * 0.5, H * 0.5);
  fillStroke(g, linearGradient(g, 0, by - H * 0.5, 0, by + H * 0.5, mdShade(col, 0.1), col, lt), dk, 1.4);
  mdPattern(g, p, bx, by, L * 0.5, H * 0.5);
  if (p.shell) {
    g.beginPath();
    g.ellipse(bx - 2, by - H * 0.15, L * 0.56, H * 0.72, 0, Math.PI, TAU);
    g.closePath();
    fillStroke(
      g,
      linearGradient(g, 0, by - H * 0.9, 0, by, mdShade(p.shell, 0.2), p.shell),
      mdShade(p.shell, -0.45),
      1.6,
    );
    for (let i = -2; i <= 2; i++) {
      poly(g, [
        [bx + i * L * 0.18 - L * 0.07, by - H * 0.2],
        [bx + i * L * 0.18, by - H * 0.62 + Math.abs(i) * H * 0.12],
        [bx + i * L * 0.18 + L * 0.07, by - H * 0.2],
      ]);
      g.lineWidth = 1;
      g.strokeStyle = mdShade(p.shell, -0.45);
      g.stroke();
    }
    if (p.cannon) {
      segment(g, bx - L * 0.05, by - H * 0.72, bx + L * 0.3, by - H * 1.1, 6, '#4f4a44');
      ellipse(g, bx - L * 0.05, by - H * 0.72, 6, 5);
      fillStroke(g, '#6b5a3a');
    }
  }
  if (p.spikes) {
    for (let i = 0; i < 7; i++) {
      const x = bx - L * 0.36 + i * L * 0.11;
      poly(g, [
        [x - 3, by - H * 0.42],
        [x + 1, by - H * 0.42 - p.spikes - (i % 2) * 3],
        [x + 4, by - H * 0.4],
      ]);
      fillStroke(g, p.sc || mdShade(col, -0.3));
    }
  }
  if (p.leaves) {
    for (let i = 0; i < 9; i++) {
      ellipse(g, bx - L * 0.4 + i * L * 0.1, by - H * 0.45 - (i % 2) * 3, 5, 3, ((i % 3) - 1) * 0.6);
      fillStroke(g, p.leaves[i % p.leaves.length]);
    }
  }
  if (p.armor) {
    poly(g, [
      [bx - L * 0.3, by - H * 0.5],
      [bx + L * 0.32, by - H * 0.5],
      [bx + L * 0.36, by + H * 0.05],
      [bx - L * 0.34, by + H * 0.05],
    ]);
    fillStroke(g, linearGradient(g, 0, by - H * 0.5, 0, by, '#c9ccd0', '#7d838a'), '#4d535a', 1.2);
    segment(g, bx - L * 0.3, by - H * 0.2, bx + L * 0.33, by - H * 0.2, 1.4, p.armor);
  }
  if (p.smoke) {
    for (let i = 0; i < 6; i++) {
      const a = t * 2 + i;
      ellipse(g, bx - L * 0.3 + i * L * 0.12, by - H * 0.6 - Math.abs(Math.sin(a)) * 6, 5, 4);
      fillStroke(g, 'rgba(60,60,70,.45)');
    }
  }
  // near legs
  mdLeg(g, bx + L * 0.3, by + H * 0.25, leg, lw, col, dk, !p.hoof, -gait, p.hoof);
  mdLeg(g, bx - L * 0.3, by + H * 0.25, leg, lw * 1.05, col, dk, !p.hoof, gait, p.hoof);
  // neck + head
  const nk = p.neck || 6;
  const hx = bx + L * 0.5 + (p.hx || 2);
  const hy = by - H * 0.32 - nk;
  if (nk > 3) {
    g.beginPath();
    g.moveTo(bx + L * 0.32, by - H * 0.38);
    g.quadraticCurveTo(hx - 2, hy - 4, hx + 2, hy + 2);
    g.lineTo(hx - 2, hy + (p.head || 10) * 0.9);
    g.quadraticCurveTo(bx + L * 0.42, by, bx + L * 0.3, by + H * 0.2);
    g.closePath();
    fillStroke(g, col, dk, 1.2);
  }
  mdHead(g, p, hx, hy, col, dk);
  if (p.glowc) {
    g.save();
    g.shadowColor = p.glowc;
    g.shadowBlur = 10;
    ellipse(g, bx, by, L * 0.3, H * 0.2);
    fillStroke(g, mdRGBA(p.glowc, 0.25));
    g.restore();
  }
}

export function mdBird(g: Ctx, p: Body, t: number) {
  const kk = p.k || (p.fly ? 1.7 : 1);
  g.save();
  g.scale(kk, kk);
  mdBird0(g, p.fly ? Object.assign({}, p, { alt: (((p.alt || 44) * 0.62) / kk) * 1.4 }) : p, t);
  g.restore();
}

function mdBird0(g: Ctx, p: Body, t: number) {
  const col = p.col;
  const dk = p.dk || mdShade(col, -0.4);
  const lt = p.belly || mdShade(col, 0.3);
  const fl = p.fly;
  const flap = Math.sin(t * (fl ? 10 : 3));
  g.save();
  if (fl) g.translate(0, -(p.alt || 44) + Math.sin(t * 2) * 3);
  const bw = p.bw || 16;
  const bh = p.bh || 12;
  const leg = fl ? 0 : p.leg || 18;
  const by = fl ? 0 : -(leg + bh * 0.7);
  if (!fl) {
    segment(g, -3, by + bh * 0.5, -4, 0, 2.4, p.lc || '#c79a3a');
    segment(g, 4, by + bh * 0.5, 5, 0, 2.4, p.lc || '#c79a3a');
    segment(g, -7, 0, 2, 0, 2, p.lc || '#c79a3a');
    segment(g, 1, 0, 10, 0, 2, p.lc || '#c79a3a');
  }
  // tail feathers
  poly(g, [
    [-bw * 0.8, by - 2],
    [-bw * 1.6 - (p.tl || 0), by - 6 - (p.tl || 0) * 0.3],
    [-bw * 1.5 - (p.tl || 0), by + 4],
    [-bw * 0.8, by + 4],
  ]);
  fillStroke(g, p.tc || dk, dk, 1);
  if (p.fire) {
    g.save();
    g.shadowColor = '#ff8a1e';
    g.shadowBlur = 12;
    for (let i = 0; i < 3; i++) {
      poly(g, [
        [-bw * 0.8, by],
        [-bw * 2.4 - i * 4, by - 10 + i * 8 + flap * 3],
        [-bw * 0.9, by + 3],
      ]);
      fillStroke(g, ['#ffd36a', '#ff8a1e', '#e0401a'][i]);
    }
    g.restore();
  }
  // far wing
  const wing = (o: number, a: number) => {
    g.save();
    g.globalAlpha *= a;
    g.beginPath();
    g.moveTo(-bw * 0.2, by - bh * 0.3);
    if (fl) {
      g.quadraticCurveTo(-bw * 0.4, by - bh * 2.6 * flap - 6, bw * 0.5 + o, by - bh * 3 * flap - 8);
      g.quadraticCurveTo(bw * 0.3, by - bh * 0.6, bw * 0.4, by - bh * 0.1);
    } else {
      g.quadraticCurveTo(-bw * 1.2, by - bh * 0.4, -bw * 0.9, by + bh * 0.3);
      g.lineTo(bw * 0.3, by + bh * 0.1);
    }
    g.closePath();
    fillStroke(g, p.wc || mdShade(col, -0.1), dk, 1);
    g.restore();
  };
  if (fl) wing(-6, 0.75);
  ellipse(g, 0, by, bw, bh);
  fillStroke(g, linearGradient(g, 0, by - bh, 0, by + bh, mdShade(col, 0.1), col, lt), dk, 1.2);
  if (p.pat) mdPattern(g, p, 0, by, bw, bh);
  // neck + head
  const nk = p.neck || 4;
  const hs = p.head || 7;
  const hx = bw * 0.85;
  const hy = by - bh * 0.6 - nk;
  if (nk > 4) segment(g, bw * 0.5, by - bh * 0.4, hx, hy, hs * 1.1, col);
  if (p.crest) {
    for (let i = 0; i < 3; i++) {
      poly(g, [
        [hx - hs * 0.4 + i * 2, hy - hs * 0.6],
        [hx - hs * 1.4 + i * 2, hy - hs * 1.8 - i * 1.5],
        [hx - hs * 0.1 + i * 2, hy - hs * 0.8],
      ]);
      fillStroke(g, p.crest);
    }
  }
  ellipse(g, hx, hy, hs, hs * 0.9);
  fillStroke(g, p.hc || col, dk, 1.1);
  poly(g, [
    [hx + hs * 0.6, hy - hs * 0.3],
    [hx + hs * (1.3 + (p.beak || 0.6)), hy + (p.hook ? hs * 0.4 : hs * 0.1)],
    [hx + hs * 0.6, hy + hs * 0.4],
  ]);
  fillStroke(g, p.bc || '#e0a030', mdShade(p.bc || '#e0a030', -0.4), 0.8);
  mdEye(g, hx + hs * 0.25, hy - hs * 0.15, Math.max(1.2, hs * 0.2), p.ec || '#1b1b1b');
  if (p.owl) {
    ellipse(g, hx, hy, hs * 0.85, hs * 0.7);
    g.lineWidth = 1;
    g.strokeStyle = lt;
    g.stroke();
    for (const s of [-1, 1]) {
      poly(g, [
        [hx + s * hs * 0.3, hy - hs * 0.7],
        [hx + s * hs * 0.55, hy - hs * 1.4],
        [hx + s * hs * 0.7, hy - hs * 0.6],
      ]);
      fillStroke(g, dk);
    }
  }
  wing(0, 1);
  g.restore();
}

export function mdSpider(g: Ctx, p: Body, t: number) {
  const col = p.col;
  const dk = p.dk || mdShade(col, -0.45);
  const k = p.k || 1.5;
  g.save();
  g.scale(k, k);
  const ly = -14;
  for (let s = 0; s < 2; s++) {
    for (let i = 0; i < 4; i++) {
      const x = -4 + i * 6 + s * 2;
      const ph = Math.sin(t * 9 + i * 1.7 + s) * (p.walk ? 2 : 0);
      g.beginPath();
      g.moveTo(x, ly);
      g.quadraticCurveTo(x + (i - 1.5) * 8, ly - 14 - ph, x + (i - 1.5) * 14, 0);
      g.lineWidth = 2.2;
      g.strokeStyle = s ? col : mdShade(col, -0.3);
      g.stroke();
    }
  }
  ellipse(g, -14, ly - 4, 15, 11, -0.2);
  fillStroke(g, linearGradient(g, 0, ly - 15, 0, ly + 7, mdShade(col, 0.12), col), dk, 1.2);
  if (p.mark) {
    poly(g, [
      [-16, ly - 12],
      [-12, ly - 6],
      [-16, ly],
      [-20, ly - 6],
    ]);
    fillStroke(g, p.mark);
  }
  if (p.pat) mdPattern(g, p, -14, ly - 4, 15, 11);
  ellipse(g, 6, ly - 2, 8, 6.5);
  fillStroke(g, col, dk, 1.2);
  for (const [x, y] of [
    [10, ly - 5],
    [12, ly - 3],
    [9, ly - 2],
  ]) {
    ellipse(g, x, y, 1.1, 1.1);
    fillStroke(g, p.ec || '#ff3b3b');
  }
  segment(g, 13, ly + 2, 15, ly + 6, 1.6, dk);
  g.restore();
}

export function mdDevourer(g: Ctx, p: Body, t: number) {
  const col = p.col;
  const dk = p.dk || mdShade(col, -0.45);
  const sw = Math.sin(t * 3) * 3;
  for (let i = 0; i < 4; i++) {
    const x = -12 + i * 9;
    segment(g, x, -10, x - 4 + (i % 2) * 3, 0, 2, dk);
  }
  for (let i = 0; i < 4; i++) {
    ellipse(g, -14 + i * 10, -12, 7, 6);
    fillStroke(g, linearGradient(g, 0, -18, 0, -6, mdShade(col, 0.15), col), dk, 1);
  }
  // tail arcing over
  g.beginPath();
  g.moveTo(-18, -14);
  g.bezierCurveTo(-34, -30, -26, -56 + sw, -6, -56 + sw);
  g.lineWidth = 7;
  g.strokeStyle = col;
  g.lineCap = 'round';
  g.stroke();
  for (let i = 0; i < 5; i++) {
    const a = i / 5;
    ellipse(g, -18 - 14 * Math.sin(a * 3) + a * 10, -14 - a * 40 + sw * a, 4, 3.4);
    fillStroke(g, mdShade(col, -0.1), dk, 0.8);
  }
  if (p.tail === 'lash') {
    for (let i = 0; i < 3; i++) segment(g, -6, -56 + sw, 4 + i * 5, -60 + i * 6 + sw, 1.6, dk);
  } else if (p.tail === 'whip') {
    g.beginPath();
    g.moveTo(-6, -56 + sw);
    g.quadraticCurveTo(10, -64, 16, -46);
    g.lineWidth = 1.6;
    g.strokeStyle = dk;
    g.stroke();
  } else {
    poly(g, [
      [-6, -60 + sw],
      [6, -52 + sw],
      [-6, -50 + sw],
    ]);
    fillStroke(g, p.sc || '#e8d6a0', dk, 1);
  }
  // claws
  for (const s of [0, 1]) {
    segment(g, 16, -12, 26, -18 + s * 6, 3, s ? col : mdShade(col, -0.25));
    g.beginPath();
    g.moveTo(26, -18 + s * 6);
    g.lineTo(34, -22 + s * 6);
    g.moveTo(26, -18 + s * 6);
    g.lineTo(33, -14 + s * 6);
    g.lineWidth = 2.4;
    g.strokeStyle = dk;
    g.stroke();
  }
  ellipse(g, 16, -12, 6, 5);
  fillStroke(g, col, dk, 1);
  mdEye(g, 18, -14, 1.2, '#1b1b1b');
}

export function mdWyvern(g: Ctx, p: Body, t: number) {
  const col = p.col;
  const dk = p.dk || mdShade(col, -0.45);
  const flap = Math.sin(t * 4) * 6;
  g.save();
  g.shadowColor = p.glow || 'transparent';
  g.shadowBlur = p.glow ? 10 : 0;
  for (const [a, c] of [
    [0.7, mdShade(p.wc || col, -0.2)],
    [1, p.wc || col],
  ] as const) {
    g.save();
    g.globalAlpha *= a;
    g.beginPath();
    g.moveTo(-2, -48);
    g.lineTo(-30, -92 + flap * (a < 1 ? 0.7 : 1));
    g.lineTo(-40, -60);
    g.lineTo(-26, -64);
    g.lineTo(-30, -44);
    g.lineTo(-16, -50);
    g.lineTo(-10, -36);
    g.closePath();
    fillStroke(g, c, dk, 1);
    g.restore();
  }
  g.restore();
  segment(g, -4, -28, -8, 0, 5, mdShade(col, -0.2));
  segment(g, 4, -28, 6, 0, 5, col);
  g.beginPath();
  g.moveTo(-10, -34);
  g.quadraticCurveTo(-30, -26, -44, -6 + flap * 0.3);
  g.lineWidth = 5;
  g.strokeStyle = col;
  g.lineCap = 'round';
  g.stroke();
  ellipse(g, 0, -38, 12, 16, -0.25);
  fillStroke(g, linearGradient(g, 0, -54, 0, -22, mdShade(col, 0.15), col), dk, 1.2);
  segment(g, 6, -50, 14, -66, 7, col);
  ellipse(g, 18, -70, 9, 6, 0.15);
  fillStroke(g, col, dk, 1.1);
  poly(g, [
    [22, -72],
    [32, -68],
    [22, -66],
  ]);
  fillStroke(g, mdShade(col, 0.15), dk, 1);
  mdEye(g, 18, -72, 1.5, p.ec || '#ffe066');
  for (let i = 0; i < 3; i++) {
    poly(g, [
      [12 - i * 4, -74 + i * 2],
      [8 - i * 4, -82 + i * 2],
      [6 - i * 4, -73 + i * 2],
    ]);
    fillStroke(g, dk);
  }
  if (p.spark) {
    g.save();
    g.shadowColor = p.spark;
    g.shadowBlur = 8;
    const R = seededRandom(Math.floor(t * 10));
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      let x = -20 + R() * 30;
      let y = -70 + R() * 40;
      g.moveTo(x, y);
      for (let i = 0; i < 4; i++) {
        x += (R() - 0.5) * 10;
        y += (R() - 0.5) * 10;
        g.lineTo(x, y);
      }
      g.lineWidth = 1.4;
      g.strokeStyle = p.spark;
      g.stroke();
    }
    g.restore();
  }
}

export function mdFish(g: Ctx, p: Body, t: number) {
  const col = p.col;
  const dk = p.dk || mdShade(col, -0.45);
  const sw = Math.sin(t * 5) * 4;
  g.save();
  g.translate(0, -(p.alt || 26) + Math.sin(t * 1.5) * 2);
  const L = p.len || 50;
  poly(g, [
    [-L * 0.5, 0],
    [-L * 0.5 - 14, -10 + sw],
    [-L * 0.5 - 10, 0],
    [-L * 0.5 - 14, 10 + sw],
  ]);
  fillStroke(g, col, dk, 1);
  g.beginPath();
  g.moveTo(-L * 0.5, 0);
  g.quadraticCurveTo(0, -(p.h || 14), L * 0.5, 0);
  g.quadraticCurveTo(0, (p.h || 14) * 0.85, -L * 0.5, 0);
  fillStroke(g, linearGradient(g, 0, -14, 0, 14, mdShade(col, 0.12), col, p.belly || mdShade(col, 0.45)), dk, 1.2);
  if (p.fin) {
    poly(g, [
      [-4, -(p.h || 14) * 0.55],
      [4, -(p.h || 14) * 0.55 - 12],
      [10, -(p.h || 14) * 0.5],
    ]);
    fillStroke(g, col, dk, 1);
  }
  if (p.plates) {
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(-L * 0.3 + i * L * 0.17, -2, 7, Math.PI * 1.1, Math.PI * 1.9);
      g.lineWidth = 2;
      g.strokeStyle = p.plates;
      g.stroke();
    }
  }
  mdEye(g, L * 0.33, -3, 1.8, '#111');
  if (p.teeth) {
    for (let i = 0; i < 3; i++) {
      poly(g, [
        [L * 0.38 + i * 2, 3],
        [L * 0.39 + i * 2, 6],
        [L * 0.4 + i * 2, 3],
      ]);
      fillStroke(g, '#fff');
    }
  }
  g.restore();
}

export function mdJelly(g: Ctx, p: Body, t: number) {
  const col = p.col;
  const pul = Math.sin(t * 3) * 2;
  g.save();
  g.translate(0, -48 + Math.sin(t * 1.2) * 3);
  g.globalAlpha *= 0.85;
  g.shadowColor = col;
  g.shadowBlur = 10;
  for (let i = 0; i < 6; i++) {
    const x = -12 + i * 5;
    g.beginPath();
    g.moveTo(x, 4);
    g.bezierCurveTo(x - 4, 14, x + 4 + Math.sin(t * 3 + i) * 3, 22, x, 36);
    g.lineWidth = 1.6;
    g.strokeStyle = p.rainbow ? `hsla(${i * 60},90%,70%,.85)` : mdRGBA(col, 0.8);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(-18 - pul, 6);
  g.quadraticCurveTo(-18 - pul, -18, 0, -18);
  g.quadraticCurveTo(18 + pul, -18, 18 + pul, 6);
  g.quadraticCurveTo(0, 2, -18 - pul, 6);
  fillStroke(
    g,
    p.rainbow
      ? linearGradient(g, -18, 0, 18, 0, '#ff7ad9', '#7ad3ff', '#9dff7a', '#ffe27a')
      : radialGradient(g, 0, -6, 2, 20, 'rgba(255,255,255,.9)', mdRGBA(col, 0.7), mdRGBA(col, 0.35)),
    mdRGBA(col, 0.9),
    1,
  );
  g.restore();
}

export function mdInsect(g: Ctx, p: Body, t: number) {
  const col = p.col;
  const dk = p.dk || mdShade(col, -0.45);
  const buzz = Math.sin(t * 40) * 0.25;
  g.save();
  g.translate(0, -(p.alt || 40) + Math.sin(t * 3) * 3);
  g.scale(1.5, 1.5);
  for (const [a, dx] of [
    [0.55, -3],
    [0.85, 0],
  ]) {
    g.save();
    g.globalAlpha *= a;
    ellipse(g, -2 + dx, -12, 10, 5, -0.6 + buzz);
    fillStroke(g, p.wc || 'rgba(220,240,255,.7)', 'rgba(120,140,160,.8)', 0.8);
    g.restore();
  }
  ellipse(g, -12, 2, 11, 7, 0.15);
  fillStroke(g, linearGradient(g, -20, 0, 0, 0, col, mdShade(col, 0.2)), dk, 1.1);
  if (p.pat) mdPattern(g, p, -12, 2, 11, 7);
  if (p.sting) {
    poly(g, [
      [-22, 3],
      [-30, 6],
      [-21, 7],
    ]);
    fillStroke(g, dk);
  }
  ellipse(g, 2, -1, 6, 5);
  fillStroke(g, mdShade(col, -0.15), dk, 1);
  ellipse(g, 10, -3, 5, 4.5);
  fillStroke(g, col, dk, 1);
  mdEye(g, 12, -4, 1.6, p.ec || '#111');
  segment(g, 12, -7, 16, -14, 1, dk);
  segment(g, 10, -7, 12, -15, 1, dk);
  for (let i = 0; i < 3; i++) segment(g, -2 + i * 4, 3, -4 + i * 4, 10, 1.2, dk);
  if (p.blade) {
    poly(g, [
      [12, 0],
      [24, -8],
      [16, 2],
    ]);
    fillStroke(g, '#d8e0e6', dk, 1);
  }
  g.restore();
}

export function mdBat(g: Ctx, p: Body, t: number) {
  const col = p.col;
  const dk = p.dk || mdShade(col, -0.45);
  const flap = Math.sin(t * 9);
  g.save();
  g.translate(0, -50 + Math.sin(t * 2) * 3);
  g.scale(1.3, 1.3);
  g.shadowColor = p.glow || 'transparent';
  g.shadowBlur = p.glow ? 8 : 0;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, -2);
    g.lineTo(s * 14, -14 - flap * 10);
    g.lineTo(s * 30, -6 - flap * 14);
    g.lineTo(s * 24, 4);
    g.lineTo(s * 16, 0);
    g.lineTo(s * 8, 6);
    g.closePath();
    fillStroke(g, p.wc || mdShade(col, -0.15), dk, 1);
  }
  ellipse(g, 0, 0, 6, 8);
  fillStroke(g, col, dk, 1);
  ellipse(g, 0, -9, 5, 5);
  fillStroke(g, col, dk, 1);
  for (const s of [-1, 1]) {
    poly(g, [
      [s * 2, -12],
      [s * 5, -19],
      [s * 5, -11],
    ]);
    fillStroke(g, col, dk, 0.8);
  }
  mdEye(g, 2, -10, 1.2, p.ec || '#ff4d6d');
  mdEye(g, -2, -10, 1.2, p.ec || '#ff4d6d');
  g.restore();
}
