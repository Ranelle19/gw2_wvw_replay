// WebGL ground: setup, map texture and drawing.
import { c2g, g2c } from '../map/map-info.ts';
import { viewDist } from '../map/props.ts';
import { type MapImage, mapImage, rbOn, rbY, rtGrid, rtOn } from '../map/real-map.ts';
import { rec } from '../playback/recorder.ts';
import { canvas, context2d, glCanvas } from '../render/canvas.ts';
import { draw } from '../render/draw.ts';
import { QDPR } from '../render/quality.ts';
import { c3, fogD } from './camera3d.ts';
import { type Locations, createProgram, isWebGL2 } from './program.ts';
import { rbDraw } from './real-buildings.ts';
import { waterDraw } from './water.ts';
import { opt, state } from '../state.ts';
import type { Point, Sample } from '../types.ts';

export function glTerrainFromRT() {
  const T2 = rtGrid()!;
  const { x0, y0, G, nx, ny, h } = T2;
  const pos = new Float32Array(nx * ny * 3);
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  let n = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      pos[k * 3] = x0 + i * G;
      pos[k * 3 + 1] = h[k];
      pos[k * 3 + 2] = y0 + j * G;
    }
  }
  const S = 32;
  const blocks: number[][] = []; // square blocks of ground, so the ones out of view can be skipped
  for (let J = 0; J < ny - 1; J += S) {
    for (let I = 0; I < nx - 1; I += S) {
      const st = n;
      const j1 = Math.min(ny - 1, J + S);
      const i1 = Math.min(nx - 1, I + S);
      let h0 = 1e18;
      let h1 = -1e18;
      for (let j = J; j <= j1; j++) {
        for (let i = I; i <= i1; i++) {
          const v = h[j * nx + i];
          if (v < h0) h0 = v;
          if (v > h1) h1 = v;
        }
      }
      for (let j = J; j < j1; j++) {
        for (let i = I; i < i1; i++) {
          const a = j * nx + i;
          const b = a + 1;
          const cc = a + nx + 1;
          const d = a + nx;
          idx[n++] = a;
          idx[n++] = d;
          idx[n++] = cc;
          idx[n++] = a;
          idx[n++] = cc;
          idx[n++] = b;
        }
      }
      blocks.push([st, n - st, x0 + I * G, y0 + J * G, h0, x0 + i1 * G, y0 + j1 * G, h1]);
    }
  }
  GL.mesh = glUpload(pos, normalsFor(pos, idx), idx, T2.c);
  GL.mesh.blocks = blocks;
  GL.meshKind = 'real';
  GL.hi = T2;
  GL.texRect = [x0, y0, (nx - 1) * G, (ny - 1) * G];
  GL.texState = 'none';
  glTexFromMapImg();
}

