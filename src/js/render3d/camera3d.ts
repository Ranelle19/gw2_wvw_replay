// 3D camera and projection.
import { canvas } from '../render/canvas.ts';
import { state } from '../state.ts';
import type { ScreenPoint } from '../types.ts';

export const c3 = {
  tx: 0,
  ty: 0,
  tz: 0,
  yaw: 0.35,
  pitch: 0.55,
  dist: 6000,
  F: 800,
  W: 0,
  H: 0,
  /** Where the camera is, and the directions right, up and forward. */
  pos: [0, 0, 0],
  r: [1, 0, 0],
  u: [0, 1, 0],
  f: [0, 0, -1],
  /** Where the camera is moving to after a double click. */
  goal: null as number[] | null,
  /** Has been pointed at this fight. */
  init: false,
};

// world: X = game x (east), Y = height * VE (up), Z = game y (south)
export const fogD = () => Math.max(16000, c3.dist * 5);

export const fogA = (zc: number) => 1 - 0.45 * Math.min(1, 1 - Math.exp(-zc / fogD())); // distant things fade a little, like the ground

export function setup3dCam() {
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const cp = Math.cos(c3.pitch);
  c3.W = W;
  c3.H = H;
  c3.F = H / (2 * Math.tan(0.45));
  c3.pos = [
    c3.tx + c3.dist * Math.sin(c3.yaw) * cp,
    c3.ty + c3.dist * Math.sin(c3.pitch),
    c3.tz + c3.dist * Math.cos(c3.yaw) * cp,
  ];
  const look = [c3.tx - c3.pos[0], c3.ty - c3.pos[1], c3.tz - c3.pos[2]];
  const L = Math.hypot(...look);
  const f = look.map(v => v / L);
  const R = Math.hypot(f[2], f[0]) || 1;
  const r = [-f[2] / R, 0, f[0] / R];
  c3.f = f;
  c3.r = r;
  c3.u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
}

export function P3(x: number, h: number, z: number): ScreenPoint | null {
  // game x, height, game y -> [sx, sy, depth] or null
  const dx = x - c3.pos[0];
  const dy = h * state.heightScale - c3.pos[1];
  const dz = z - c3.pos[2];
  const zc = dx * c3.f[0] + dy * c3.f[1] + dz * c3.f[2];
  if (zc < 20) return null;
  const xc = dx * c3.r[0] + dy * c3.r[1] + dz * c3.r[2];
  const yc = dx * c3.u[0] + dy * c3.u[1] + dz * c3.u[2];
  return [c3.W / 2 + (xc * c3.F) / zc, c3.H / 2 - (yc * c3.F) / zc, zc];
}

export function fit3d() {
  const pts = state.players.flatMap(a => a.tr);
  if (!pts.length) return;
  const xs = pts.map(p => p[1]).sort((a, b) => a - b);
  const ys = pts.map(p => p[2]).sort((a, b) => a - b);
  const hs = pts.map(p => p[3]).sort((a, b) => a - b);
  const q = (r: number[], f: number) => r[Math.floor(r.length * f)];
  c3.tx = q(xs, 0.5);
  c3.tz = q(ys, 0.5);
  c3.ty = q(hs, 0.5) * state.heightScale;
  c3.dist = Math.max(2500, Math.max(q(xs, 0.95) - q(xs, 0.05), q(ys, 0.95) - q(ys, 0.05)) * 1.1);
  c3.yaw = 0.35;
  c3.pitch = 0.55;
}
