// Weapons, held at the origin and pointing up or forward.
import { ellipse, fillStroke, poly, segment } from './draw.ts';
import type { Ctx } from '../types.ts';

export function mdWeapon(g: Ctx, w: string, s = 1, glow?: string) {
  g.save();
  g.scale(s, s);
  const M = '#cfd6db';
  const MD_ = '#7c868d';
  const W = '#6b4a2b';
  const G = '#d9b65c';
  const st = (c: string) => glow || c;
  switch (w) {
    case 'greatsword':
      poly(g, [
        [-3, 0],
        [3, 0],
        [2.5, -58],
        [0, -66],
        [-2.5, -58],
      ]);
      fillStroke(g, st(M), st(MD_));
      segment(g, -9, 1, 9, 1, 3, st(G));
      segment(g, 0, 1, 0, 10, 3, st(W));
      break;
    case 'sword':
      poly(g, [
        [-2.2, 0],
        [2.2, 0],
        [1.8, -34],
        [0, -40],
        [-1.8, -34],
      ]);
      fillStroke(g, st(M), st(MD_));
      segment(g, -6, 1, 6, 1, 2.5, st(G));
      segment(g, 0, 1, 0, 7, 2.5, st(W));
      break;
    case 'dagger':
      poly(g, [
        [-2, 0],
        [2, 0],
        [0, -20],
      ]);
      fillStroke(g, st(M), st(MD_));
      segment(g, -4, 1, 4, 1, 2, st(G));
      segment(g, 0, 1, 0, 6, 2.2, st(W));
      break;
    case 'axe':
      segment(g, 0, 8, 0, -30, 3, st(W));
      g.beginPath();
      g.moveTo(0, -30);
      g.quadraticCurveTo(14, -32, 12, -16);
      g.lineTo(0, -20);
      g.closePath();
      fillStroke(g, st(M), st(MD_));
      break;
    case 'mace':
      segment(g, 0, 8, 0, -24, 3, st(W));
      ellipse(g, 0, -27, 6, 6);
      fillStroke(g, st(M), st(MD_));
      break;
    case 'hammer':
      segment(g, 0, 10, 0, -46, 3.5, st(W));
      poly(g, [
        [-11, -52],
        [11, -52],
        [11, -40],
        [-11, -40],
      ]);
      fillStroke(g, st(M), st(MD_));
      break;
    case 'staff':
      segment(g, 0, 22, 0, -56, 3, st(W));
      ellipse(g, 0, -60, 5, 5);
      fillStroke(g, st('#8fe3ff'), st('#3aa0d0'));
      break;
    case 'scepter':
      segment(g, 0, 6, 0, -26, 2.6, st(G));
      ellipse(g, 0, -29, 4, 4);
      fillStroke(g, st('#b78cff'), st('#6b44c2'));
      break;
    case 'focus':
      ellipse(g, 0, -4, 6, 6);
      fillStroke(g, st('#ffd36a'), st('#b98a1e'));
      break;
    case 'torch':
      segment(g, 0, 6, 0, -18, 3, st(W));
      ellipse(g, 0, -23, 4, 7);
      fillStroke(g, st('#ffb347'));
      break;
    case 'warhorn':
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(4, -10, 2, -20);
      g.lineTo(10, -20);
      g.quadraticCurveTo(8, -8, 3, 2);
      g.closePath();
      fillStroke(g, st(G), st('#8a6a1e'));
      break;
    case 'shield':
      poly(g, [
        [-10, -26],
        [10, -26],
        [10, -8],
        [0, 4],
        [-10, -8],
      ]);
      fillStroke(g, st(M), st(MD_), 2);
      break;
    case 'pistol':
      poly(g, [
        [0, 0],
        [16, -2],
        [16, -6],
        [0, -5],
      ]);
      fillStroke(g, st('#5b5f63'));
      poly(g, [
        [0, -1],
        [4, -1],
        [2, 8],
        [-2, 8],
      ]);
      fillStroke(g, st(W));
      break;
    case 'rifle':
      poly(g, [
        [-10, 2],
        [36, -3],
        [36, -7],
        [-6, -4],
      ]);
      fillStroke(g, st('#5b5f63'));
      poly(g, [
        [-14, 0],
        [-4, -3],
        [-2, 6],
        [-12, 8],
      ]);
      fillStroke(g, st(W));
      break;
    case 'longbow':
    case 'shortbow': {
      const h = w === 'longbow' ? 34 : 26;
      g.beginPath();
      g.moveTo(0, -h);
      g.quadraticCurveTo(14, 0, 0, h);
      g.lineWidth = 3;
      g.strokeStyle = st(W);
      g.stroke();
      segment(g, 0, -h, 0, h, 1, st('#e6ece9'));
      break;
    }
    case 'spear':
    case 'trident':
    case 'harpoon':
      segment(g, 0, 24, 0, -54, 2.6, st(W));
      poly(g, [
        [0, -68],
        [4, -54],
        [-4, -54],
      ]);
      fillStroke(g, st(M), st(MD_));
      break;
    default:
      segment(g, 0, 6, 0, -24, 3, st(M));
  }
  g.restore();
}