/** The picture of the map and where it goes. */
export interface MapPicture {
  c: HTMLCanvasElement;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

// the map picture as the ground's texture (rows flipped when the replay's y is not flipped)
export function mapImgCanvas({ im, rect }: MapImage, S: [number, number]): MapPicture {
  const ys = rbY();
  const c = document.createElement('canvas');
  c.width = S[0];
  c.height = S[1];
  const g = context2d(c);
  if (ys < 0) {
    g.translate(0, S[1]);
    g.scale(1, -1);
  }
  g.drawImage(im, 0, 0, S[0], S[1]);
  const y0 = ys > 0 ? rect[1] : -rect[3];
  const y1 = ys > 0 ? rect[3] : -rect[1];
  return { c, x0: rect[0], y0, x1: rect[2], y1 };
}

function glTexFromMapImg() {
  if (!mapImage || !GL.ok) return;
  try {
    const m = mapImgCanvas(mapImage, [2048, 2048]);
    const gl = GL.gl!;
    GL.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, GL.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    GL.texRect = [m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0];
    GL.texState = 'ok';
    GL.texSrc = 'pack';
  } catch (e) {
    console.warn('map texture', e);
  }
}

const UNIFORMS = [
  ...(['cam', 'R', 'U', 'Fw', 'f', 've', 'za', 'zb', 'tr', 'tx'] as const),
  ...(['useTex', 'hlo', 'hhi', 'tint', 'fogd', 'contour', 'gridOn', 'fogc'] as const),
] as const;

/** Buffers on the graphics card. */
export interface Mesh {
  /** Number of indices. */
  n: number;
  pb: WebGLBuffer;
  cb: WebGLBuffer;
  ib: WebGLBuffer;
  nb?: WebGLBuffer;
  /** Square blocks of ground: first index, count, and the box around them. */
  blocks?: number[][];
}

/** Ground heights on a grid. */
export interface HeightGrid {
  x0: number;
  y0: number;
  /** Cell size. */
  G: number;
  nx: number;
  ny: number;
  h: Float32Array;
  /** How sure we are of each height, 0 to 1. */
  c?: Float32Array;
}

/** The WebGL view and the ground it shows. */
export const GL = {
  ok: false,
  gl: null as WebGLRenderingContext | null,
  prog: null as WebGLProgram | null,
  loc: null as Locations<(typeof UNIFORMS)[number], 'p' | 'n' | 'c'> | null,
  mesh: null as Mesh | null,
  /** Where the ground comes from. */
  meshKind: null as 'imported' | 'real' | 'rebuilt' | null,
  hi: null as HeightGrid | null,
  tex: null as WebGLTexture | null,
  /** What the texture covers: x, y, width, height. */
  texRect: null as [number, number, number, number] | null,
  texState: 'none' as 'none' | 'loading' | 'ok' | 'failed',
  texSrc: null as 'pack' | null,
  /** An .obj model: vertices and triangles. */
  /** The imported model's vertices where it was placed. */
  impPos: null as Float32Array | null,
  imported: null as { V: Float32Array; F: Uint32Array } | null,
  /** What the last picture depended on, and whether it was drawn twice. */
  last: null as unknown[] | null,
  kept: false,
};

export function glInit() {
  const c = glCanvas;
  let gl: WebGLRenderingContext | null = null;
  try {
    gl =
      c.getContext('webgl2', { antialias: true, alpha: true }) ||
      c.getContext('webgl', { antialias: true, alpha: true });
  } catch (e) {}
  if (!gl) return false;
  if (!isWebGL2(gl) && !gl.getExtension('OES_element_index_uint')) return false;
  const vs = `attribute vec3 p;attribute vec3 n;attribute float c;uniform vec3 cam,R,U,Fw;uniform vec2 f;uniform float ve,za,zb;uniform vec4 tr;varying vec3 vn;varying vec2 uv;varying float vh,vz,vc;varying vec2 vxz;
    void main(){vec3 w=vec3(p.x,p.y*ve,p.z);vec3 d=w-cam;float xc=dot(d,R),yc=dot(d,U),zc=dot(d,Fw);gl_Position=vec4(xc*f.x,yc*f.y,za*zc+zb,zc);
      vn=normalize(vec3(n.x,n.y/ve,n.z));uv=vec2((p.x-tr.x)/tr.z,(p.z-tr.y)/tr.w);vh=p.y;vz=zc;vc=c;vxz=p.xz;}`;
  const fs = `precision highp float;varying vec3 vn;varying vec2 uv;varying float vh,vz,vc;varying vec2 vxz;uniform sampler2D tx;uniform float useTex,hlo,hhi,tint,fogd,contour,gridOn;uniform vec3 fogc;
    void main(){vec3 N=normalize(vn);vec3 L=normalize(vec3(-.45,.8,-.35));float lam=max(0.,dot(N,L));float hemi=.5+.5*N.y;float t=clamp((vh-hlo)/max(1.,hhi-hlo),0.,1.);
      vec3 base=tint>.5?mix(vec3(.12,.25,.7),vec3(.9,.38,.16),t):mix(vec3(.20,.27,.20),vec3(.52,.53,.42),t);
      float slope=1.-N.y;base=mix(base,vec3(.36,.33,.30),clamp(slope*2.2,0.,.7));
      vec4 tc=texture2D(tx,clamp(uv,0.,1.));bool inside=uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.;
      vec3 col=(useTex>.5&&inside&&tc.a>.5)?tc.rgb*1.08:base;
      col*=(.30+.62*lam+.22*hemi);
      if(contour>.5){float d=abs(fract(vh/100.+.5)-.5)*100.;float w=vz*.0011+.8;float l=1.-smoothstep(w*.45,w,d);float major=1.-step(.5,abs(fract(vh/500.+.5)-.5)*500.-w);col=mix(col,col*.45,l*(.35+.3*major));}
      if(gridOn>.5){vec2 g=abs(fract(vxz/1200.+.5)-.5)*1200.;float w=vz*.0016+3.;float l=1.-smoothstep(w*.4,w,min(g.x,g.y));col=mix(col,vec3(.95,.97,1.),l*.16);}
      col=mix(fogc,col,clamp(vc,0.,1.));
      float fg=1.-exp(-vz/fogd);col=mix(col,fogc,clamp(fg,0.,.7));
      gl_FragColor=vec4(col,1.);}`;
  try {
    Object.assign(GL, createProgram(gl, vs, fs, UNIFORMS, ['p', 'n', 'c']));
  } catch (e) {
    console.warn(e);
    return false;
  }
  GL.gl = gl;
  GL.ok = true;
  return true;
}

export function glUpload(pos: Float32Array, nrm: Float32Array, idx: Uint32Array, conf?: Float32Array): Mesh {
  const gl = GL.gl!;
  const upload = (target: number, data: Float32Array | Uint32Array) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data as Float32Array<ArrayBuffer>, gl.STATIC_DRAW);
    return b;
  };
  return {
    n: idx.length,
    cb: upload(gl.ARRAY_BUFFER, conf ?? new Float32Array(pos.length / 3).fill(1)),
    pb: upload(gl.ARRAY_BUFFER, pos),
    nb: upload(gl.ARRAY_BUFFER, nrm),
    ib: upload(gl.ELEMENT_ARRAY_BUFFER, idx),
  };
}

