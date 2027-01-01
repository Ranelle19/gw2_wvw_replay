// Engineer gadgets, siege and other placed things.
import { ellipse, fillStroke, linearGradient, mdShade, poly, radialGradient, segment } from './draw.ts';
import type { Ctx } from '../types.ts';

const BRASS = '#b8893a';

const BRASSD = '#6e4f1c';

const STEEL = '#8c949b';

const STEELD = '#4a5157';

const TIMBER = '#7a5530';

const TIMBER_DARK = '#3e2a16';

function mdTripod(g: Ctx, h = 30) {
  for (const [x, c] of [
    [-14, STEELD],
    [14, STEELD],
    [3, STEEL],
  ] as const) {
    segment(g, 0, -h, x, 0, 3, c);
  }
  ellipse(g, 0, -h, 7, 4);
  fillStroke(g, STEEL, STEELD, 1);
}

function mdTurret(g: Ctx, type: string, t: number) {
  const rec = Math.max(0, Math.sin(t * 8)) * 2;
  mdTripod(g, 26);
  g.save();
  g.translate(0, -34);
  // body: brass drum
  ellipse(g, 0, 0, 13, 10);
  fillStroke(g, linearGradient(g, 0, -10, 0, 10, mdShade(BRASS, 0.3), BRASS, BRASSD), BRASSD, 1.4);
  segment(g, -12, 0, 12, 0, 1.2, BRASSD);
  switch (type) {
    case 'rifle':
      for (const y of [-3, 0, 3]) segment(g, 8 - rec, y, 30 - rec, y, 2.4, '#3c4146');
      ellipse(g, -6, -8, 5, 4);
      fillStroke(g, STEEL, STEELD, 1);
      break;
    case 'flame':
      segment(g, 8, 2, 26, 2, 6, '#5a5f64');
      ellipse(g, 27, 2, 4, 5);
      fillStroke(g, '#3c4146');
      g.save();
      g.shadowColor = '#ff8a1e';
      g.shadowBlur = 10;
      for (let i = 0; i < 3; i++) {
        ellipse(g, 33 + i * 6 + Math.sin(t * 12 + i) * 2, 2, 4 + i * 2, 3 + i * 1.5);
        fillStroke(g, ['#ffe27a', '#ff9a2e', 'rgba(230,70,20,.7)'][i]);
      }
      g.restore();
      ellipse(g, -4, -11, 6, 7);
      fillStroke(g, '#c9542e', '#6e2a14', 1);
      break;
    case 'rocket':
      poly(g, [
        [6, -6],
        [26, -9],
        [26, 6],
        [6, 4],
      ]);
      fillStroke(g, '#5a5f64', '#2c3034', 1);
      for (const y of [-5, 1]) (ellipse(g, 26, y, 2.4, 2.4), fillStroke(g, '#1d1f22'));
      ellipse(g, 30 + rec * 2, -5, 4, 2);
      fillStroke(g, '#d6dce2');
      break;
    case 'net':
      poly(g, [
        [6, -4],
        [22, -8],
        [22, 8],
        [6, 4],
      ]);
      fillStroke(g, '#6a6f74', '#2c3034', 1);
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        g.moveTo(22, -8 + i * 5);
        g.lineTo(30, -10 + i * 7);
      }
      g.lineWidth = 1;
      g.strokeStyle = '#d6c49a';
      g.stroke();
      break;
    case 'thumper':
      segment(g, 0, -10, 0, -24 - rec * 2, 5, STEEL);
      ellipse(g, 0, -26 - rec * 2, 8, 4);
      fillStroke(g, '#5a5f64', '#2c3034', 1);
      segment(g, 0, 10, 0, 26 - rec, 6, '#5a5f64');
      ellipse(g, 0, 28 - rec, 10, 3);
      fillStroke(g, '#3c4146');
      break;
    case 'healing':
      ellipse(g, 0, -10, 9, 7);
      fillStroke(g, '#e8f4f6', '#7fb6cf', 1);
      segment(g, -4, -10, 4, -10, 2.4, '#3fbf6a');
      segment(g, 0, -14, 0, -6, 2.4, '#3fbf6a');
      g.save();
      g.shadowColor = '#7affb0';
      g.shadowBlur = 10;
      for (let i = 0; i < 5; i++) {
        const a = t * 2 + i * 1.25;
        ellipse(g, Math.cos(a) * 16, -16 - ((t * 20 + i * 9) % 24), 1.6, 1.6);
        fillStroke(g, 'rgba(160,255,200,.85)');
      }
      g.restore();
      break;
    default:
      segment(g, 8, 0, 26, 0, 4, '#3c4146');
  }
  ellipse(g, 2, -2, 2, 2);
  fillStroke(g, '#7affd6');
  g.restore();
}

