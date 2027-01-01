// Picks the model for a summon by its name.
import { BANNERS, mdBanner } from './banners.ts';
import { mdAirElemental, mdFireElemental, mdRockGolem, mdWaterElemental } from './elementals.ts';
import { SIEGEH, mdDrawC, mdKindC } from './gadgets.ts';
import { mdClone, mdPhantasm } from './mesmer.ts';
import { mdBlackHole, mdGeneric, mdHound, mdMinion, mdPortal, mdRift, mdTablet } from './misc.ts';
import { PETS, mdPet } from './pets.ts';
import { mdSpiritWeapon } from './spirit-weapons.ts';
import { SPIRITS, mdNatureSpirit, mdSpiritTree } from './spirits.ts';
import type { Ctx } from '../types.ts';

/** How to draw a model. */
export interface ModelOptions {
  /** Facing left. */
  flip?: boolean;
  /** Profession, for clones. */
  prof?: string;
  weapon?: string | null;
  /** Colour of a summon without its own model. */
  col?: string;
}

export function mdKind(n: string | null | undefined) {
  n = String(n || '')
    .toLowerCase()
    .replace(/^(juvenile|lesser|greater)\s+/, '');
  if (BANNERS[n]) return 'banner';
  if (/banner|standard/.test(n)) return 'banner';
  if (SPIRITS[n]) return 'rspirit';
  if (/^spirit of nature$/.test(n)) return 'nature';
  if (/^(sword of justice|hammer of wisdom|bow of truth|shield of the avenger)/.test(n)) return 'sweapon';
  if (/^clone$|^clone\b/.test(n)) return 'clone';
  if (/^illusionary /.test(n) || /^phantasmal /.test(n)) return 'phantasm';
  if (/fire elemental/.test(n)) return 'fire';
  if (/air elemental/.test(n)) return 'air';
  if (/water elemental/.test(n)) return 'water';
  if (/earth elemental/.test(n)) return 'earth';
  if (/ice elemental/.test(n)) return 'ice';
  if (/hound of balthazar/.test(n)) return 'hound';
  if (/black hole/.test(n)) return 'blackhole';
  if (/portal/.test(n)) return 'portal';
  if (/tablet/.test(n)) return 'tablet';
  if (/continuum rift/.test(n)) return 'rift';
  {
    const kc = mdKindC(n);
    if (kc) return kc;
  }
  if (/fiend|golem|minion|wurm|horror/.test(n) && !/elemental/.test(n)) return 'minion';
  if (PETS[n]) return 'pet';
  return null;
}

// height (game units, before the replay's scaling) so sprites line up with players
export const mdHeight = (k: string | null, n: string) => {
  if (k === 'siege') {
    n = String(n || '').toLowerCase();
    for (const [key, h] of Object.entries(SIEGEH)) {
      if (n === key || n.endsWith(' ' + key) || n.startsWith(key)) return h;
    }
    return 80;
  }
  return (k && MD_H[k]) || 60;
};

const MD_H: Record<string, number> = {
  banner: 110,
  rspirit: 95,
  nature: 150,
  sweapon: 80,
  clone: 90,
  phantasm: 96,
  fire: 95,
  air: 80,
  water: 90,
  earth: 85,
  ice: 90,
  hound: 70,
  blackhole: 60,
  portal: 70,
  tablet: 60,
  rift: 70,
  minion: 70,
  pet: 60,
  turret: 55,
  gyro: 78,
  mech: 150,
  crate: 36,
  aidkit: 24,
  platter: 30,
};

export const mdDraw = (g: Ctx, name: string, t = 0, o: ModelOptions = {}) => {
  const n0 = String(name || '').toLowerCase();
  const lesser = /^lesser /.test(n0);
  const n = n0.replace(/^(juvenile|lesser|greater)\s+/, '');
  const k = mdKind(n0);
  g.save();
  if (o.flip) g.scale(-1, 1);
  switch (k) {
    case 'banner':
      mdBanner(g, BANNERS[n] ? n : 'banner', t);
      break;
    case 'rspirit':
      mdSpiritTree(g, n, t);
      break;
    case 'nature':
      mdNatureSpirit(g, t);
      break;
    case 'sweapon':
      mdSpiritWeapon(g, n, t);
      break;
    case 'clone':
      mdClone(g, o, t);
      break;
    case 'phantasm':
      mdPhantasm(g, n, t);
      break;
    case 'fire':
      mdFireElemental(g, t, lesser ? 0.75 : 1);
      break;
    case 'air':
      mdAirElemental(g, t, lesser ? 0.75 : 1);
      break;
    case 'water':
      mdWaterElemental(g, t, lesser ? 0.75 : 1);
      break;
    case 'earth':
      mdRockGolem(g, t, lesser ? 0.75 : 1, false);
      break;
    case 'ice':
      mdRockGolem(g, t, lesser ? 0.75 : 1, true);
      break;
    case 'hound':
      mdHound(g, t);
      break;
    case 'blackhole':
      mdBlackHole(g, t);
      break;
    case 'portal':
      mdPortal(g, t);
      break;
    case 'tablet':
      mdTablet(g, t);
      break;
    case 'rift':
      mdRift(g, t);
      break;
    case 'minion':
      mdMinion(g, n, t);
      break;
    case 'pet':
      mdPet(g, n, t);
      break;
    case 'turret':
    case 'gyro':
    case 'mech':
    case 'siege':
    case 'crate':
    case 'aidkit':
    case 'platter':
      mdDrawC(g, k, n, t);
      break;
    default:
      mdGeneric(g, t, o.col);
  }
  g.restore();
  return k;
};