export function normalsFor(pos: Float32Array, idx: Uint32Array) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;
    const ux = pos[b] - pos[a];
    const uy = pos[b + 1] - pos[a + 1];
    const uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a];
    const vy = pos[c + 1] - pos[a + 1];
    const vz = pos[c + 2] - pos[a + 2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    for (const k of [a, b, c]) {
      n[k] += nx;
      n[k + 1] += ny;
      n[k + 2] += nz;
    }
  }
  return n;
}

function buildHiGrid() {
  // high-resolution heightfield for the GPU: fills the whole area, with a confidence value that fades away from where players walked
  const pts: Sample[] = [];
  for (const a of state.agents) for (const s of a.tr) pts.push(s);
  if (!pts.length) return null;
  const q = (arr: number[], f: number) => arr[Math.floor(arr.length * f)];
  const xs = pts.map(p => p[1]).sort((a, b) => a - b);
  const ys = pts.map(p => p[2]).sort((a, b) => a - b);
  const x0 = q(xs, 0.005) - 4000;
  const x1 = q(xs, 0.995) + 4000;
  const y0 = q(ys, 0.005) - 4000;
  const y1 = q(ys, 0.995) + 4000;
  const G = Math.max(60, Math.sqrt(((x1 - x0) * (y1 - y0)) / 36000));
  const nx = Math.ceil((x1 - x0) / G) + 1;
  const ny = Math.ceil((y1 - y0) / G) + 1;
  const N = nx * ny;
  const bins = Array.from({ length: N }, (): number[] => []);
  for (const p of pts) {
    const i = Math.round((p[1] - x0) / G);
    const j = Math.round((p[2] - y0) / G);
    if (i >= 0 && j >= 0 && i < nx && j < ny) bins[j * nx + i].push(p[3]);
  }
  let h = new Float32Array(N).fill(NaN);
  let c = new Float32Array(N);
  bins.forEach((b, k) => {
    if (b.length) {
      b.sort((u, v) => u - v);
      h[k] = b[Math.floor(b.length * 0.2)];
      c[k] = 1;
    }
  });
  const nb = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ];
  for (let pass = 1; pass < 200; pass++) {
    let left = 0;
    const n = h.slice();
    const nc = c.slice();
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (!isNaN(h[k])) continue;
        let s = 0;
        let w = 0;
        for (const [di, dj] of nb) {
          const I = i + di;
          const J = j + dj;
          if (I < 0 || J < 0 || I >= nx || J >= ny) continue;
          const v = h[J * nx + I];
          if (!isNaN(v)) {
            s += v;
            w++;
          }
        }
        if (w >= 2 || (w >= 1 && pass > 3)) {
          n[k] = s / w;
          nc[k] = Math.max(0, 1 - pass / 32);
        } else left++;
      }
    }
    h = n;
    c = nc;
    if (!left) break;
  }
  for (let k = 0; k < N; k++) if (isNaN(h[k])) h[k] = state.minHeight;
  const blur = (src: Float32Array<ArrayBuffer>, passes: number) => {
    let a = src;
    for (let p = 0; p < passes; p++) {
      const b = a.slice();
      for (let j = 1; j < ny - 1; j++) {
        for (let i = 1; i < nx - 1; i++) {
          const k = j * nx + i;
          b[k] = (a[k] * 4 + a[k - 1] + a[k + 1] + a[k - nx] + a[k + nx]) / 8;
        }
      }
      a = b;
    }
    return a;
  };
  // keep detail where data is dense, smooth where it was guessed
  const hs = blur(h, 2);
  const hb = blur(h, 8);
  for (let k = 0; k < N; k++) h[k] = hs[k] * c[k] + hb[k] * (1 - c[k]);
  c = blur(c, 3);
  return { x0, y0, G, nx, ny, h, c };
}