const PLAIN_GYRO: [string, string, string] = ['#d9542e', '#ffd36a', 'wrench'];

const GYRO: Record<string, [body: string, trim: string, sign: string] | undefined> = {
  function: PLAIN_GYRO,
  bulwark: ['#3d63c9', '#9fb8f2', 'shield'],
  medic: ['#e8eef2', '#3fbf6a', 'cross'],
  blast: ['#c9342e', '#2a2a2a', 'bomb'],
  shredder: ['#e2b43a', '#c9542e', 'blades'],
  sneak: ['#4a4f6a', '#9a8af0', 'mist'],
  purge: ['#3fae8a', '#d6fff0', 'drops'],
};

function mdGyro(g: Ctx, type: string, t: number) {
  const [c1, c2, tool] = GYRO[type] || PLAIN_GYRO;
  const b = Math.sin(t * 3) * 3;
  g.save();
  g.translate(0, -52 + b);
  // rotor
  const r = Math.cos(t * 30) * 20;
  segment(g, 0, -14, 0, -20, 2.2, '#3c4146');
  segment(g, -r, -21, r, -21, 2.4, '#5a5f64');
  ellipse(g, 0, -21, 2.4, 2.4);
  fillStroke(g, '#2c3034');
  // body: rounded fish-like pod
  g.beginPath();
  g.moveTo(-16, 0);
  g.bezierCurveTo(-16, -16, 14, -16, 18, -2);
  g.bezierCurveTo(14, 10, -14, 12, -16, 0);
  g.closePath();
  fillStroke(g, linearGradient(g, 0, -14, 0, 10, mdShade(c1, 0.35), c1, mdShade(c1, -0.3)), mdShade(c1, -0.5), 1.4);
  poly(g, [
    [-16, 0],
    [-26, -8],
    [-24, 0],
    [-26, 8],
  ]);
  fillStroke(g, c2, mdShade(c1, -0.5), 1);
  ellipse(g, 10, -4, 5, 5);
  fillStroke(g, '#1d2a33', '#2c3034', 1);
  ellipse(g, 11, -5, 2, 2);
  fillStroke(g, '#7affd6');
  segment(g, -6, -6, 6, -6, 1.4, c2);
  switch (tool) {
    case 'wrench':
      segment(g, 2, 8, 4, 18, 2.4, STEEL);
      ellipse(g, 4, 20, 3, 2.4);
      fillStroke(g, STEEL);
      break;
    case 'shield':
      g.save();
      g.globalAlpha *= 0.45;
      ellipse(g, 0, 0, 30, 24);
      fillStroke(g, 'rgba(120,170,255,.35)', 'rgba(160,200,255,.9)', 1.2);
      g.restore();
      break;
    case 'cross':
      segment(g, -4, 2, 4, 2, 2.6, c2);
      segment(g, 0, -2, 0, 6, 2.6, c2);
      break;
    case 'bomb':
      segment(g, 0, 8, 0, 16, 1.2, '#5a5f64');
      ellipse(g, 0, 20, 7, 7);
      fillStroke(g, '#2a2a2a', '#111', 1);
      ellipse(g, 4, 13, 1.6, 1.6);
      fillStroke(g, '#ffb030');
      break;
    case 'blades':
      for (let i = 0; i < 3; i++) {
        const a = t * 20 + i * 2.1;
        segment(g, 0, 12, Math.cos(a) * 14, 12 + Math.sin(a) * 4, 2, STEEL);
      }
      break;
    case 'mist':
      g.save();
      g.globalAlpha *= 0.4;
      ellipse(g, 0, 16, 26, 8);
      fillStroke(g, '#9a8af0');
      g.restore();
      break;
    case 'drops':
      for (let i = 0; i < 3; i++) {
        ellipse(g, -6 + i * 6, 12 + ((t * 24 + i * 7) % 14), 1.6, 2.4);
        fillStroke(g, '#bff5e6');
      }
      break;
  }
  g.restore();
}

