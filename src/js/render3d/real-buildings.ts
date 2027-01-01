// Draws the real map objects in WebGL.
import { rbRanges } from '../map/props.ts';
import { rbY } from '../map/real-map.ts';
import { rbMesh } from '../render/buildings2d.ts';
import { canvas } from '../render/canvas.ts';
import { c3, fogD } from './camera3d.ts';
import { GL, type Mesh } from './gl.ts';
import { type Locations, createProgram, isWebGL2 } from './program.ts';
import { groundAt } from './terrain.ts';
import { opt, state } from '../state.ts';

// GPU: indexed mesh; the flat look and the stone/rock colours are worked out per pixel from the surface slope
const UNIFORMS = [
  ...(['cam', 'R', 'U', 'Fw', 'f', 've', 'za', 'zb', 'ys', 'fogc', 'fogd', 'focus'] as const),
  ...(['tex', 'tr', 'useTex', 'sl', 'sc', 'camw'] as const),
] as const;

export const RBGL = {
  prog: null as WebGLProgram | null,
  loc: null as Locations<(typeof UNIFORMS)[number], 'p' | 'c'> | null,
  mesh: null as Mesh | null,
};

function rbInit() {
  const gl = GL.gl!;
  const gl2 = isWebGL2(gl);
  const deriv = gl2 || !!gl.getExtension('OES_standard_derivatives');
  const vs =
    (gl2
      ? '#version 300 es\nin vec3 p;in float c;out vec3 wp;out float vz;out vec2 wxz;out float vc;out float vh;'
      : 'attribute vec3 p;attribute float c;varying vec3 wp;varying float vz;varying vec2 wxz;varying float vc;varying float vh;') +
    `uniform vec3 cam,R,U,Fw;uniform vec2 f;uniform float ve,za,zb,ys;
    void main(){vc=c;vh=p.z;vec3 w=vec3(p.x,p.z*ve,p.y*ys);vec3 d=w-cam;wp=d;wxz=w.xz;float xc=dot(d,R),yc=dot(d,U),zc=dot(d,Fw);gl_Position=vec4(xc*f.x,yc*f.y,za*zc+zb,zc);vz=zc;}`;
  const fs =
    (gl2
      ? '#version 300 es\nprecision highp float;in vec3 wp;in float vz;in vec2 wxz;in float vc;in float vh;out vec4 oc;'
      : (deriv ? '#extension GL_OES_standard_derivatives : enable\n' : '') +
        'precision highp float;varying vec3 wp;varying float vz;varying vec2 wxz;varying float vc;varying float vh;') +
    `uniform vec3 fogc;uniform float fogd;uniform vec3 focus;uniform sampler2D tex;uniform vec4 tr;uniform float useTex;uniform vec4 sl,sc;uniform vec3 camw;
    void main(){if(focus.z>0.&&distance(wxz,focus.xy)>focus.z)discard;
      if(sl.x>.5){vec3 w=wp+camw;if(distance(w.xz,sc.xy)<sl.z){if(sl.x<1.5){if(w.y>sl.y)discard;}else if(dot(w.xz-sc.xy,sc.zw)>0.)discard;}}vec3 N=${deriv ? 'normalize(cross(dFdx(wp),dFdy(wp)))' : 'vec3(0.,1.,0.)'};if(dot(N,wp)>0.)N=-N;
      float ay=abs(N.y),cat=floor(vc/50.+.01),vr=mod(vc,50.)/49.-.5;
      vec3 tc=vec3(.55,.53,.48);if(useTex>.5)tc=${gl2 ? 'texture' : 'texture2D'}(tex,clamp((wxz-tr.xy)/tr.zw,0.,1.)).rgb;
      float tl=dot(tc,vec3(.33)),snow=smoothstep(.62,.8,tl)*step(.5,ay);
      vec3 base;
      if(cat<.5){            // buildings: pale limestone walls, darker sloped stone, roofs from the map picture
        vec3 stone=vec3(.72,.69,.62)+vr*.06;stone=mix(stone,tc,.18);
        base=ay<.35?stone*(.92+.08*fract(vh/180.+vr)):ay>.8?mix(tc*1.08,vec3(.58,.52,.45),.35):mix(stone*.82,vec3(.46,.38,.30),.35);
      }else if(cat<1.5){     // rocks and cliffs: grey-brown rock, tops take the ground colour (grass, sand, snow)
        vec3 rock=vec3(.47,.44,.40)+vr*.07;rock=mix(rock,tc,.28);base=ay>.65?mix(rock,tc*1.05,.65):rock*(.9+.1*fract(vh/260.));
      }else if(cat<2.5){     // trees and plants: foliage green, tinted by the local ground
        vec3 leaf=vec3(.24,.36,.19)+vec3(.05,.07,.02)*vr*2.;base=mix(leaf,tc*.8,.22);
      }else{                 // small details: weathered wood
        base=vec3(.50,.39,.28)+vr*.08;
      }
      base=mix(base,vec3(.92,.94,.97),snow*.7);
      vec3 L=normalize(vec3(-.45,.8,-.35));float lam=max(0.,dot(N,L));vec3 col=base*(.36+.58*lam+.18*max(0.,N.y))+vec3(.03,.04,.05)*(1.-ay);
      float fg=1.-exp(-vz/fogd);col=mix(col,fogc,clamp(fg,0.,.7));${gl2 ? 'oc' : 'gl_FragColor'}=vec4(col,1.);}`;
  try {
    Object.assign(RBGL, createProgram(gl, vs, fs, UNIFORMS, ['p', 'c']));
  } catch (e) {
    console.warn(e);
    return false;
  }
  return true;
}

