// Ground height rebuilt from player positions.
import { buildAreas } from '../render/areas.ts';
import { fit3d } from './camera3d.ts';
import { GL, type HeightGrid, glBuildTexture, glTerrainFromGrid, updMapNote } from './gl.ts';
import { state } from '../state.ts';
import type { Sample } from '../types.ts';

interface Terrain extends HeightGrid {
  /** Squares with a known height at every corner, for drawing without WebGL. */
  quads: { i: number; j: number; h: number[] }[];
  lo: number;
  hi: number;
}

export let terrain: Terrain | null = null;

export function buildTerrain() {
  const pts: Sample[] = [];
  for (const a of state.agents) for (const s of a.tr) pts.push(s);
  if (!pts.length) {
    terrain = null;
    return;
  }
  const q = (arr: number[], f: number) => arr[Math.floor(arr.length * f)];
  const xs = pts.map(p => p[1]).sort((a, b) => a - b);
  const ys = pts.map(p => p[2]).sort((a, b) => a - b);
  const x0 = q(xs, 0.005) - 1500;
  const x1 = q(xs, 0.995) + 1500;
  const y0 = q(ys, 0.005) - 1500;
  const y1 = q(ys, 0.995) + 1500;
  const G = Math.max(90, Math.sqrt(((x1 - x0) * (y1 - y0)) / 7000));
  const nx = Math.ceil((x1 - x0) / G) + 1;
  const ny = Math.ceil((y1 - y0) / G) + 1;
  const bins = Array.from({ length: nx * ny }, (): number[] => []);
  for (const p of pts) {
    const i = Math.round((p[1] - x0) / G);
    const j = Math.round((p[2] - y0) / G);
    if (i >= 0 && j >= 0 && i < nx && j < ny) bins[j * nx + i].push(p[3]);
  }
  let h = new Float32Array(nx * ny).fill(NaN);
  bins.forEach((b, k) => {
    if (b.length) {
      b.sort((a, c) => a - c);
      h[k] = b[Math.floor(b.length * 0.2)];
    }
  });
  for (let pass = 0; pass < 4; pass++) {
    const n = h.slice();
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (!isNaN(h[k])) continue;
        let s = 0;
        let c = 0;
        for (const [di, dj] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
        ]) {
          const I = i + di;
          const J = j + dj;
          if (I < 0 || J < 0 || I >= nx || J >= ny) continue;
          const v = h[J * nx + I];
          if (!isNaN(v)) {
            s += v;
            c++;
          }
        }
        if (c >= 2) n[k] = s / c;
      }
    }
    h = n;
  }
  const sm = h.slice();
  for (let j = 1; j < ny - 1; j++) {
    for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i;
      if (isNaN(h[k])) continue;
      let s = h[k] * 2;
      let c = 2;
      for (const d of [1, -1, nx, -nx]) {
        const v = h[k + d];
        if (!isNaN(v)) {
          s += v;
          c++;
        }
      }
      sm[k] = s / c;
    }
  }
  const quads: Terrain['quads'] = [];
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = sm[j * nx + i];
      const b = sm[j * nx + i + 1];
      const c = sm[(j + 1) * nx + i + 1];
      const d = sm[(j + 1) * nx + i];
      if (isNaN(a + b + c + d)) continue;
      quads.push({ i, j, h: [a, b, c, d] });
    }
  }
  terrain = { x0, y0, G, nx, ny, h: sm, quads, lo: state.minHeight, hi: state.maxHeight };
  if (GL.ok && !GL.imported) {
    glTerrainFromGrid();
    glBuildTexture();
    updMapNote();
  }
}

// Some maps (Edge of the Mists) log one fixed height for everybody. Detect that and, once the real ground is loaded, stand everyone on it.
function flatZ() {
  if (!state.fight) return false;
  if (state.fight._flat !== undefined) return state.fight._flat;
  const hs = [];
  const xs = [];
  const ys = [];
  for (const a of state.agents) {
    if (!a.p) continue;
    for (let i = 0; i < a.tr.length; i += 5) {
      const p = a.tr[i];
      hs.push(p[3]);
      xs.push(p[1]);
      ys.push(p[2]);
    }
  }
  if (hs.length < 60) return (state.fight._flat = false);
  const so = (r: number[]) => r.sort((a, b) => a - b);
  const q = (r: number[], f: number) => r[Math.floor(r.length * f)];
  so(hs);
  so(xs);
  so(ys);
  state.fight._flatH = q(hs, 0.5);
  return (state.fight._flat =
    q(hs, 0.9) - q(hs, 0.1) < 40 && Math.max(q(xs, 0.95) - q(xs, 0.05), q(ys, 0.95) - q(ys, 0.05)) > 600);
}

export function snapZ() {
  if (!state.fight || state.fight._snapped || !GL.hi || !(GL.meshKind === 'real') || !flatZ()) return;
  let n = 0;
  const F = state.fight._flatH!;
  const lift = (h: number) => Math.max(0, Math.min(600, h - F));
  for (const a of state.agents) {
    for (const p of a.tr) {
      const g = groundAt(p[1], p[2]);
      if (g != null) {
        p[3] = g + lift(p[3]);
        n++;
      }
    }
  }
  for (const m of state.fight.missiles || []) {
    for (const k of m.kf || []) {
      const g = groundAt(k[1], k[2]);
      if (g != null) k[3] = g + Math.max(40, Math.min(600, k[3] - F));
    }
  }
  const hs = state.players.flatMap(a => a.tr.map(s => s[3])).sort((x, y) => x - y);
  state.minHeight = hs[Math.floor(hs.length * 0.02)] || 0;
  state.maxHeight = hs[Math.floor(hs.length * 0.98)] || 1;
  state.fight._snapped = n;
  buildAreas();
  fit3d();
}

export function groundAt(x: number, y: number) {
  const TG = GL.ok && GL.hi && (GL.meshKind === 'rebuilt' || GL.meshKind === 'real') ? GL.hi : terrain;
  if (!TG) return null;
  const fi = (x - TG.x0) / TG.G;
  const fj = (y - TG.y0) / TG.G;
  const i = Math.floor(fi);
  const j = Math.floor(fj);
  if (i < 0 || j < 0 || i >= TG.nx - 1 || j >= TG.ny - 1) return null;
  const H = TG.h;
  const n = TG.nx;
  const u = fi - i;
  const v = fj - j;
  const a = H[j * n + i];
  const b = H[j * n + i + 1];
  const c = H[(j + 1) * n + i + 1];
  const d = H[(j + 1) * n + i];
  if (isNaN(a + b + c + d)) return null;
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * u * v + d * (1 - u) * v;
}

// like groundAt, but falls back to the nearest grid point where there is no ground
export function groundNear(x: number, y: number) {
  const g = groundAt(x, y);
  if (g !== null) return g;
  const TG = GL.ok && GL.hi && (GL.meshKind === 'rebuilt' || GL.meshKind === 'real') ? GL.hi : terrain;
  if (!TG) return null;
  const i = Math.max(0, Math.min(TG.nx - 1, Math.round((x - TG.x0) / TG.G)));
  const j = Math.max(0, Math.min(TG.ny - 1, Math.round((y - TG.y0) / TG.G)));
  const v = TG.h[j * TG.nx + i];
  return isNaN(v) ? null : v;
}