function mdMech(g: Ctx, t: number) {
  const c = '#2f9a4a';
  const d = '#165a28';
  const gold = '#d9b65c';
  const sw = Math.sin(t * 3) * 2;
  const k = 1.25;
  g.save();
  g.scale(k, k);
  const plate = (x: number, y: number, w: number, h: number, col = c) => {
    poly(g, [
      [x - w / 2, y - h / 2],
      [x + w / 2, y - h / 2],
      [x + w / 2 - 2, y + h / 2],
      [x - w / 2 + 2, y + h / 2],
    ]);
    fillStroke(g, linearGradient(g, 0, y - h / 2, 0, y + h / 2, mdShade(col, 0.25), col, mdShade(col, -0.25)), d, 1.2);
  };
  plate(-8, -14, 9, 28);
  plate(8, -14, 9, 28);
  plate(-8, -2 + sw * 0.3, 13, 5, '#2a2a2a');
  plate(8, -2 - sw * 0.3, 13, 5, '#2a2a2a');
  plate(0, -40, 30, 20, '#2a3a2e');
  plate(0, -64, 36, 30);
  segment(g, -16, -74, 16, -74, 2, gold);
  segment(g, -12, -54, 12, -54, 2, gold);
  plate(-24, -62, 10, 14);
  plate(24, -62, 10, 14);
  plate(-26, -44 + sw, 8, 24);
  plate(26, -46 - sw, 8, 24);
  ellipse(g, -26, -30 + sw, 6, 5);
  fillStroke(g, gold, d, 1);
  ellipse(g, 26, -32 - sw, 6, 5);
  fillStroke(g, gold, d, 1);
  plate(0, -84, 14, 12);
  for (const s of [-1, 1]) {
    poly(g, [
      [s * 6, -90],
      [s * 12, -102],
      [s * 4, -92],
    ]);
    fillStroke(g, gold, d, 1);
  }
  g.save();
  g.shadowColor = '#7affb0';
  g.shadowBlur = 8;
  ellipse(g, 0, -84, 4, 2);
  fillStroke(g, '#9affc8');
  ellipse(g, 0, -64, 5, 5);
  fillStroke(g, '#7affb0');
  g.restore();
  g.restore();
}

/* siege (WvW) */
function mdWheel(g: Ctx, x: number, y: number, r: number) {
  ellipse(g, x, y, r, r);
  fillStroke(g, TIMBER, TIMBER_DARK, 1.6);
  segment(g, x - r, y, x + r, y, 1.4, TIMBER_DARK);
  segment(g, x, y - r, x, y + r, 1.4, TIMBER_DARK);
  ellipse(g, x, y, r * 0.25, r * 0.25);
  fillStroke(g, STEEL);
}

function mdCatapult(g: Ctx, t: number) {
  const a = -0.9 + Math.max(0, Math.sin(t * 1.5)) * 1.4;
  poly(g, [
    [-34, -10],
    [34, -10],
    [30, -18],
    [-30, -18],
  ]);
  fillStroke(g, linearGradient(g, 0, -18, 0, -10, mdShade(TIMBER, 0.2), TIMBER), TIMBER_DARK, 1.4);
  mdWheel(g, -22, -8, 8);
  mdWheel(g, 22, -8, 8);
  segment(g, -8, -18, 0, -46, 4, TIMBER);
  segment(g, 8, -18, 0, -46, 4, TIMBER);
  g.save();
  g.translate(0, -40);
  g.rotate(a);
  segment(g, 0, 0, -56, 0, 5, mdShade(TIMBER, 0.1));
  g.beginPath();
  g.arc(-60, -4, 8, 0, Math.PI);
  fillStroke(g, TIMBER_DARK);
  ellipse(g, -60, -8, 6, 6);
  fillStroke(g, '#8a8478', '#4a463e', 1);
  g.restore();
  ellipse(g, 20, -22, 7, 6);
  fillStroke(g, '#5a5f64', '#2c3034', 1);
}

