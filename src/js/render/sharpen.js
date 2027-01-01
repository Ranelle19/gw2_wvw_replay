// Sharpens the 2D map tiles.
import { rbRanges } from '../map/props.js';
import { rbOn, rbY } from '../map/real-map.js';
import { rbMesh } from './buildings2d.js';
import { S2W, W2S, cam } from './camera2d.js';
import { canvas, ctx } from './canvas.js';
import { draw } from './draw.js';
import { QDPR } from './quality.js';
import { GL } from '../render3d/gl.js';
import { RBGL } from '../render3d/real-buildings.js';
import { opt, state } from '../state.js';
import { $ } from '../util/dom.js';

// light unsharp mask, so the picture looks crisper when it is stretched
export function unsharp(c, k) {
  const g = c.getContext('2d', { willReadFrequently: true });
  const W = c.width;
  const H = c.height;
  const d = g.getImageData(0, 0, W, H);
  const a = d.data;
  const b = new Uint8ClampedArray(a);
  for (let y = 1; y < H - 1; y++) {
    let i = (y * W + 1) * 4;
    for (let x = 1; x < W - 1; x++, i += 4) {
      for (let ch = 0; ch < 3; ch++) {
        const j = i + ch;
        const m = (b[j - 4] + b[j + 4] + b[j - W * 4] + b[j + W * 4] + b[j] * 4) / 8;
        a[j] = b[j] + k * (b[j] - m) * 2;
      }
    }
  }
  g.putImageData(d, 0, 0);
}

// sharp detail when zoomed in: buildings, walls, rocks and trees rendered from above with WebGL into cached tiles
const SHARP = { key: '', tiles: new Map(), prog: null, fb: null, rb: null, tex: null, px: 512 };

function sharpProg() {
  const gl = GL.gl;
  const gl2 = RBGL.gl2 || (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext);
  const deriv = gl2 || !!gl.getExtension('OES_standard_derivatives');
  const vs =
    (gl2
      ? '#version 300 es\nin vec3 p;in float c;out vec3 wp;out float vc;'
      : 'attribute vec3 p;attribute float c;varying vec3 wp;varying float vc;') +
    `uniform vec4 tl;uniform vec2 hr;
    void main(){vc=c;float wy=p.y*tl.w;wp=vec3(p.x,wy,p.z);gl_Position=vec4((p.x-tl.x)/tl.z*2.-1.,(wy-tl.y)/tl.z*2.-1.,1.-2.*clamp((p.z-hr.x)/(hr.y-hr.x),0.,1.),1.);}`;
  const fs =
    (gl2
      ? '#version 300 es\nprecision highp float;in vec3 wp;in float vc;out vec4 oc;'
      : (deriv ? '#extension GL_OES_standard_derivatives : enable\n' : '') +
        'precision highp float;varying vec3 wp;varying float vc;') +
    `uniform sampler2D tex;uniform vec4 tr;uniform float useTex;
    void main(){vec3 N=${deriv ? 'normalize(cross(dFdx(wp),dFdy(wp)))' : 'vec3(0.,0.,1.)'};if(N.z<0.)N=-N;
      float up=N.z,cat=floor(vc/50.+.01),vr=mod(vc,50.)/49.-.5;
      vec3 tc=vec3(.55,.53,.48);if(useTex>.5)tc=${gl2 ? 'texture' : 'texture2D'}(tex,clamp((wp.xy-tr.xy)/tr.zw,0.,1.)).rgb;
      vec3 base;
      if(cat<.5){vec3 stone=vec3(.74,.71,.64)+vr*.06;stone=mix(stone,tc,.15);base=up<.35?stone*.82:up>.8?mix(tc*1.05,vec3(.62,.56,.48),.45):mix(stone*.85,vec3(.48,.40,.32),.35);}
      else if(cat<1.5){vec3 rock=vec3(.50,.47,.43)+vr*.07;rock=mix(rock,tc,.3);base=up>.65?mix(rock,tc*1.05,.55):rock*.9;}
      else if(cat<2.5){vec3 leaf=vec3(.22,.34,.17)+vec3(.05,.07,.02)*vr*2.;base=mix(leaf,tc*.8,.2);}
      else{base=vec3(.52,.41,.30)+vr*.08;}
      vec3 L=normalize(vec3(-.45,-.55,.7));float lam=max(0.,dot(N,L));vec3 col=base*(.42+.62*lam);
      ${gl2 ? 'oc' : 'gl_FragColor'}=vec4(col,cat>1.5&&cat<2.5?.9:1.);}`;
  const sh = (t, src) => {
    const s = gl.createShader(t);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
  SHARP.prog = pr;
  SHARP.loc = {};
  for (const u of ['tl', 'hr', 'tex', 'tr', 'useTex']) SHARP.loc[u] = gl.getUniformLocation(pr, u);
  SHARP.loc.p = gl.getAttribLocation(pr, 'p');
  SHARP.loc.c = gl.getAttribLocation(pr, 'c');
  const N = SHARP.px;
  SHARP.ctex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, SHARP.ctex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  SHARP.rb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, SHARP.rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, N, N);
  SHARP.fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, SHARP.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, SHARP.ctex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, SHARP.rb);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) throw new Error('framebuffer');
  SHARP.buf = new Uint8Array(N * N * 4);
}

