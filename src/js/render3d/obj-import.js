// Imported terrain (.obj).
import { draw } from '../render/draw.js';
import { GL, glBuildTexture, glTerrainFromGrid, glUpload, normalsFor, updMapNote } from './gl.js';
import { terrain } from './terrain.js';
import { state } from '../state.js';
import { $ } from '../util/dom.js';

function parseOBJ(text) {
  const V = [];
  const F = [];
  for (const line of text.split('\n')) {
    if (line.charCodeAt(0) === 118 && line.charCodeAt(1) === 32) {
      const p = line.trim().split(/\s+/);
      V.push(+p[1], +p[2], +p[3]);
    } else if (line.charCodeAt(0) === 102 && line.charCodeAt(1) === 32) {
      const p = line
        .trim()
        .split(/\s+/)
        .slice(1)
        .map(s => {
          const v = parseInt(s, 10);
          return v < 0 ? V.length / 3 + v : v - 1;
        });
      for (let k = 1; k < p.length - 1; k++) F.push(p[0], p[k], p[k + 1]);
    }
  }
  return { V: new Float32Array(V), F: new Uint32Array(F) };
}

function applyImported() {
  const im = GL.imported;
  if (!im || !GL.ok) return;
  const x = GL.xf;
  const V = im.V;
  const pos = new Float32Array(V.length);
  const c = Math.cos((x.rot * Math.PI) / 180);
  const s = Math.sin((x.rot * Math.PI) / 180);
  for (let i = 0; i < V.length; i += 3) {
    const a = V[i];
    const up = x.zup ? V[i + 2] : V[i + 1];
    let b = x.zup ? V[i + 1] : V[i + 2];
    if (x.flipy) b = -b;
    const ra = a * c - b * s;
    const rb = a * s + b * c;
    pos[i] = ra * x.scale + x.ox;
    pos[i + 1] = up * x.scale + x.oh;
    pos[i + 2] = rb * x.scale + x.oy;
  }
  GL.mesh = glUpload(pos, normalsFor(pos, im.F), im.F);
  GL.meshKind = 'imported';
  GL.impPos = pos;
  let mnx = 1e18;
  let mxx = -1e18;
  let mny = 1e18;
  let mxy = -1e18;
  for (let i = 0; i < pos.length; i += 3) {
    mnx = Math.min(mnx, pos[i]);
    mxx = Math.max(mxx, pos[i]);
    mny = Math.min(mny, pos[i + 2]);
    mxy = Math.max(mxy, pos[i + 2]);
  }
  GL.texRect = [mnx, mny, mxx - mnx, mxy - mny];
  GL.texState = 'none';
  glBuildTexture();
  updMapNote();
  draw();
}

function autoAlign() {
  const im = GL.imported;
  if (!im || !terrain) return;
  const x = GL.xf;
  x.ox = x.oy = x.oh = 0;
  const V = im.V;
  const sh = [];
  const mn = [1e18, 1e18];
  const mx = [-1e18, -1e18];
  for (let i = 0; i < V.length; i += 3) {
    const a = V[i];
    const b = (x.zup ? V[i + 1] : V[i + 2]) * (x.flipy ? -1 : 1);
    const up = x.zup ? V[i + 2] : V[i + 1];
    mn[0] = Math.min(mn[0], a);
    mx[0] = Math.max(mx[0], a);
    mn[1] = Math.min(mn[1], b);
    mx[1] = Math.max(mx[1], b);
    sh.push(up);
  }
  // if the model is already in game units it overlaps the fight; otherwise centre it on the fight
  const med = k => {
    const v = state.players.flatMap(q => q.tr.map(t => t[k])).sort((u, w) => u - w);
    return v[Math.floor(v.length / 2)];
  };
  const fx = med(1);
  const fy = med(2);
  const cxm = ((mn[0] + mx[0]) / 2) * x.scale;
  const cym = ((mn[1] + mx[1]) / 2) * x.scale;
  const overlaps = fx > mn[0] * x.scale && fx < mx[0] * x.scale && fy > mn[1] * x.scale && fy < mx[1] * x.scale;
  if (!overlaps) {
    x.ox = fx - cxm;
    x.oy = fy - cym;
  }
  sh.sort((a, b) => a - b);
  const gm = terrain.h.filter(v => !isNaN(v));
  gm.sort((a, b) => a - b);
  x.oh = gm[Math.floor(gm.length / 2)] - sh[Math.floor(sh.length / 2)] * x.scale;
  syncXfInputs();
  applyImported();
}

function syncXfInputs() {
  for (const k of ['scale', 'ox', 'oy', 'oh', 'rot']) $('#xf-' + k).value = +GL.xf[k].toFixed(3);
  $('#xf-zup').checked = GL.xf.zup;
  $('#xf-flipy').checked = GL.xf.flipy;
}

export function initObjImport() {
  $('#objfile').onchange = async e => {
    const f = e.target.files[0];
    if (!f || !state.fight) return;
    if (!GL.ok) {
      $('#objnote').textContent = 'Needs WebGL.';
      return;
    }
    $('#objnote').textContent = 'Reading ' + f.name + '…';
    try {
      const im = parseOBJ(await f.text());
      if (!im.F.length) throw new Error('no faces found');
      GL.imported = im;
      GL.xf = { scale: 1, ox: 0, oy: 0, oh: 0, zup: false, flipy: false, rot: 0 };
      autoAlign();
      $('#objnote').textContent =
        `${f.name}: ${(im.V.length / 3).toLocaleString('en')} vertices, ${(im.F.length / 3).toLocaleString('en')} triangles.`;
      if (!state.view3d) $('#v3').click();
    } catch (err) {
      $('#objnote').textContent = 'Could not read this file: ' + err.message;
    }
  };
  for (const k of ['scale', 'ox', 'oy', 'oh', 'rot']) {
    $('#xf-' + k).onchange = e => {
      GL.xf[k] = +e.target.value || 0;
      if (k === 'scale' && !GL.xf.scale) GL.xf.scale = 1;
      applyImported();
    };
  }
  $('#xf-zup').onchange = e => {
    GL.xf.zup = e.target.checked;
    autoAlign();
  };
  $('#xf-flipy').onchange = e => {
    GL.xf.flipy = e.target.checked;
    autoAlign();
  };
  $('#xf-auto').onclick = () => autoAlign();
  $('#xf-reset').onclick = () => {
    GL.imported = null;
    glTerrainFromGrid();
    glBuildTexture();
    updMapNote();
    draw();
  };
}
