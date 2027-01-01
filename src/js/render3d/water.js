// Water planes, pools and rivers.
import { MAPPACK, packKey } from '../map/map-packs.js';
import { rbOn, rbY } from '../map/real-map.js';
import { MAPWATER } from '../map/water-data.js';
import { canvas } from '../render/canvas.js';
import { c3, fogD } from './camera3d.js';
import { GL } from './gl.js';
import { opt, state } from '../state.js';

// water: see-through sheets over the ground and the objects
const waterGl = { prog: null, loc: null, mesh: null, key: null };

function waterGeometry(key) {
  const w = MAPWATER[key];
  const V = [];
  const I = [];
  const fan = (pts, h, lava) => {
    const o = V.length / 4;
    for (const [x, y] of pts) V.push(x, y, h, lava);
    for (let k = 2; k < pts.length; k++) I.push(o, o + k - 1, o + k);
  };
  if (!w) return null;
  if (w.plane !== undefined) {
    const [x0, y0, x1, y1] = MAPPACK[key].rect;
    fan(
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ],
      w.plane,
      0,
    );
  }
  for (const p of w.pools || []) fan(p.p, p.h, 0);
  for (const r of w.rivers || []) {
    const p = r.p;
    const at = i => p[Math.max(0, Math.min(p.length - 1, i))];
    const line = [];
    for (let i = 0; i < p.length - 1; i++) {
      for (let k = 0; k < 6 || (k === 6 && i === p.length - 2); k++) {
        const t = k / 6;
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        line.push(
          [0, 1, 2].map(
            j =>
              0.5 *
              (2 * b[j] +
                (c[j] - a[j]) * t +
                (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
                (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
          ),
        );
      }
    }
    const o = V.length / 4;
    line.forEach((q, i) => {
      const a = line[Math.max(0, i - 1)];
      const b = line[Math.min(line.length - 1, i + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const s = r.w / 2 / (Math.hypot(dx, dy) || 1);
      V.push(q[0] - dy * s, q[1] + dx * s, q[2], r.lava || 0, q[0] + dy * s, q[1] - dx * s, q[2], r.lava || 0);
      if (i) I.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2 - 1, o + i * 2 + 1, o + i * 2);
    });
  }
  return { V: new Float32Array(V), I: new Uint16Array(I) };
}

function waterInit() {
  const gl = GL.gl;
  const sh = (t, src) => {
    const s = gl.createShader(t);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vs = `attribute vec4 p;uniform vec3 cam,R,U,Fw;uniform vec2 f;uniform float ve,za,zb,ys;varying vec3 d;varying vec2 w;varying float vz,lava;
    void main(){vec3 q=vec3(p.x,p.z*ve,p.y*ys);d=q-cam;w=q.xz;lava=p.w;vz=dot(d,Fw);gl_Position=vec4(dot(d,R)*f.x,dot(d,U)*f.y,za*vz+zb,vz);}`;
  const fs = `precision highp float;varying vec3 d;varying vec2 w;varying float vz,lava;uniform vec3 fogc,focus;uniform float fogd;
    void main(){if(focus.z>0.&&distance(w,focus.xy)>focus.z)discard;
      float up=abs(normalize(d).y),wave=sin(w.x*.011+sin(w.y*.006)*2.)*sin(w.y*.013+sin(w.x*.005)*2.)*exp(-vz/9000.);
      vec3 col=mix(vec3(.36,.52,.58),vec3(.10,.30,.38),smoothstep(0.,.7,up))+wave*.03;float a=mix(.82,.55,up);
      if(lava>.5){col=vec3(.95,.36,.08)+wave*.12;a=.9;}
      gl_FragColor=vec4(mix(col,fogc,clamp(1.-exp(-vz/fogd),0.,.7)),a);}`;
  try {
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
    waterGl.prog = pr;
  } catch (e) {
    console.warn('water', e);
    waterGl.prog = false;
    return;
  }
  waterGl.loc = { p: gl.getAttribLocation(waterGl.prog, 'p') };
  for (const u of ['cam', 'R', 'U', 'Fw', 'f', 've', 'za', 'zb', 'ys', 'fogc', 'fogd', 'focus']) {
    waterGl.loc[u] = gl.getUniformLocation(waterGl.prog, u);
  }
}

export function waterDraw() {
  if (!opt.water || !rbOn() || GL.meshKind !== 'real') return;
  const gl = GL.gl;
  const key = packKey(state.realMap.mid);
  if (waterGl.prog === null) waterInit();
  if (!waterGl.prog) return;
  if (waterGl.key !== key) {
    if (waterGl.mesh) {
      gl.deleteBuffer(waterGl.mesh.vb);
      gl.deleteBuffer(waterGl.mesh.ib);
    }
    waterGl.key = key;
    const g = waterGeometry(key);
    waterGl.mesh = null;
    if (g) {
      const vb = gl.createBuffer();
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, g.V, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.I, gl.STATIC_DRAW);
      waterGl.mesh = { vb, ib, n: g.I.length };
    }
  }
  const m = waterGl.mesh;
  if (!m) return;
  const L = waterGl.loc;
  const n = 20;
  const far = 400000;
  for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
  gl.useProgram(waterGl.prog);
  gl.uniform3fv(L.cam, c3.pos);
  gl.uniform3fv(L.R, c3.r);
  gl.uniform3fv(L.U, c3.u);
  gl.uniform3fv(L.Fw, c3.f);
  gl.uniform2f(L.f, (2 * c3.F) / canvas.clientWidth, (2 * c3.F) / canvas.clientHeight);
  gl.uniform1f(L.ve, state.heightScale);
  gl.uniform1f(L.ys, rbY());
  gl.uniform1f(L.za, (far + n) / (far - n));
  gl.uniform1f(L.zb, (-2 * far * n) / (far - n));
  gl.uniform3f(L.fogc, 0.133, 0.204, 0.247);
  gl.uniform1f(L.fogd, fogD());
  gl.uniform3f(
    L.focus,
    state.focusCircle ? state.focusCircle.x : 0,
    state.focusCircle ? state.focusCircle.y : 0,
    state.focusCircle ? state.focusCircle.r : 0,
  );
  gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
  gl.enableVertexAttribArray(L.p);
  gl.vertexAttribPointer(L.p, 4, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.disableVertexAttribArray(L.p);
}
