// Buildings, walls, rocks and trees: unpacking, visibility and picking.
import { assetBytes } from './assets.ts';
import { MAPPACK, gunzipIf } from './map-packs.ts';
import { rbY } from './real-map.ts';
import { canvas } from '../render/canvas.ts';
import { draw } from '../render/draw.ts';
import { c3, setup3dCam } from '../render3d/camera3d.ts';
import { GL } from '../render3d/gl.ts';
import { RBGL } from '../render3d/real-buildings.ts';
import { opt, state } from '../state.ts';
import { alertBox } from '../toast.ts';
import type { IndexRange, PropGrid } from '../types.ts';

export async function loadProps(key: string) {
  const pack = MAPPACK[key];
  if (!pack) return null;
  const bin = await assetBytes(pack.props);
  const buf = await gunzipIf(bin);
  const dv = new DataView(buf);
  const nm = dv.getUint32(4, true);
  const ni = dv.getUint32(8, true);
  let p = 12;
  const models = [];
  for (let k = 0; k < nm; k++) {
    const nv = dv.getUint32(p, true);
    const nt = dv.getUint32(p + 4, true);
    const mn = [0, 1, 2].map(i => dv.getFloat32(p + 8 + i * 4, true));
    const sc = [0, 1, 2].map(i => dv.getFloat32(p + 20 + i * 4, true));
    p += 32;
    const q = new Uint16Array(buf, p, nv * 3);
    p += nv * 6;
    const T = new Uint16Array(buf, p, nt * 3);
    p += nt * 6;
    models.push({ nv, nt, mn, sc, q, T });
  }
  const mi = new Uint16Array(buf, p, ni);
  p += ni * 2;
  const al = new Uint8Array(buf, p, ni);
  p += ni;
  const mcat = new Uint8Array(buf, p, nm);
  p += nm;
  p += (4 - (p % 4)) % 4;
  const mfid = new Uint32Array(buf, p, nm);
  p += nm * 4;
  const fl = new Float32Array(buf, p, ni * 7);
  let NV = 0;
  let NT = 0;
  for (let k = 0; k < ni; k++) {
    const m = models[mi[k]];
    NV += m.nv;
    NT += m.nt;
  }
  const P = new Float32Array(NV * 3);
  const Ib = new Uint32Array(NT * 3);
  const Cv = new Uint8Array(NV);
  let v0 = 0;
  let t0 = 0;
  const X = {
    n: ni,
    al: new Uint8Array(ni),
    cat: new Uint8Array(ni),
    fid: new Uint32Array(ni),
    ts: new Uint32Array(ni),
    tc: new Uint32Array(ni),
    bs: new Float32Array(ni * 4),
    bb: new Float32Array(ni * 6),
  };
  for (let k = 0; k < ni; k++) {
    const m = models[mi[k]];
    const o = k * 7;
    const s = fl[o + 6];
    // same placement as the game: Euler angles in the order Z, X, Y (three.js convention used by T3D)
    const a = fl[o + 3];
    const b = -fl[o + 5];
    const c = -fl[o + 4];
    const cx = Math.cos(a);
    const sx = Math.sin(a);
    const cy = Math.cos(b);
    const sy = Math.sin(b);
    const cz = Math.cos(c);
    const sz = Math.sin(c);
    const r00 = cz * cy - sz * sx * sy;
    const r01 = -sz * cx;
    const r02 = cz * sy + sz * sx * cy;
    const r10 = sz * cy + cz * sx * sy;
    const r11 = cz * cx;
    const r12 = sz * sy - cz * sx * cy;
    const r20 = -cx * sy;
    const r21 = sx;
    const r22 = cx * cy;
    const tx = fl[o];
    const ty = -fl[o + 2];
    const tz = -fl[o + 1];
    const q = m.q;
    const mn = m.mn;
    const sc = m.sc;
    let x0 = 1e18;
    let y0 = 1e18;
    let h0 = 1e18;
    let x1 = -1e18;
    let y1 = -1e18;
    let h1 = -1e18;
    for (let j = 0; j < m.nv; j++) {
      const X_ = (q[j * 3] * sc[0] + mn[0]) * s;
      const Y = -(q[j * 3 + 2] * sc[2] + mn[2]) * s;
      const Z = -(q[j * 3 + 1] * sc[1] + mn[1]) * s;
      const wx = r00 * X_ + r01 * Y + r02 * Z + tx;
      const wy = r10 * X_ + r11 * Y + r12 * Z + ty;
      const wz = r20 * X_ + r21 * Y + r22 * Z + tz;
      const d = (v0 + j) * 3;
      P[d] = wx;
      P[d + 1] = wz;
      P[d + 2] = wy;
      if (wx < x0) x0 = wx;
      if (wx > x1) x1 = wx;
      if (wz < y0) y0 = wz;
      if (wz > y1) y1 = wz;
      if (wy < h0) h0 = wy;
      if (wy > h1) h1 = wy;
    }
    {
      const cat = Math.min(3, mcat[mi[k]]);
      const vr = ((k * 2654435761) >>> 0) % 50;
      Cv.fill(cat * 50 + vr, v0, v0 + m.nv);
    }
    const T = m.T;
    for (let j = 0; j < T.length; j++) Ib[t0 + j] = T[j] + v0;
    X.al[k] = al[k];
    X.cat[k] = mcat[mi[k]];
    X.fid[k] = mfid[mi[k]];
    X.ts[k] = t0;
    X.tc[k] = T.length;
    X.bb.set([x0, y0, h0, x1, y1, h1], k * 6);
    X.bs.set([(x0 + x1) / 2, (y0 + y1) / 2, (h0 + h1) / 2, Math.hypot(x1 - x0, y1 - y0, h1 - h0) / 2], k * 4);
    v0 += m.nv;
    t0 += T.length;
  }
  return { nv: NV, P, Ib, Cv, X, key };
}

