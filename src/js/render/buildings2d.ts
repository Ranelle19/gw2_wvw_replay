// Draws the real map objects on the 2D map.
import { packKey } from '../map/map-packs.ts';
import { PROPCAT } from '../map/props.ts';
import { type MapImage, mapImage, rbOn, rbY, realGround } from '../map/real-map.ts';
import { MAPWATER } from '../map/water-data.ts';
import { W2S } from './camera2d.ts';
import { canvas, ctx } from './canvas.ts';
import { sharpTiles, unsharp } from './sharpen.ts';
import { GL, type MapPicture, type Mesh, mapImgCanvas } from '../render3d/gl.ts';
import { RBGL } from '../render3d/real-buildings.ts';
import { groundAt } from '../render3d/terrain.ts';
import { opt, state } from '../state.ts';
import type { Objective, PropIndex } from '../types.ts';

// what someone at height h stands on: the highest of the ground, objects and the water plane that is not above their feet.
// Objects are sorted into coarse cells once; the triangles over a small cell are collected the first time someone is in it.
const FLOOR = {
  X: null as PropIndex | null,
  big: new Map<string, number[]>(),
  small: new Map<string, number[]>(),
  B: 2048,
  S: 64,
};

export function floorAt(x: number, y: number, h: number) {
  const realMap = state.realMap!;
  let best = groundAt(x, y);
  const top = h + 40;
  if (!rbOn()) return best;
  if (best !== null && best > top) best = null;
  const plane = MAPWATER[packKey(realMap.mid) ?? '']?.plane;
  if (opt.water && plane !== undefined && plane <= top && (best === null || plane > best)) best = plane;
  if (!realMap.X || !opt.bld) return best;
  const { B, S } = FLOOR;
  const X = realMap.X;
  const P = realMap.P;
  const Ib = realMap.Ib!;
  const py = y * rbY();
  if (FLOOR.X !== X) {
    FLOOR.X = X;
    FLOOR.small = new Map();
    const big = (FLOOR.big = new Map());
    for (let k = 0; k < X.n; k++) {
      const bx = X.bs[k * 4];
      const by = X.bs[k * 4 + 1];
      const r = X.bs[k * 4 + 3];
      for (let j = Math.floor((by - r) / B); j <= Math.floor((by + r) / B); j++) {
        for (let i = Math.floor((bx - r) / B); i <= Math.floor((bx + r) / B); i++) {
          const c = i + ',' + j;
          let l = big.get(c);
          if (!l) big.set(c, (l = []));
          l.push(k);
        }
      }
    }
  }
  const i = Math.floor(x / S);
  const j = Math.floor(py / S);
  const c = i + ',' + j;
  let l = FLOOR.small.get(c);
  if (!l) {
    l = [];
    const x0 = i * S;
    const x1 = x0 + S;
    const y0 = j * S;
    const y1 = y0 + S;
    for (const k of FLOOR.big.get(Math.floor(x / B) + ',' + Math.floor(py / B)) || []) {
      const r = X.bs[k * 4 + 3];
      if (Math.abs(X.bs[k * 4] - x) > r + S || Math.abs(X.bs[k * 4 + 1] - py) > r + S) continue;
      for (let t = X.ts[k]; t < X.ts[k] + X.tc[k]; t += 3) {
        const a = Ib[t] * 3;
        const b = Ib[t + 1] * 3;
        const d = Ib[t + 2] * 3;
        if (
          Math.max(P[a], P[b], P[d]) >= x0 &&
          Math.min(P[a], P[b], P[d]) <= x1 &&
          Math.max(P[a + 1], P[b + 1], P[d + 1]) >= y0 &&
          Math.min(P[a + 1], P[b + 1], P[d + 1]) <= y1
        ) {
          l.push(k, t);
        }
      }
    }
    if (FLOOR.small.size > 20000) FLOOR.small.clear();
    FLOOR.small.set(c, l);
  }
  for (let q = 0; q < l.length; q += 2) {
    const k = l[q];
    if (opt[PROPCAT[X.cat[k]]] === false || realMap.hidden.has(X.fid[k])) continue;
    const t = l[q + 1];
    const a = Ib[t] * 3;
    const b = Ib[t + 1] * 3;
    const d = Ib[t + 2] * 3;
    const e1x = P[b] - P[a];
    const e1y = P[b + 1] - P[a + 1];
    const e2x = P[d] - P[a];
    const e2y = P[d + 1] - P[a + 1];
    const det = e1x * e2y - e2x * e1y;
    if (Math.abs(det) < 1e-3) continue;
    const dx = x - P[a];
    const dy = py - P[a + 1];
    const u = (dx * e2y - e2x * dy) / det;
    const v = (e1x * dy - dx * e1y) / det;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const z = P[a + 2] + u * (P[b + 2] - P[a + 2]) + v * (P[d + 2] - P[a + 2]);
    if (z <= top && (best === null || z > best)) best = z;
  }
  return best;
}

/** Puts the map objects on the graphics card. */
export function rbMesh(): Mesh {
  const gl = GL.gl!;
  const realMap = state.realMap!;
  const upload = (target: number, data: AllowSharedBufferSource) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  };
  RBGL.mesh = {
    pb: upload(gl.ARRAY_BUFFER, realMap.P),
    cb: upload(gl.ARRAY_BUFFER, realMap.Cv ?? new Uint8Array(realMap.P.length / 3)),
    ib: upload(gl.ELEMENT_ARRAY_BUFFER, realMap.I.subarray(0, Math.max(realMap.ni, 3))),
    n: realMap.ni,
  };
  return RBGL.mesh;
}

/** The picture of the map, sharpened, and what it was made from. */
interface Map2D {
  ys: number;
  objs: Objective[];
  rt: typeof realGround;
  img: MapImage | null;
  ground: MapPicture | null;
}

export let mapPicture: Map2D | null = null;

function buildRB2D(): Map2D {
  const ys = rbY();
  let ground: MapPicture | null = null;
  if (mapImage) {
    ground = mapImgCanvas(mapImage, [mapImage.im.naturalWidth * 2, mapImage.im.naturalHeight * 2]);
    unsharp(ground.c, 0.55);
  }
  return (mapPicture = { ys, objs: state.objectives, rt: realGround, img: mapImage, ground });
}

export function drawRB2D() {
  if (!opt.map2d || !rbOn()) return;
  let picture = mapPicture;
  if (
    !picture ||
    picture.ys !== rbY() ||
    picture.objs !== state.objectives ||
    picture.rt !== realGround ||
    picture.img !== mapImage
  ) {
    picture = buildRB2D();
  }
  const t = picture.ground;
  if (!t) return;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.imageSmoothingEnabled = true;
  const [p, q] = W2S(t.x0, t.y0);
  const [r, s] = W2S(t.x1, t.y1);
  if (!(Math.max(p, r) < 0 || Math.max(q, s) < 0 || Math.min(p, r) > W || Math.min(q, s) > H)) {
    ctx.drawImage(t.c, Math.min(p, r), Math.min(q, s), Math.abs(r - p), Math.abs(s - q));
  }
  ctx.restore();
  sharpTiles();
}
