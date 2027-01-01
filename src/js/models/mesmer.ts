// Mesmer clones and phantasms.
import { ellipse, fillStroke, linearGradient, mdShade, poly, segment } from './draw.ts';
import { mdHuman } from './humanoid.ts';
import { mdWeapon } from './weapons.ts';
import type { ModelOptions } from './index.ts';
import type { Ctx } from '../types.ts';

const PHANTASM_WEAPON: Record<string, string | undefined> = {
  berserker: 'greatsword',
  swordsman: 'sword',
  duelist: 'pistol',
  warden: 'focus',
  disenchanter: 'scepter',
  defender: 'shield',
  mage: 'scepter',
  whaler: 'harpoon',
  lancer: 'spear',
  sharpshooter: 'rifle',
  avenger: 'greatsword',
  rogue: 'dagger',
  protector: 'shield',
  lancer2: 'spear',
};

export function mdPhantasm(g: Ctx, name: string, t: number) {
  const k = (name.match(/illusionary (\w+)/i) || [])[1] || '';
  const w = PHANTASM_WEAPON[(k || '').toLowerCase()] || 'sword';
  g.save();
  g.shadowColor = '#ff7ae0';
  g.shadowBlur = 12;
  g.globalAlpha *= 0.88;
  const crystal = linearGradient(
    g,
    -10,
    -90,
    10,
    0,
    'rgba(255,215,250,.95)',
    'rgba(225,120,235,.85)',
    'rgba(140,60,200,.7)',
  );
  const edge = 'rgba(255,235,255,.95)';
  // legs
  poly(g, [
    [-8, -40],
    [-2, -40],
    [-4, 0],
    [-10, 0],
  ]);
  fillStroke(g, crystal, edge, 1);
  poly(g, [
    [2, -40],
    [8, -40],
    [10, 0],
    [4, 0],
  ]);
  fillStroke(g, crystal, edge, 1);
  // torso (faceted)
  poly(g, [
    [-13, -72],
    [13, -72],
    [9, -40],
    [0, -34],
    [-9, -40],
  ]);
  fillStroke(g, crystal, edge, 1.2);
  segment(g, 0, -72, 0, -36, 1, 'rgba(255,240,255,.7)');
  segment(g, -13, -72, 9, -40, 0.8, 'rgba(255,240,255,.5)');
  // shoulder shards
  poly(g, [
    [-13, -72],
    [-20, -80],
    [-10, -74],
  ]);
  fillStroke(g, crystal, edge, 1);
  poly(g, [
    [13, -72],
    [22, -82],
    [10, -74],
  ]);
  fillStroke(g, crystal, edge, 1);
  // head: crystal mask
  poly(g, [
    [-6, -76],
    [6, -76],
    [8, -86],
    [0, -96],
    [-8, -86],
  ]);
  fillStroke(g, crystal, edge, 1.2);
  ellipse(g, 3, -86, 1.6, 1.2);
  fillStroke(g, '#ffffff');
  // arms + weapon
  segment(g, -11, -68, -16, -46, 5, 'rgba(225,140,240,.85)');
  g.save();
  g.translate(14, -48);
  g.rotate(w === 'pistol' || w === 'rifle' ? -0.15 : 0.3);
  mdWeapon(g, w, 0.9, 'rgba(255,200,250,.95)');
  g.restore();
  segment(g, 11, -68, 14, -48, 5, 'rgba(235,150,245,.9)');
  // shards drifting
  for (let i = 0; i < 5; i++) {
    const a = t * 1.6 + i * 1.25;
    poly(g, [
      [Math.cos(a) * 20, -50 + Math.sin(a) * 24],
      [Math.cos(a) * 20 + 3, -54 + Math.sin(a) * 24],
      [Math.cos(a) * 20, -58 + Math.sin(a) * 24],
    ]);
    fillStroke(g, 'rgba(255,210,250,.8)');
  }
  g.restore();
}

const PROFCOL: Record<string, string | undefined> = {
  Guardian: '#72c1d9',
  Revenant: '#d16e5a',
  Warrior: '#ffd166',
  Engineer: '#d09c59',
  Ranger: '#8cdc82',
  Thief: '#c08f95',
  Elementalist: '#f68a87',
  Mesmer: '#b679d5',
  Necromancer: '#52a76f',
};

export function mdClone(g: Ctx, o: ModelOptions, t: number) {
  const cloth = PROFCOL[o.prof ?? ''] || '#b679d5';
  g.save();
  g.shadowColor = '#ff8ae8';
  g.shadowBlur = 8;
  mdHuman(
    g,
    {
      cloth,
      trim: mdShade(cloth, -0.45),
      skin: '#e8c8b8',
      hair: '#3a2a3a',
      weapon: o.weapon || 'sword',
      cape: mdShade(cloth, -0.3),
      alpha: 0.82,
    },
    t,
  );
  g.restore();
  // shimmer + butterflies
  for (let i = 0; i < 3; i++) {
    const a = t * 2.2 + i * 2.1;
    const x = Math.cos(a) * 16;
    const y = -50 + Math.sin(a * 1.4) * 30;
    const fl = Math.abs(Math.sin(t * 14 + i)) * 3 + 1;
    g.save();
    g.translate(x, y);
    ellipse(g, -fl, 0, fl, 2.4, 0.4);
    fillStroke(g, 'rgba(255,120,220,.9)');
    ellipse(g, fl, 0, fl, 2.4, -0.4);
    fillStroke(g, 'rgba(255,170,240,.9)');
    g.restore();
  }
}
