// Mouse and touch input on the map.
import { BN, CN } from '../core/game-data.js';
import { boonAt } from '../fight/analysis.js';
import { teamName } from '../fight/sides.js';
import { propHideAt } from '../map/props.js';
import { S2W, W2S, cam } from '../render/camera2d.js';
import { canvas, fig } from '../render/canvas.js';
import { draw } from '../render/draw.js';
import { spotToggle } from '../render/spotlight.js';
import { GADUNK, SIEGE, gadgetLabel, gadgetName } from '../render/summons.js';
import { barAt, dn, hpAt } from '../render/tokens.js';
import { c3, setup3dCam } from '../render3d/camera3d.js';
import { groundAt } from '../render3d/terrain.js';
import { drawn, state } from '../state.js';
import { ctxAt, openCtx } from './player-menu.js';
import { $, esc } from '../util/dom.js';

let drag = null;

const TP = new Map();

let pinch = null;

let lpTimer = 0;

function pinchNow() {
  const [a, b] = [...TP.values()];
  return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
}

function pinchMove() {
  const s = pinchNow();
  const k = s.d / pinch.d;
  const dx = s.mx - pinch.mx;
  const dy = s.my - pinch.my;
  if (state.view3d) {
    c3.dist = Math.max(300, Math.min(80000, pinch.dist / k));
    const kk = c3.dist / c3.F;
    const fx = -Math.sin(c3.yaw);
    const fz = -Math.cos(c3.yaw);
    state.selected = null;
    c3.tx = pinch.tx - dx * kk * Math.cos(c3.yaw) + dy * kk * fx * 1.4;
    c3.tz = pinch.tz + dx * kk * Math.sin(c3.yaw) + dy * kk * fz * 1.4;
  } else {
    const r = canvas.getBoundingClientRect();
    const W2 = canvas.clientWidth / 2;
    const H2 = canvas.clientHeight / 2;
    const wx = (pinch.mx - r.left - W2) / pinch.z + pinch.cx;
    const wy = (pinch.my - r.top - H2) / pinch.z + pinch.cy;
    cam.z = Math.max(0.003, Math.min(2, pinch.z * k));
    cam.x = wx - (s.mx - r.left - W2) / cam.z;
    cam.y = wy - (s.my - r.top - H2) / cam.z;
    if (Math.abs(dx) + Math.abs(dy) > 8) state.selected = null;
  }
  if (!state.playing) draw();
}

function showTip(e) {
  const r = canvas.getBoundingClientRect();
  const tip = $('#tip');
  const h = pick(e.clientX - r.left, e.clientY - r.top);
  const gx = e.clientX - r.left;
  const gy = e.clientY - r.top;
  const gHere = [
    ...new Set(
      state.gadgets
        .filter(([a, x, y, hw, hh]) => Math.abs(gx - x) <= hw + 4 && Math.abs(gy - y) <= hh + 4)
        .map(g => gadgetName(g[0]) + (g[0].own ? ` (${dn(g[0].own)}'s)` : '')),
    ),
  ];
  if (h) {
    const s = h.cur.s;
    tip.style.display = 'block';
    tip.style.top = e.clientY - r.top + 10 + 'px';
    const cl = h.bc
      ? Object.keys(CN)
          .filter(id => boonAt(h, id, state.time))
          .map(
            id =>
              `<span style="color:${CN[id][1]}">${CN[id][0]}${boonAt(h, id, state.time) > 1 ? ' ×' + boonAt(h, id, state.time) : ''}</span>`,
          )
          .join(' · ')
      : '';
    const bl = h.bc
      ? Object.keys(BN)
          .filter(id => boonAt(h, id, state.time))
          .map(
            id =>
              `<span style="color:${BN[id][1]}">${BN[id][0]}${boonAt(h, id, state.time) > 1 ? ' ×' + boonAt(h, id, state.time) : ''}</span>`,
          )
          .join(' · ')
      : '';
    tip.innerHTML = `<b>${esc(dn(h))}</b><br>${esc(h.sp)} · ${esc(teamName(h.t))}${h.sq ? ' · group ' + esc(h.g) : ''}<br>Health ${Math.round(hpAt(h, state.time))}%${barAt(h, state.time) > 0 ? ` + ${Math.round(barAt(h, state.time))}% barrier` : ''} · ${h.cur.st === 'ok' ? 'fighting' : h.cur.st === 'down' ? '<b style="color:var(--eb)">downed</b>' : 'dead'}<br>height ${Math.round(s[3])}${bl ? '<br>' + bl : ''}${cl ? '<br>' + cl : ''}${gHere.length ? `<br><span style="opacity:.8">Also here: ${gHere.map(esc).join(', ')}</span>` : ''}`;
    tip.style.whiteSpace = 'normal';
    tip.style.maxWidth = '300px';
    const lx = e.clientX - r.left + 14;
    tip.style.left = Math.max(4, Math.min(lx, r.width - tip.offsetWidth - 8)) + 'px';
  } else {
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    let g = null;
    for (let i = state.gadgets.length - 1; i >= 0; i--) {
      const [a, x, y, hw, hh] = state.gadgets[i];
      if (Math.abs(mx - x) <= hw && Math.abs(my - y) <= hh) {
        g = a;
        break;
      }
    }
    if (g !== state.hoveredSummon) {
      state.hoveredSummon = g;
      if (!state.playing) requestAnimationFrame(() => draw());
    }
    if (g) {
      const hp = hpAt(g, state.time);
      const lab = gadgetLabel(g);
      tip.style.display = 'block';
      tip.style.top = my + 10 + 'px';
      tip.innerHTML = `<b>${esc(gadgetName(g))}</b>${lab !== '?' ? ` <span style="opacity:.7">(${esc(lab)})</span>` : ''}<br>${g.t != null ? esc(teamName(g.t)) + ' · ' : ''}${SIEGE.test(g.n || '') ? 'siege' : g.gad ? 'placed object' : 'summon'}${g.own ? ' · ' + esc(dn(g.own)) + "'s" : ''}${hp > 0 && hp < 99.5 ? ` · health ${Math.round(hp)}%` : ''}${GADUNK(g.n) ? '<br><span style="opacity:.7">arcdps did not record a name for it</span>' : ''}`;
      tip.style.whiteSpace = 'normal';
      tip.style.maxWidth = '300px';
      tip.style.left = Math.max(4, Math.min(mx + 14, r.width - tip.offsetWidth - 8)) + 'px';
      return null;
    }
    tip.style.display = 'none';
  }
  if (h && state.hoveredSummon) {
    state.hoveredSummon = null;
    if (!state.playing) requestAnimationFrame(() => draw());
  }
  return h;
}