export function glTerrainFromGrid() {
  if (!GL.ok) return;
  if (rtOn()) {
    glTerrainFromRT();
    return;
  }
  const T2 = buildHiGrid();
  if (!T2) return;
  const { x0, y0, G, nx, ny, h, c } = T2;
  const pos = new Float32Array(nx * ny * 3);
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  let n = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      pos[k * 3] = x0 + i * G;
      pos[k * 3 + 1] = h[k];
      pos[k * 3 + 2] = y0 + j * G;
    }
  }
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const cc = a + nx + 1;
      const d = a + nx;
      if (c[a] + c[b] + c[cc] + c[d] < 0.02) continue;
      idx[n++] = a;
      idx[n++] = d;
      idx[n++] = cc;
      idx[n++] = a;
      idx[n++] = cc;
      idx[n++] = b;
    }
  }
  const I = idx.slice(0, n);
  GL.mesh = glUpload(pos, normalsFor(pos, I), I, c);
  GL.meshKind = 'rebuilt';
  GL.hi = T2;
  GL.texRect = [x0, y0, (nx - 1) * G, (ny - 1) * G];
  GL.texState = 'none';
}

export function glBuildTexture() {
  if (
    !GL.ok ||
    !state.map ||
    !state.map.online ||
    !GL.texRect ||
    GL.texState === 'loading' ||
    GL.texState === 'ok' ||
    GL.texState === 'failed'
  ) {
    return;
  }
  GL.texState = 'loading';
  const [x0, y0, w, h] = GL.texRect;
  const S = 2048;
  const cv2 = document.createElement('canvas');
  cv2.width = S;
  cv2.height = S;
  const c2 = context2d(cv2);
  // pick zoom so one tile pixel ~ texture pixel
  const contPerPx = (w * state.map.sx) / S;
  let z = Math.round(state.map.maxZ - Math.log2(Math.max(contPerPx, 1e-6)));
  z = Math.max(1, Math.min(state.map.maxZ, z));
  const T_ = 256 * 2 ** (state.map.maxZ - z);
  const [ax, ay] = g2c(x0, y0);
  const [bx, by] = g2c(x0 + w, y0 + h);
  const X0 = Math.min(ax, bx);
  const X1 = Math.max(ax, bx);
  const Y0 = Math.min(ay, by);
  const Y1 = Math.max(ay, by);
  const jobs: Point[] = [];
  for (let tx_ = Math.floor(X0 / T_); tx_ * T_ < X1; tx_++) {
    for (let ty = Math.floor(Y0 / T_); ty * T_ < Y1; ty++) jobs.push([tx_, ty]);
  }
  if (jobs.length > 400) {
    GL.texState = 'failed';
    return;
  }
  let left = jobs.length;
  let good = 0;
  const done = () => {
    if (--left > 0) return;
    if (!good) {
      GL.texState = 'failed';
      updMapNote();
      return;
    }
    try {
      const gl = GL.gl!;
      GL.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, GL.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv2);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      GL.texState = 'ok';
    } catch (e) {
      GL.texState = 'failed';
    }
    updMapNote();
    if (!state.playing) draw();
  };
  for (const [tx_, ty] of jobs) {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      const [p, q] = c2g(tx_ * T_, ty * T_);
      const [r, s] = c2g((tx_ + 1) * T_, (ty + 1) * T_);
      const px = ((Math.min(p, r) - x0) / w) * S;
      const py = ((Math.min(q, s) - y0) / h) * S;
      const pw = (Math.abs(r - p) / w) * S;
      const ph = (Math.abs(s - q) / h) * S;
      c2.drawImage(im, px, py, pw + 1, ph + 1);
      good++;
      done();
    };
    im.onerror = done;
    im.src = `https://tiles.guildwars2.com/${state.map.cont}/${state.map.floor}/${z}/${tx_}/${ty}.jpg`;
  }
}

