// Humanoid used for clones, phantasms and unknown summons.
import { ellipse, fillStroke, linearGradient, mdShade, poly, segment } from './draw.ts';
import { mdWeapon } from './weapons.ts';
import type { Ctx } from '../types.ts';

interface HumanoidOptions {
  h?: number;
  walk?: boolean;
  skin?: string;
  cloth?: string;
  trim?: string;
  alpha?: number;
  cape?: string;
  hair?: string;
  weapon?: string | null;
  offhand?: string | null;
  /** Glow of the weapon. */
  wglow?: string;
}

export function mdHuman(g: Ctx, o: HumanoidOptions, t: number) {
  const h = o.h || 88;
  const sw = Math.sin(t * 6) * (o.walk ? 3 : 0);
  const skin = o.skin || '#d9b296';
  const cloth = o.cloth || '#5b5f9a';
  const trim = o.trim || mdShade(cloth, -0.35);
  const a = o.alpha ?? 1;
  g.save();
  g.globalAlpha *= a;
  const k = h / 88;
  g.scale(k, k);
  // legs
  segment(g, -4, -40, -6 + sw, 0, 7, mdShade(cloth, -0.25));
  segment(g, 4, -40, 6 - sw, 0, 7, trim);
  // cape
  if (o.cape) {
    g.beginPath();
    g.moveTo(-8, -68);
    g.quadraticCurveTo(-18, -34, -14 + Math.sin(t * 3) * 2, -8);
    g.lineTo(-2, -14);
    g.closePath();
    fillStroke(g, mdShade(o.cape, -0.1), mdShade(o.cape, -0.4), 1);
  }
  // torso
  poly(g, [
    [-10, -70],
    [10, -70],
    [8, -38],
    [-8, -38],
  ]);
  fillStroke(g, linearGradient(g, 0, -70, 0, -38, mdShade(cloth, 0.15), cloth), trim);
  segment(g, -9, -40, 9, -40, 3, trim);
  // back arm
  segment(g, -9, -66, -14, -46, 5.5, mdShade(cloth, -0.3));
  // head
  ellipse(g, 0, -79, 7.5, 8.5);
  fillStroke(g, skin, mdShade(skin, -0.35));
  if (o.hair) {
    g.beginPath();
    g.arc(0, -81, 8, Math.PI * 1.05, Math.PI * 2.05);
    fillStroke(g, o.hair);
  }
  ellipse(g, 3.5, -80, 1.2, 1.4);
  fillStroke(g, '#222');
  // front arm + weapon
  g.save();
  g.translate(12, -48);
  if (o.weapon) {
    g.save();
    g.rotate(o.weapon === 'pistol' || o.weapon === 'rifle' ? -0.15 : 0.25);
    mdWeapon(g, o.weapon, 0.9, o.wglow);
    g.restore();
  }
  g.restore();
  segment(g, 9, -66, 13, -48, 5.5, cloth);
  ellipse(g, 13, -47, 3, 3);
  fillStroke(g, skin);
  if (o.offhand) {
    g.save();
    g.translate(-14, -46);
    mdWeapon(g, o.offhand, 0.8, o.wglow);
    g.restore();
  }
  g.restore();
}
