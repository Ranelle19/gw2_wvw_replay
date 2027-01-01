// Loads the real map geometry exported from Gw2.dat: ground, picture and objects.
import { assetBytes, imageURL } from './assets.ts';
import { MAPALIAS, gunzipIf, packByName, packFor, packKey } from './map-packs.ts';
import { loadProps, propHiddenLoad, rbCompose } from './props.ts';
import { draw } from '../render/draw.ts';
import { c3 } from '../render3d/camera3d.ts';
import { GL, glTerrainFromRT, updMapNote } from '../render3d/gl.ts';
import { RBGL } from '../render3d/real-buildings.ts';
import { state } from '../state.ts';
import type { Box } from '../types.ts';

export function mapByName(id: number, name: string) {
  if (packKey(id)) return null;
  const k = packByName(name);
  if (k) {
    MAPALIAS[+id] = k;
    console.info('map', id, name, '→ using', k, 'data');
    if (state.fight && state.fight.mapid === +id) loadRealBld(+id);
  }
  return k;
}

/** The top-down picture and the map rectangle it covers. */
export interface MapImage {
  im: HTMLImageElement;
  rect: Box;
}

export let mapImage: MapImage | null = null;

export async function loadRealBld(mapid: number, gen = state.loadId) {
  const stale = () => gen !== state.loadId || !state.fight || state.fight.mapid !== mapid;
  state.realMap = null;
  RBGL.mesh = null;
  realGround = null;
  mapImage = null;
  const pk = packFor(mapid);
  if (!pk || typeof DecompressionStream === 'undefined') return;
  try {
    const rt = await loadRealTrn(pk.ground);
    if (stale()) return;
    realGround = rt;
    const img = await new Promise<MapImage | null>(res => {
      const im = new Image();
      im.onload = () => res({ im, rect: pk.rect });
      im.onerror = () => res(null);
      im.src = imageURL(pk.img);
    });
    if (stale()) return;
    mapImage = img;
    state.realMap = {
      mid: mapid,
      nv: 0,
      ni: 0,
      nA: 0,
      P: new Float32Array(0),
      I: new Uint32Array(0),
      hidden: new Set(),
      note: pk.name + ': ground, map picture, buildings and walls from the game files.',
    };
    if (state.heightScale !== 1) {
      c3.ty = c3.ty / state.heightScale;
      state.heightScale = 1;
    }
    if (rtOn()) glTerrainFromRT();
    updMapNote();
    if (!state.playing) draw();
    const myRB = state.realMap;
    try {
      const pr = await loadProps(packKey(mapid)!);
      if (pr && !stale() && state.realMap === myRB) {
        Object.assign(state.realMap, pr);
        state.realMap!.hidden = propHiddenLoad(pr.key);
        state.realMap.Iout = null;
        RBGL.mesh = null;
        rbCompose();
      }
    } catch (e) {
      console.warn('map props', e);
    }
  } catch (e) {
    console.warn('map pack', e);
    if (!stale()) {
      state.realMap = null;
      realGround = null;
    }
  }
}

export const rbOn = () => !!(state.realMap && state.fight && state.realMap.mid === state.fight.mapid);

interface RealGround {
  W: number;
  H: number;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  h: Int16Array;
}

export let realGround: RealGround | null = null;

async function loadRealTrn(path: string): Promise<RealGround> {
  const bin = await assetBytes(path);
  const buf = await gunzipIf(bin);
  const dv = new DataView(buf);
  const W = dv.getUint32(8, true);
  const H = dv.getUint32(12, true);
  const x0 = dv.getFloat32(16, true);
  const y0 = dv.getFloat32(20, true);
  const dx = dv.getFloat32(24, true);
  const dy = dv.getFloat32(28, true);
  return { W, H, x0, y0, dx, dy, h: new Int16Array(buf.slice(32, 32 + W * H * 2)) };
}

export const rtOn = () => !!(realGround && rbOn() && GL.ok);

// ground grid in replay coordinates, rows going south, in the layout groundAt() expects
export function rtGrid() {
  if (!realGround) return null;
  const ground = realGround;
  const ys = rbY();
  const { W, H, x0, y0, dx, dy } = ground;
  const h = new Float32Array(W * H);
  // replay y of row j is (y0+j*dy)*ys; make rows ascend in replay y
  const asc = dy * ys > 0;
  for (let j = 0; j < H; j++) {
    const src = asc ? j : H - 1 - j;
    h.set(Float32Array.from(ground.h.subarray(src * W, src * W + W)), j * W);
  }
  const ya = asc ? y0 * ys : (y0 + (H - 1) * dy) * ys;
  const Gs = Math.abs(dx);
  // where the game's height grid sits above the players' own positions, lower it to where they walked
  const low = new Float32Array(W * H).fill(Infinity);
  for (const a of state.players) {
    for (const p of a.tr) {
      const i = Math.round((p[1] - x0) / Gs);
      const j = Math.round((p[2] - ya) / Gs);
      for (let dj = -2; dj <= 2; dj++) {
        for (let di = -2; di <= 2; di++) {
          const I = i + di;
          const J = j + dj;
          if (I < 0 || J < 0 || I >= W || J >= H) continue;
          const k = J * W + I;
          if (p[3] < low[k]) low[k] = p[3];
        }
      }
    }
  }
  const tgt = h.slice();
  let changed = 0;
  for (let k = 0; k < W * H; k++) {
    if (low[k] < h[k] - 25) {
      tgt[k] = low[k] - 25;
      changed++;
    }
  }
  if (changed) {
    for (let pass = 0; pass < 3; pass++) {
      const src = tgt.slice();
      for (let j = 1; j < H - 1; j++) {
        for (let i = 1; i < W - 1; i++) {
          const k = j * W + i;
          if (
            src[k] === h[k] &&
            src[k - 1] === h[k - 1] &&
            src[k + 1] === h[k + 1] &&
            src[k - W] === h[k - W] &&
            src[k + W] === h[k + W]
          ) {
            continue;
          }
          const m = (src[k] * 4 + src[k - 1] + src[k + 1] + src[k - W] + src[k + W]) / 8;
          tgt[k] = Math.min(h[k], m);
        }
      }
    }
    h.set(tgt);
  }
  return { x0, y0: ya, G: Gs, nx: W, ny: H, h, c: new Float32Array(W * H).fill(1) };
}

export const rbY = () => (state.fight && state.fight.flipped ? 1 : -1);