const tEnd = e => {
  if (e.pointerType !== 'touch') return false;
  TP.delete(e.pointerId);
  clearTimeout(lpTimer);
  if (pinch) {
    if (TP.size < 2) {
      pinch = null;
      drag = null;
    }
    return true;
  }
  if (drag && drag.lp) {
    drag = null;
    const sw = c => {
      c.stopPropagation();
      c.preventDefault();
    };
    for (const k of ['mousedown', 'mouseup', 'click']) addEventListener(k, sw, true);
    setTimeout(() => {
      for (const k of ['mousedown', 'mouseup', 'click']) removeEventListener(k, sw, true);
    }, 450);
    return true;
  }
  if (drag && !drag.moved && state.fight) {
    const tip = $('#tip');
    showTip(e);
    clearTimeout(tEnd.tt);
    tEnd.tt = setTimeout(() => (tip.style.display = 'none'), 3500);
  }
  return false;
};

function pick(sx, sy) {
  if (state.view3d) {
    let hit = null;
    let hz = 1e18;
    for (const a of state.players) {
      const b = a.hb;
      if (!a.cur || !b || !a.scr) continue;
      if (sx >= b[0] && sx <= b[2] && sy >= b[1] && sy <= b[3] && a.scr[2] < hz) {
        hz = a.scr[2];
        hit = a;
      }
    }
    if (hit) return hit;
  }
  let best = null;
  let bd = 196;
  for (const a of state.players) {
    if (!a.cur) continue;
    if (state.view3d && !a.scr) continue;
    const [x, y] = state.view3d ? [a.scr[0], a.scr[1] - 6] : W2S(a.cur.s[1], a.cur.s[2]);
    const d = (x - sx) ** 2 + (y - sy) ** 2;
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  return best;
}

function rayGround(sx, sy) {
  setup3dCam();
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  let d = [0, 1, 2].map(i => c3.f[i] + (c3.r[i] * (sx - W / 2)) / c3.F - (c3.u[i] * (sy - H / 2)) / c3.F);
  const L = Math.hypot(...d);
  d = d.map(v => v / L);
  const step = Math.max(10, c3.dist / 250);
  for (let t = 0; t < c3.dist * 4; t += step) {
    const x = c3.pos[0] + d[0] * t;
    const y = c3.pos[1] + d[1] * t;
    const z = c3.pos[2] + d[2] * t;
    const g = groundAt(x, z);
    if (g !== null && y <= g * state.heightScale) return [x, g * state.heightScale, z];
  }
  return null;
}

export function initPointer() {
  fig.addEventListener('contextmenu', e => e.preventDefault());
  // Firefox fires contextmenu after pointerup, when our menu is already under the cursor: keep the browser menu away from it
  document.addEventListener(
    'contextmenu',
    e => {
      if ((e.target.closest && e.target.closest('#ctx')) || performance.now() - ctxAt < 800) e.preventDefault();
    },
    true,
  );
  fig.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      TP.set(e.pointerId, [e.clientX, e.clientY]);
      clearTimeout(lpTimer);
      if (TP.size >= 2) {
        const s = pinchNow();
        pinch = { ...s, z: cam.z, cx: cam.x, cy: cam.y, dist: c3.dist, tx: c3.tx, tz: c3.tz };
        drag = null;
        fig.setPointerCapture(e.pointerId);
        return;
      }
      if (pinch) return;
      lpTimer = setTimeout(() => {
        if (!drag || drag.moved || !state.fight || TP.size !== 1) return;
        const r = canvas.getBoundingClientRect();
        const h = pick(e.clientX - r.left, e.clientY - r.top);
        if (h) {
          drag.lp = true;
          $('#tip').style.display = 'none';
          openCtx(h, e.clientX, e.clientY);
          navigator.vibrate && navigator.vibrate(15);
        }
      }, 550);
    }
    drag = {
      x: e.clientX,
      y: e.clientY,
      cx: cam.x,
      cy: cam.y,
      moved: false,
      pan: e.button === 2 || e.shiftKey,
      yaw: c3.yaw,
      pitch: c3.pitch,
      tx: c3.tx,
      tz: c3.tz,
    };
    fig.setPointerCapture(e.pointerId);
  });
  fig.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && TP.has(e.pointerId)) {
      TP.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch) {
        if (TP.size >= 2 && state.fight) pinchMove();
        return;
      }
    }
    if (!state.fight) return;
    if (e.pointerType === 'touch' && !drag) return;
    if (drag && state.view3d) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.pan) {
        state.selected = null;
        const k = c3.dist / c3.F;
        const fx = -Math.sin(c3.yaw);
        const fz = -Math.cos(c3.yaw);
        c3.tx = drag.tx - dx * k * Math.cos(c3.yaw) + dy * k * fx * 1.4;
        c3.tz = drag.tz + dx * k * Math.sin(c3.yaw) + dy * k * fz * 1.4;
      } else {
        c3.yaw = drag.yaw - dx * 0.006;
        c3.pitch = Math.max(0.06, Math.min(1.5, drag.pitch + dy * 0.005));
      }
      if (!state.playing) draw();
      return;
    }
    if (drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) {
        drag.moved = true;
        state.selected = null;
      }
      cam.x = drag.cx - dx / cam.z;
      cam.y = drag.cy - dy / cam.z;
      if (!state.playing) draw();
      return;
    }
    showTip(e);
  });
  fig.addEventListener('pointercancel', e => {
    if (e.pointerType === 'touch') {
      TP.delete(e.pointerId);
      clearTimeout(lpTimer);
      if (TP.size < 2) pinch = null;
      drag = null;
    }
  });
  fig.addEventListener('pointerup', e => {
    if (tEnd(e)) return;
    if (e.button === 2) {
      if (drag && !drag.moved && state.fight) {
        const r = canvas.getBoundingClientRect();
        const h = pick(e.clientX - r.left, e.clientY - r.top);
        if (h) openCtx(h, e.clientX, e.clientY);
      }
      drag = null;
      return;
    }
    if (drag && !drag.moved && state.fight && state.view3d && e.altKey) {
      const r = canvas.getBoundingClientRect();
      propHideAt(e.clientX - r.left, e.clientY - r.top);
      drag = null;
      return;
    }
    if (drag && !drag.moved && state.fight) {
      const r = canvas.getBoundingClientRect();
      const h = pick(e.clientX - r.left, e.clientY - r.top);
      if (h && (e.ctrlKey || e.shiftKey || e.metaKey)) {
        spotToggle([h]);
      } else if (h) {
        state.selected = h;
        drawn.roster = drawn.feed = '';
      }
    }
    drag = null;
    if (!state.playing) draw();
  });
  fig.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      if (!state.fight) return;
      if (state.view3d) {
        c3.dist = Math.max(300, Math.min(80000, c3.dist * Math.exp(e.deltaY * 0.0015)));
        if (!state.playing) draw();
        return;
      }
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      const [wx, wy] = S2W(mx, my);
      cam.z = Math.max(0.003, Math.min(2, cam.z * Math.exp(-e.deltaY * 0.0015)));
      const [nx, ny] = S2W(mx, my);
      cam.x += wx - nx;
      cam.y += wy - ny;
      if (!state.playing) draw();
    },
    { passive: false },
  );
  fig.addEventListener('dblclick', e => {
    if (!state.fight) return;
    const r = canvas.getBoundingClientRect();
    const sx = e.clientX - r.left;
    const sy = e.clientY - r.top;
    state.selected = null;
    if (state.view3d) {
      const h = rayGround(sx, sy);
      if (h) {
        c3.goal = h;
        c3.dist = Math.max(800, c3.dist * 0.6);
      }
    } else {
      const [wx, wy] = S2W(sx, sy);
      cam.x = wx;
      cam.y = wy;
      cam.z = Math.min(2, cam.z * 1.8);
    }
    draw();
  });
}