// which placements are drawn: category toggles and objects hidden with Alt+click; always-drawn ones first
export const PROPCAT = ['pB', 'pR', 'pT', 'pD'] as const;

export function propHiddenLoad(key: string): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem('gw2r_hide_' + key) || '[]'));
  } catch (e) {
    return new Set();
  }
}

export function propHiddenSave() {
  if (!state.realMap || !state.realMap.key) return;
  try {
    localStorage.setItem('gw2r_hide_' + state.realMap.key, JSON.stringify([...state.realMap.hidden]));
  } catch (e) {}
}

const CELL = 3072;

export function rbCompose() {
  const { realMap } = state;
  if (!realMap?.Ib || !realMap.X) return;
  const { Ib, X } = realMap;
  const on = PROPCAT.map(k => opt[k]);
  if (!realMap.Iout) realMap.Iout = new Uint32Array(Ib.length);
  const I = realMap.Iout;
  let n = 0;
  let nA = 0;
  const ys = rbY();
  let x0 = 1e18;
  let y0 = 1e18;
  let x1 = -1e18;
  let y1 = -1e18;
  for (let k = 0; k < X.n; k++) {
    const x = X.bs[k * 4];
    const y = X.bs[k * 4 + 1] * ys;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const nx = Math.max(1, Math.ceil((x1 - x0 + 1) / CELL));
  const ny = Math.max(1, Math.ceil((y1 - y0 + 1) / CELL));
  const cell = new Uint32Array(X.n);
  const cr = new Float32Array(nx * ny);
  for (let k = 0; k < X.n; k++) {
    const c =
      Math.min(ny - 1, Math.floor((X.bs[k * 4 + 1] * ys - y0) / CELL)) * nx +
      Math.min(nx - 1, Math.floor((X.bs[k * 4] - x0) / CELL));
    cell[k] = c;
    if (X.bs[k * 4 + 3] > cr[c]) cr[c] = X.bs[k * 4 + 3];
  }
  const runs: PropGrid['runs'] = { 0: [], 1: [] };
  for (const pass of [1, 0] as const) {
    const ks: number[] = [];
    for (let k = 0; k < X.n; k++) {
      if (X.al[k] !== pass || !on[X.cat[k]] || realMap.hidden.has(X.fid[k])) continue;
      ks.push(k);
    }
    ks.sort((a, b) => cell[a] - cell[b]);
    let cur = -1;
    for (const k of ks) {
      if (cell[k] !== cur) {
        cur = cell[k];
        runs[pass].push([cur, n, 0, [1e18, 1e18, 1e18, -1e18, -1e18, -1e18]]);
      }
      const run = runs[pass][runs[pass].length - 1];
      for (let i = 0; i < 3; i++) {
        run[3][i] = Math.min(run[3][i], X.bb[k * 6 + i]);
        run[3][i + 3] = Math.max(run[3][i + 3], X.bb[k * 6 + i + 3]);
      }
      I.set(Ib.subarray(X.ts[k], X.ts[k] + X.tc[k]), n);
      n += X.tc[k];
      run[2] += X.tc[k];
    }
    if (pass) nA = n;
  }
  realMap.grid = { x0, y0, nx, ny, cr, runs };
  realMap.I = I;
  realMap.ni = n;
  realMap.nA = nA;
  realMap.ver = (realMap.ver || 0) + 1;
  if (RBGL.mesh && GL.gl) {
    const gl = GL.gl;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, RBGL.mesh.ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I.subarray(0, Math.max(n, 3)), gl.STATIC_DRAW);
    RBGL.mesh.n = n;
  }
  state.hiddenProps = realMap.hidden.size;
  if (!state.playing) draw();
}