function mdTrebuchet(g: Ctx, t: number) {
  const a = -1.2 + Math.max(0, Math.sin(t * 1.1)) * 1.9;
  poly(g, [
    [-40, -6],
    [40, -6],
    [40, -16],
    [-40, -16],
  ]);
  fillStroke(g, TIMBER, TIMBER_DARK, 1.4);
  for (const x of [-30, 30]) mdWheel(g, x, -6, 7);
  segment(g, -22, -16, 0, -110, 5, TIMBER);
  segment(g, 22, -16, 0, -110, 5, TIMBER);
  segment(g, -12, -60, 12, -60, 3, TIMBER_DARK);
  g.save();
  g.translate(0, -106);
  g.rotate(a);
  segment(g, -90, 0, 26, 0, 5, mdShade(TIMBER, 0.15));
  poly(g, [
    [18, 4],
    [34, 4],
    [34, 26],
    [18, 26],
  ]);
  fillStroke(g, '#5a5f64', '#2c3034', 1.2);
  segment(g, -90, 0, -96, 22, 1, '#d6c49a');
  ellipse(g, -96, 24, 5, 4);
  fillStroke(g, '#8a8478');
  g.restore();
}

function mdArrowCart(g: Ctx) {
  poly(g, [
    [-26, -8],
    [26, -8],
    [22, -24],
    [-24, -24],
  ]);
  fillStroke(g, linearGradient(g, 0, -24, 0, -8, mdShade(TIMBER, 0.2), TIMBER), TIMBER_DARK, 1.4);
  mdWheel(g, -16, -7, 7);
  mdWheel(g, 16, -7, 7);
  g.save();
  g.translate(4, -30);
  g.rotate(-0.35);
  poly(g, [
    [-16, -6],
    [18, -6],
    [18, 8],
    [-16, 8],
  ]);
  fillStroke(g, '#6a4a2a', TIMBER_DARK, 1.2);
  for (let i = 0; i < 4; i++) {
    segment(g, -12, -3 + i * 3.5, 20, -3 + i * 3.5, 1.2, '#d6c49a');
    poly(g, [
      [20, -5 + i * 3.5],
      [24, -3 + i * 3.5],
      [20, -1 + i * 3.5],
    ]);
    fillStroke(g, STEEL);
  }
  g.restore();
  segment(g, -26, -16, -40, -10, 3, TIMBER);
}

function mdBallista(g: Ctx) {
  poly(g, [
    [-24, -8],
    [24, -8],
    [20, -18],
    [-20, -18],
  ]);
  fillStroke(g, TIMBER, TIMBER_DARK, 1.4);
  mdWheel(g, -14, -7, 7);
  mdWheel(g, 14, -7, 7);
  g.save();
  g.translate(0, -28);
  g.rotate(-0.12);
  segment(g, -28, 0, 30, 0, 5, mdShade(TIMBER, 0.1));
  g.beginPath();
  g.moveTo(18, -22);
  g.quadraticCurveTo(28, 0, 18, 22);
  g.lineWidth = 4;
  g.strokeStyle = TIMBER_DARK;
  g.stroke();
  segment(g, 18, -22, -18, 0, 1, '#e6ece9');
  segment(g, 18, 22, -18, 0, 1, '#e6ece9');
  segment(g, -18, 0, 40, 0, 2, '#5a5f64');
  poly(g, [
    [40, -3],
    [48, 0],
    [40, 3],
  ]);
  fillStroke(g, STEEL);
  g.restore();
}