export function rbDraw() {
  if (!state.realMap || !state.realMap.ni) return true;
  const gl = GL.gl!;
  if (!RBGL.prog && !rbInit()) return false;
  const M = RBGL.mesh ?? rbMesh();
  const L = RBGL.loc!;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const n = 20;
  const far = 400000;
  for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
  gl.useProgram(RBGL.prog);
  gl.enable(gl.DEPTH_TEST);
  gl.uniform3fv(L.cam, c3.pos);
  gl.uniform3fv(L.R, c3.r);
  gl.uniform3fv(L.U, c3.u);
  gl.uniform3fv(L.Fw, c3.f);
  gl.uniform2f(L.f, (2 * c3.F) / W, (2 * c3.F) / H);
  gl.uniform1f(L.ve, state.heightScale);
  gl.uniform1f(L.ys, rbY());
  gl.uniform1f(L.za, (far + n) / (far - n));
  gl.uniform1f(L.zb, (-2 * far * n) / (far - n));
  gl.uniform3f(L.fogc, 0.133, 0.204, 0.247);
  gl.uniform1f(L.fogd, fogD());
  gl.uniform3fv(L.camw, c3.pos);
  {
    const m = state.view3d ? opt.slice : 0;
    const g = groundAt(c3.tx, c3.tz) ?? 0;
    const dx = c3.pos[0] - c3.tx;
    const dz = c3.pos[2] - c3.tz;
    const dl = Math.hypot(dx, dz) || 1;
    gl.uniform4f(L.sl, m, (g + opt.sliceH) * state.heightScale, opt.sliceR, 0);
    gl.uniform4f(L.sc, c3.tx, c3.tz, dx / dl, dz / dl);
  }
  {
    const ok = GL.texState === 'ok' && GL.tex;
    gl.uniform1f(L.useTex, ok && GL.texRect ? 1 : 0);
    if (ok && GL.texRect) {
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
  const fc: [number, number, number][] = state.focusCircle
    ? [[state.focusCircle.x, state.focusCircle.y, state.focusCircle.r]]
    : [];
  gl.uniform3f(L.focus, 0, 0, 0);
  for (const [st, c] of rbRanges(1, fc, true)) gl.drawElements(gl.TRIANGLES, c, gl.UNSIGNED_INT, st * 4); // keeps, towers, camps, ruins: always (inside the fight focus)
  const rad = opt.detail;
  if (rad !== 0) {
    gl.uniform3f(L.focus, c3.tx, c3.tz, rad < 0 ? 0 : rad);
    const cc: [number, number, number][] = rad < 0 ? fc : [[c3.tx, c3.tz, rad], ...fc];
    for (const [st, c] of rbRanges(0, cc, true)) gl.drawElements(gl.TRIANGLES, c, gl.UNSIGNED_INT, st * 4);
  } // everything else: near the view
  gl.disableVertexAttribArray(L.p);
  if (L.c >= 0) gl.disableVertexAttribArray(L.c);
  return true;
}