function sharpRender(x0, y0, S) {
  const gl = GL.gl;
  const N = SHARP.px;
  if (!SHARP.prog) sharpProg();
  if (!RBGL.mesh) rbMesh();
  const M = RBGL.mesh;
  const L = SHARP.loc;
  gl.bindFramebuffer(gl.FRAMEBUFFER, SHARP.fb);
  gl.viewport(0, 0, N, N);
  gl.clearColor(0, 0, 0, 0);
  gl.clearDepth(1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
  gl.useProgram(SHARP.prog);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LESS);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.uniform4f(L.tl, x0, y0, S, rbY());
  gl.uniform2f(L.hr, -30000, 30000);
  {
    const ok = GL.texState === 'ok' && GL.tex && GL.texRect;
    gl.uniform1f(L.useTex, ok ? 1 : 0);
    if (ok) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, GL.tex);
      gl.uniform1i(L.tex, 0);
      gl.uniform4f(L.tr, ...GL.texRect);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, M.pb);
  gl.enableVertexAttribArray(L.p);
  gl.vertexAttribPointer(L.p, 3, gl.FLOAT, false, 0, 0);
  if (L.c >= 0) {
    gl.bindBuffer(gl.ARRAY_BUFFER, M.cb);
    gl.enableVertexAttribArray(L.c);
    gl.vertexAttribPointer(L.c, 1, gl.UNSIGNED_BYTE, false, 0, 0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, M.ib);
  {
    const c = [[x0 + S / 2, y0 + S / 2, S * 0.72]];
    for (const p of [1, 0]) {
      for (const [st, n] of rbRanges(p, c)) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, st * 4);
    }
  }
  gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, SHARP.buf);
  gl.disableVertexAttribArray(L.p);
  if (L.c >= 0) gl.disableVertexAttribArray(L.c);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const tmp = SHARP.tmp || (SHARP.tmp = Object.assign(document.createElement('canvas'), { width: N, height: N }));
  tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(SHARP.buf), N, N), 0, 0);
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const sh = Math.max(1.5, Math.min(6, (N / S) * 60));
  g.shadowColor = 'rgba(0,0,0,.5)';
  g.shadowBlur = sh;
  g.shadowOffsetX = sh * 0.6;
  g.shadowOffsetY = sh * 0.8;
  g.drawImage(tmp, 0, 0);
  return c;
}

function sharpOn() {
  return (
    opt.sharp !== false &&
    opt.map2d &&
    rbOn() &&
    GL.ok &&
    state.realMap &&
    state.realMap.ni &&
    state.realMap2d &&
    state.realMap2d.ground
  );
}

export function sharpTiles() {
  if (!sharpOn()) return;
  const g = state.realMap2d.ground;
  const gp = (g.c.width / (g.x1 - g.x0)) * 0.6;
  const dpr = QDPR();
  const want = cam.z * dpr;
  if (want < gp * 1.2) return; // the picture is still sharp enough
  let lv = Math.ceil(Math.log2(want * 64));
  lv = Math.max(0, Math.min(5, lv));
  const ppu = 2 ** lv / 64;
  const S = SHARP.px / ppu;
  const key = [state.realMap.key, state.realMap.ver, rbY()].join('|');
  if (SHARP.key !== key) {
    SHARP.key = key;
    SHARP.tiles.clear();
  }
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const [ax, ay] = S2W(0, 0);
  const [bx, by] = S2W(W, H);
  const t0 = performance.now();
  let pending = 0;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  for (let ty = Math.floor(Math.min(ay, by) / S); ty * S < Math.max(ay, by); ty++) {
    for (let tx = Math.floor(Math.min(ax, bx) / S); tx * S < Math.max(ax, bx); tx++) {
      if (state.focusCircle) {
        const dx = Math.max(tx * S - state.focusCircle.x, 0, state.focusCircle.x - (tx + 1) * S);
        const dy = Math.max(ty * S - state.focusCircle.y, 0, state.focusCircle.y - (ty + 1) * S);
        if (dx * dx + dy * dy > state.focusCircle.r * state.focusCircle.r) continue;
      }
      const k = lv + '/' + tx + '/' + ty;
      let c = SHARP.tiles.get(k);
      if (!c) {
        if (performance.now() - t0 > (state.playing ? 8 : 40)) {
          pending++;
          c = null;
        } else {
          try {
            c = sharpRender(tx * S, ty * S, S);
          } catch (e) {
            console.warn('sharp', e);
            opt.sharp = false;
            break;
          }
          SHARP.tiles.set(k, c);
        }
      } else {
        SHARP.tiles.delete(k);
        SHARP.tiles.set(k, c);
      }
      if (!c) {
        const up = SHARP.tiles.get(lv - 1 + '/' + Math.floor(tx / 2) + '/' + Math.floor(ty / 2));
        if (up) {
          const h = SHARP.px / 2;
          const [p, q] = W2S(tx * S, ty * S);
          ctx.drawImage(up, (tx & 1) * h, (ty & 1) * h, h, h, p, q, S * cam.z, S * cam.z);
        }
        continue;
      }
      const [p, q] = W2S(tx * S, ty * S);
      ctx.drawImage(c, p, q, S * cam.z + 0.5, S * cam.z + 0.5);
    }
  }
  ctx.restore();
  while (SHARP.tiles.size > 80) SHARP.tiles.delete(SHARP.tiles.keys().next().value);
  if (pending && !state.playing) {
    requestAnimationFrame(() => {
      if (!state.playing) draw();
    });
  }
  if (GL.gl && state.view3d === false) {
    const c = $('#gl');
    GL.gl.viewport(0, 0, c.width, c.height);
  }
}