// index ranges of the cells touching every given circle [x,y,r] (no circles: everything)
// view: only cells the 3D camera sees, nearest first, so that what they hide is skipped per pixel
export function rbRanges(pass: 0 | 1, circles: [x: number, y: number, r: number][], view = false): IndexRange[] {
  const realMap = state.realMap!;
  const g = realMap.grid;
  if (!g) {
    return pass ? [[0, realMap.nA]] : [[realMap.nA, realMap.ni - realMap.nA]];
  }
  const out: IndexRange[] = [];
  const ys = rbY();
  const seen: [number, number, number][] = [];
  for (const [c, st, cnt, b] of g.runs[pass]) {
    if (circles.length) {
      const cx = c % g.nx;
      const cy = (c / g.nx) | 0;
      const ax = g.x0 + cx * CELL;
      const ay = g.y0 + cy * CELL;
      const m = g.cr[c];
      let ok = true;
      for (const [x, y, r] of circles) {
        const dx = Math.max(ax - m - x, 0, x - (ax + CELL + m));
        const dy = Math.max(ay - m - y, 0, y - (ay + CELL + m));
        if (dx * dx + dy * dy > r * r) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
    }
    if (view) {
      const d = viewDist(b[0], b[1], b[2], b[3], b[4], b[5], ys);
      if (d >= 0) seen.push([st, cnt, d]);
      continue;
    }
    const l = out[out.length - 1];
    if (l && l[0] + l[1] === st) l[1] += cnt;
    else out.push([st, cnt]);
  }
  return view ? seen.sort((a, b) => a[2] - b[2]) : out;
}

// squared distance from the camera to a box (x, y, height; ys flips y), or -1 when the box is out of view
export function viewDist(x0: number, y0: number, h0: number, x1: number, y1: number, h1: number, ys: number) {
  const { pos, f, r, u, F, W, H } = c3;
  const x = (x0 + x1) / 2 - pos[0];
  const y = ((h0 + h1) / 2) * state.heightScale - pos[1];
  const z = ((y0 + y1) / 2) * ys - pos[2];
  const ex = (x1 - x0) / 2;
  const ey = ((h1 - h0) / 2) * state.heightScale;
  const ez = (y1 - y0) / 2;
  const kx = W / 2 / F;
  const ky = H / 2 / F;
  const out = (a: number, b: number, c: number) =>
    a * x + b * y + c * z + Math.abs(a) * ex + Math.abs(b) * ey + Math.abs(c) * ez < 0;
  if (
    out(f[0], f[1], f[2]) ||
    out(f[0] * kx - r[0], f[1] * kx - r[1], f[2] * kx - r[2]) ||
    out(f[0] * kx + r[0], f[1] * kx + r[1], f[2] * kx + r[2]) ||
    out(f[0] * ky - u[0], f[1] * ky - u[1], f[2] * ky - u[2]) ||
    out(f[0] * ky + u[0], f[1] * ky + u[1], f[2] * ky + u[2])
  ) {
    return -1;
  }
  const dx = Math.max(0, Math.abs(x) - ex);
  const dy = Math.max(0, Math.abs(y) - ey);
  const dz = Math.max(0, Math.abs(z) - ez);
  return dx * dx + dy * dy + dz * dz;
}

// Alt+click in 3D: find the object under the mouse (bounding spheres first, then its triangles)
function propPick(sx: number, sy: number) {
  const { realMap } = state;
  if (!realMap?.X || !realMap.Ib || !realMap.ni) return -1;
  const { P, Ib, X } = realMap;
  setup3dCam();
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const ys = rbY();
  let d = [0, 1, 2].map(i => c3.f[i] + (c3.r[i] * (sx - W / 2)) / c3.F - (c3.u[i] * (sy - H / 2)) / c3.F);
  const L = Math.hypot(...d);
  d = d.map(v => v / L);
  const o = c3.pos;
  const on = PROPCAT.map(k => opt[k]);
  const rad = opt.detail;
  let best = -1;
  let bt = 1e18;
  for (let k = 0; k < X.n; k++) {
    if (!on[X.cat[k]] || realMap.hidden.has(X.fid[k])) continue;
    const b = k * 4;
    const cx = X.bs[b];
    const cz = X.bs[b + 1] * ys;
    const cy = X.bs[b + 2] * state.heightScale;
    const r = X.bs[b + 3] * Math.max(1, state.heightScale);
    if (!X.al[k] && rad >= 0 && (rad === 0 || Math.hypot(X.bs[b] - c3.tx, X.bs[b + 1] * ys - c3.tz) > rad + r)) {
      continue;
    }
    const ox = cx - o[0];
    const oy = cy - o[1];
    const oz = cz - o[2];
    const tc = ox * d[0] + oy * d[1] + oz * d[2];
    const dd = ox * ox + oy * oy + oz * oz - tc * tc;
    if (dd > r * r || tc + r < 0 || tc - r > bt) continue;
    for (let t = X.ts[k]; t < X.ts[k] + X.tc[k]; t += 3) {
      const ia = Ib[t] * 3;
      const ib = Ib[t + 1] * 3;
      const ic = Ib[t + 2] * 3;
      const ax = P[ia];
      const ay = P[ia + 2] * state.heightScale;
      const az = P[ia + 1] * ys;
      const e1x = P[ib] - ax;
      const e1y = P[ib + 2] * state.heightScale - ay;
      const e1z = P[ib + 1] * ys - az;
      const e2x = P[ic] - ax;
      const e2y = P[ic + 2] * state.heightScale - ay;
      const e2z = P[ic + 1] * ys - az;
      const px = d[1] * e2z - d[2] * e2y;
      const py = d[2] * e2x - d[0] * e2z;
      const pz = d[0] * e2y - d[1] * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-9) continue;
      const inv = 1 / det;
      const sx_ = o[0] - ax;
      const sy_ = o[1] - ay;
      const sz_ = o[2] - az;
      const u = (sx_ * px + sy_ * py + sz_ * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = sy_ * e1z - sz_ * e1y;
      const qy = sz_ * e1x - sx_ * e1z;
      const qz = sx_ * e1y - sy_ * e1x;
      const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (tt > 0 && tt < bt) {
        bt = tt;
        best = k;
      }
    }
  }
  return best;
}

export function propHideAt(sx: number, sy: number) {
  const realMap = state.realMap!;
  const k = propPick(sx, sy);
  if (k < 0) {
    alertBox('No building, rock or tree under the mouse.');
    return;
  }
  const X = realMap.X!;
  const f = X.fid[k];
  let c = 0;
  for (let j = 0; j < X.n; j++) if (X.fid[j] === f) c++;
  realMap.hidden.add(f);
  propHiddenSave();
  rbCompose();
  alertBox(
    `Hid this object${c > 1 ? ` and its ${c - 1} copies on the map` : ''}. Layers → “Show hidden objects” brings them back.`,
  );
}
