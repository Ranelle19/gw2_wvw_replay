// Spotlight: chosen players stay bright, everyone else fades.
import { canvas, context2d, ctx, setContext } from './canvas.ts';
import { draw } from './draw.ts';
import { outF } from './focus.ts';
import { QDPR } from './quality.ts';
import { state } from '../state.ts';
import type { Agent } from '../types.ts';

/** Which half of the players is being drawn, null when there is no spotlight. */
export let SPF: 'spot' | 'others' | null = null;

let layer: HTMLCanvasElement | undefined;

/** Leave this agent out: outside the fight focus, or in the other half. */
export const skipA = (a: Agent) => {
  if (state.focusCircle && a.cur && outF(a.cur.s[1], a.cur.s[2], 150)) return true;
  if (!SPF) return false;
  const chosen = state.spotlight.has(a);
  return SPF === 'spot' ? !chosen : chosen;
};

/** Draws everyone else on a faded layer first, then the chosen players on top. */
export function withSpot(drawPlayers: () => void) {
  if (!state.spotlight.size) {
    drawPlayers();
    return;
  }
  const main = ctx;
  const dpr = QDPR();
  layer ??= document.createElement('canvas');
  if (layer.width !== canvas.width || layer.height !== canvas.height) {
    layer.width = canvas.width;
    layer.height = canvas.height;
  }
  const lc = context2d(layer);
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.clearRect(0, 0, layer.width, layer.height);
  lc.setTransform(dpr, 0, 0, dpr, 0, 0);
  setContext(lc);
  SPF = 'others';
  try {
    drawPlayers();
  } finally {
    setContext(main);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = state.spotlightFade;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  SPF = 'spot';
  try {
    drawPlayers();
  } finally {
    SPF = null;
  }
}

/** Adds or removes players; without `on`, each one is switched. */
export function spotToggle(list: Agent[], on?: boolean) {
  const spotlight = new Set(state.spotlight);
  for (const a of list) {
    if (on ?? !spotlight.has(a)) spotlight.add(a);
    else spotlight.delete(a);
  }
  state.spotlight = spotlight;
  draw();
}

export function spotClear() {
  state.spotlight = new Set();
  draw();
}