function mdRam(g: Ctx, t: number) {
  const p = Math.sin(t * 2.5) * 6;
  poly(g, [
    [-34, -10],
    [30, -10],
    [24, -44],
    [-28, -44],
  ]);
  fillStroke(g, linearGradient(g, 0, -44, 0, -10, mdShade(TIMBER, 0.15), TIMBER_DARK), TIMBER_DARK, 1.4);
  for (let i = 0; i < 4; i++) segment(g, -28 + i * 16, -44, -26 + i * 16, -10, 1.2, mdShade(TIMBER_DARK, -0.2));
  mdWheel(g, -22, -8, 7);
  mdWheel(g, 18, -8, 7);
  segment(g, -30 + p, -28, 42 + p, -28, 7, mdShade(TIMBER, 0.05));
  g.save();
  g.shadowColor = '#ff8a1e';
  g.shadowBlur = 10;
  poly(g, [
    [42 + p, -36],
    [54 + p, -28],
    [42 + p, -20],
  ]);
  fillStroke(g, '#5a5f64', '#2c3034', 1);
  for (let i = 0; i < 3; i++) {
    ellipse(g, 58 + p + i * 4, -28 + Math.sin(t * 12 + i) * 2, 4 - i, 3 - i * 0.6);
    fillStroke(g, ['#ffe27a', '#ff9a2e', '#e0401a'][i]);
  }
  g.restore();
}

function mdGolem(g: Ctx, t: number) {
  const c = '#3f4f6a';
  const d = '#1d2638';
  const sw = Math.sin(t * 3) * 3;
  g.save();
  g.scale(1.5, 1.5);
  const blk = (x: number, y: number, w: number, h: number, col = c) => {
    poly(g, [
      [x - w / 2, y - h / 2],
      [x + w / 2, y - h / 2],
      [x + w / 2, y + h / 2],
      [x - w / 2, y + h / 2],
    ]);
    fillStroke(g, linearGradient(g, 0, y - h / 2, 0, y + h / 2, mdShade(col, 0.25), col, mdShade(col, -0.2)), d, 1.2);
  };
  blk(-9, -12 + sw * 0.2, 10, 24);
  blk(9, -12 - sw * 0.2, 10, 24);
  blk(0, -42, 40, 30);
  blk(0, -62, 22, 12);
  blk(-27, -46, 12, 18);
  blk(27, -46, 12, 18);
  blk(-30, -26 + sw, 10, 20, '#5a5f64');
  blk(30, -26 - sw, 10, 20, '#5a5f64');
  g.save();
  g.shadowColor = '#7ad3ff';
  g.shadowBlur = 10;
  ellipse(g, 0, -42, 6, 6);
  fillStroke(g, '#9fe6ff');
  ellipse(g, 4, -63, 4, 1.6);
  fillStroke(g, '#9fe6ff');
  g.restore();
  g.restore();
}

function mdShieldGen(g: Ctx, t: number) {
  poly(g, [
    [-18, 0],
    [18, 0],
    [10, -20],
    [-10, -20],
  ]);
  fillStroke(g, '#5a5f64', '#2c3034', 1.4);
  poly(g, [
    [-7, -20],
    [7, -20],
    [4, -86],
    [-4, -86],
  ]);
  fillStroke(g, linearGradient(g, -7, 0, 7, 0, '#8c949b', '#d6dce2', '#6a7178'), '#3c4146', 1.2);
  for (const s of [-1, 1]) {
    poly(g, [
      [s * 6, -40],
      [s * 16, -74],
      [s * 5, -70],
    ]);
    fillStroke(g, '#8c949b', '#3c4146', 1);
  }
  g.save();
  g.shadowColor = '#7ad3ff';
  g.shadowBlur = 16;
  const p = 1 + Math.sin(t * 3) * 0.15;
  ellipse(g, 0, -96, 9 * p, 9 * p);
  fillStroke(g, radialGradient(g, 0, -96, 1, 10, '#ffffff', '#7ad3ff', 'rgba(60,160,230,.5)'));
  g.restore();
}