export function updMapNote() {
  state.terrainNote = !GL.ok
    ? '3D uses the simple renderer (WebGL not available).'
    : `3D terrain: ${GL.meshKind === 'imported' ? 'imported model' : GL.meshKind === 'real' ? 'real ground from the game files' : 'rebuilt from player positions'}. Map image on terrain: ${GL.texState === 'ok' ? (GL.texSrc === 'pack' ? 'yes (top-down picture of the map)' : 'yes') : GL.texState === 'loading' ? 'loading…' : GL.texState === 'failed' ? 'not available (offline, or the tile server blocked it)' : 'needs the GW2 API'}.`;
}

export function glDraw() {
  const c = glCanvas;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const dpr = QDPR();
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  // players are on the canvas above this one: while the camera rests, the last picture stays,
  // from the second one on because a shader's first frame can come out slightly different. A recording reads it back, which needs a fresh one
  const now = [
    c.width,
    c.height,
    W,
    H,
    ...c3.pos,
    ...c3.f,
    c3.tx,
    c3.ty,
    c3.tz,
    c3.dist,
    state.heightScale,
    rbY(),
    state.minHeight,
    state.maxHeight,
    GL.mesh,
    GL.tex,
    GL.texState,
    ...(GL.texRect || []),
    state.realMap,
    state.realMap && state.realMap.ver,
    state.focusCircle && state.focusCircle.x,
    state.focusCircle && state.focusCircle.y,
    state.focusCircle && state.focusCircle.r,
    ...Object.values(opt),
  ];
  const old = GL.last;
  if (!rec && old && old.length === now.length && now.every((v, i) => v === old[i])) {
    if (GL.kept) return;
    GL.kept = true;
  } else GL.kept = false;
  GL.last = now;
  const gl = GL.gl!;
  gl.viewport(0, 0, c.width, c.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const m = GL.mesh;
  if (!m) {
    if (opt.bld && rbOn()) rbDraw();
    return;
  }
  gl.enable(gl.DEPTH_TEST);
  gl.useProgram(GL.prog);
  const L = GL.loc!;
  const n = 20;
  const far = 400000;
  gl.uniform3fv(L.cam, c3.pos);
  gl.uniform3fv(L.R, c3.r);
  gl.uniform3fv(L.U, c3.u);
  gl.uniform3fv(L.Fw, c3.f);
  gl.uniform2f(L.f, (2 * c3.F) / W, (2 * c3.F) / H);
  gl.uniform1f(L.ve, state.heightScale);
  gl.uniform1f(L.za, (far + n) / (far - n));
  gl.uniform1f(L.zb, (-2 * far * n) / (far - n));
  const tr = GL.texRect || [0, 0, 1, 1];
  gl.uniform4f(L.tr, tr[0], tr[1], tr[2], tr[3]);
  gl.uniform1f(L.useTex, GL.texState === 'ok' && opt.map ? 1 : 0);
  gl.uniform1f(L.hlo, state.minHeight - 300);
  gl.uniform1f(L.hhi, state.maxHeight + 300);
  gl.uniform1f(L.tint, opt.height ? 1 : 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, GL.tex);
  gl.uniform1i(L.tx, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.pb);
  gl.enableVertexAttribArray(L.p);
  gl.vertexAttribPointer(L.p, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.nb!);
  gl.enableVertexAttribArray(L.n);
  gl.vertexAttribPointer(L.n, 3, gl.FLOAT, false, 0, 0);
  if (L.c >= 0) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.cb);
    gl.enableVertexAttribArray(L.c);
    gl.vertexAttribPointer(L.c, 1, gl.FLOAT, false, 0, 0);
  }
  gl.uniform3f(L.fogc, 0.133, 0.204, 0.247);
  gl.uniform1f(L.fogd, fogD());
  gl.uniform1f(L.contour, opt.contours ? 1 : 0);
  gl.uniform1f(L.gridOn, opt.grid3d ? 1 : 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
  if (m.blocks) {
    for (const b of m.blocks) {
      if (viewDist(b[2], b[3], b[4], b[5], b[6], b[7], 1) >= 0) {
        gl.drawElements(gl.TRIANGLES, b[1], gl.UNSIGNED_INT, b[0] * 4);
      }
    }
  } else gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
  if (opt.bld && rbOn()) rbDraw();
  waterDraw();
}