function mdCrate(g: Ctx) {
  poly(g, [
    [-16, 0],
    [16, 0],
    [16, -26],
    [-16, -26],
  ]);
  fillStroke(g, linearGradient(g, 0, -26, 0, 0, mdShade(TIMBER, 0.25), TIMBER), TIMBER_DARK, 1.6);
  segment(g, -16, -13, 16, -13, 1.6, TIMBER_DARK);
  segment(g, -16, 0, 16, -26, 1.6, TIMBER_DARK);
  segment(g, -16, -26, 16, 0, 1.6, TIMBER_DARK);
  ellipse(g, 0, -30, 8, 3);
  fillStroke(g, '#d6c49a');
}

function mdAidKit(g: Ctx) {
  poly(g, [
    [-12, 0],
    [12, 0],
    [12, -16],
    [-12, -16],
  ]);
  fillStroke(g, '#e8eef2', '#8a949b', 1.4);
  segment(g, -5, -8, 5, -8, 3.2, '#d6312e');
  segment(g, 0, -13, 0, -3, 3.2, '#d6312e');
  segment(g, -5, -18, 5, -18, 2, '#8a949b');
}

function mdPlatter(g: Ctx) {
  segment(g, 0, 0, 0, -14, 3, TIMBER);
  ellipse(g, 0, -16, 22, 6);
  fillStroke(g, linearGradient(g, 0, -22, 0, -10, '#e6ece9', '#9aa5a0'), '#5a6268', 1.2);
  for (const [x, c] of [
    [-10, '#c9542e'],
    [-2, '#e8b33a'],
    [7, '#6fb43a'],
    [12, '#c88aff'],
  ] as const) {
    ellipse(g, x, -20, 5, 3.4);
    fillStroke(g, c, mdShade(c, -0.4), 0.8);
  }
}

const TURRETS: Record<string, string | undefined> = {
  'rifle turret': 'rifle',
  'flame turret': 'flame',
  'rocket turret': 'rocket',
  'net turret': 'net',
  'thumper turret': 'thumper',
  'healing turret': 'healing',
};

const SIEGEM = {
  catapult: mdCatapult,
  trebuchet: mdTrebuchet,
  'arrow cart': mdArrowCart,
  ballista: mdBallista,
  'flame ram': mdRam,
  ram: mdRam,
  'siege golem': mdGolem,
  'alpha siege golem': mdGolem,
  'omega siege golem': mdGolem,
  'shield generator': mdShieldGen,
};

export function mdKindC(n: string) {
  if (TURRETS[n]) return 'turret';
  const gy = /^(\w+) gyro$/.exec(n);
  if (gy && GYRO[gy[1]]) return 'gyro';
  if (/jade mech|^mech$/.test(n)) return 'mech';
  for (const k of Object.keys(SIEGEM)) if (n === k || n.endsWith(' ' + k) || n.startsWith(k)) return 'siege';
  if (/supply crate/.test(n)) return 'crate';
  if (/first aid kit/.test(n)) return 'aidkit';
  if (/tasting platter|feast|platter/.test(n)) return 'platter';
  return null;
}

export function mdDrawC(g: Ctx, k: string, n: string, t: number) {
  switch (k) {
    case 'turret':
      mdTurret(g, TURRETS[n]!, t);
      break;
    case 'gyro':
      mdGyro(g, /^(\w+) gyro$/.exec(n)![1], t);
      break;
    case 'mech':
      mdMech(g, t);
      break;
    case 'siege': {
      let f: ((g: Ctx, t: number) => void) | null = null;
      for (const [key, fn] of Object.entries(SIEGEM)) {
        if (n === key || n.endsWith(' ' + key) || n.startsWith(key)) {
          f = fn;
          break;
        }
      }
      (f || mdCatapult)(g, t);
      break;
    }
    case 'crate':
      mdCrate(g);
      break;
    case 'aidkit':
      mdAidKit(g);
      break;
    case 'platter':
      mdPlatter(g);
      break;
  }
}

export const SIEGEH = {
  catapult: 80,
  trebuchet: 150,
  'arrow cart': 50,
  ballista: 55,
  'flame ram': 60,
  ram: 60,
  'siege golem': 140,
  'alpha siege golem': 140,
  'omega siege golem': 140,
  'shield generator': 110,
};
