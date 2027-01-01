// Mouse and touch input on the map.
import { propHideAt } from '../map/props.ts';
import { S2W, W2S, cam } from '../render/camera2d.ts';
import { canvas } from '../render/canvas.ts';
import { draw } from '../render/draw.ts';
import { spotToggle } from '../render/spotlight.ts';
import { c3, setup3dCam } from '../render3d/camera3d.ts';
import { groundAt } from '../render3d/terrain.ts';
import { state } from '../state.ts';
import type { Agent, Point, Point3 } from '../types.ts';
import { openPlayerMenu } from './player-menu.tsx';
import { showTip } from './tooltip.tsx';

/** The player at a place on the canvas. */
function playerAt(sx: number, sy: number): Agent | null {
  if (state.view3d) {
    let hit = null;
    let depth = Infinity;
    for (const a of state.players) {
      if (!a.cur || !a.hb || !a.scr) continue;
      const [x0, y0, x1, y1] = a.hb;
      if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1 && a.scr[2] < depth) {
        depth = a.scr[2];
        hit = a;
      }
    }
    if (hit) return hit;
  }
  let best = null;
  let bestDistance = 14;
  for (const a of state.players) {
    if (!a.cur || (state.view3d && !a.scr)) continue;
    const [x, y] = state.view3d ? [a.scr![0], a.scr![1] - 6] : W2S(a.cur.s[1], a.cur.s[2]);
    const d = Math.hypot(x - sx, y - sy);
    if (d < bestDistance) {
      bestDistance = d;
      best = a;
    }
  }
  return best;
}

/** Summons and gadgets at a place on the canvas, the topmost first. */
const gadgetsAt = (sx: number, sy: number, margin: number) =>
  state.gadgets
    .filter(([, x, y, hw, hh]) => Math.abs(sx - x) <= hw + margin && Math.abs(sy - y) <= hh + margin)
    .map(([a]) => a)
    .reverse();

/** Where the ground is at a place on the canvas in 3D. */
function groundUnder(sx: number, sy: number): Point3 | null {
  setup3dCam();
  const dx = (sx - canvas.clientWidth / 2) / c3.F;
  const dy = (sy - canvas.clientHeight / 2) / c3.F;
  const ray = [0, 1, 2].map(i => c3.f[i] + c3.r[i] * dx - c3.u[i] * dy);
  const length = Math.hypot(...ray);
  const step = Math.max(10, c3.dist / 250);
  for (let t = 0; t < c3.dist * 4; t += step) {
    const [x, y, z] = ray.map((v, i) => c3.pos[i] + (v / length) * t);
    const ground = groundAt(x, z);
    if (ground !== null && y <= ground * state.heightScale) return [x, ground * state.heightScale, z];
  }
  return null;
}

const redraw = () => {
  if (!state.playing) draw();
};

const onCanvas = (e: MouseEvent): Point => {
  const r = canvas.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};

const zoom2d = (z: number) => Math.max(0.003, Math.min(2, z));
const distance3d = (d: number) => Math.max(300, Math.min(80000, d));

/** Moves the 3D camera's target along the ground by a distance on the screen. */
function pan3d(from: { tx: number; tz: number }, dx: number, dy: number) {
  const k = c3.dist / c3.F;
  const forwardX = -Math.sin(c3.yaw);
  const forwardZ = -Math.cos(c3.yaw);
  state.selected = null;
  c3.tx = from.tx - dx * k * Math.cos(c3.yaw) + dy * k * forwardX * 1.4;
  c3.tz = from.tz + dx * k * Math.sin(c3.yaw) + dy * k * forwardZ * 1.4;
}

/** Tooltip for what is there. Returns nothing when it is empty ground. */
function tipAt(e: PointerEvent, ms?: number) {
  const [x, y] = onCanvas(e);
  const player = playerAt(x, y);
  const summon = player ? null : (gadgetsAt(x, y, 0)[0] ?? null);
  const agent = player ?? summon;
  showTip(agent && { x, y, agent, here: player ? gadgetsAt(x, y, 4) : [] }, ms);
  if (state.hoveredSummon === summon) return;
  state.hoveredSummon = summon;
  if (!state.playing) requestAnimationFrame(() => draw());
}

interface Drag {
  x: number;
  y: number;
  moved: boolean;
  /** Pan instead of orbit in 3D. */
  pan: boolean;
  /** The player menu opened while the finger was down. */
  held: boolean;
  from: ReturnType<typeof cameraNow>;
}

const cameraNow = () => ({
  ...cam,
  yaw: c3.yaw,
  pitch: c3.pitch,
  tx: c3.tx,
  tz: c3.tz,
  dist: c3.dist,
});

/** Keeps the clicks a browser sends after a long press away from the menu. */
function swallowClicks() {
  const types = ['mousedown', 'mouseup', 'click'];
  const swallow = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  for (const t of types) addEventListener(t, swallow, true);
  setTimeout(() => {
    for (const t of types) removeEventListener(t, swallow, true);
  }, 450);
}

/** Drag, pinch, click and wheel on the box around the canvases. */
export function attachMapInput(fig: HTMLElement) {
  let drag: Drag | null = null;
  /** Fingers on the map. */
  const fingers = new Map<number, Point>();
  let pinch: (ReturnType<typeof twoFingers> & { from: ReturnType<typeof cameraNow> }) | null = null;
  let holdTimer = 0;

  function twoFingers() {
    const [[ax, ay], [bx, by]] = [...fingers.values()];
    return { apart: Math.hypot(ax - bx, ay - by) || 1, x: (ax + bx) / 2, y: (ay + by) / 2 };
  }

  function movePinch({ from, ...start }: NonNullable<typeof pinch>) {
    const now = twoFingers();
    const k = now.apart / start.apart;
    const dx = now.x - start.x;
    const dy = now.y - start.y;
    if (state.view3d) {
      c3.dist = distance3d(from.dist / k);
      pan3d(from, dx, dy);
    } else {
      const r = canvas.getBoundingClientRect();
      const x = r.left + canvas.clientWidth / 2;
      const y = r.top + canvas.clientHeight / 2;
      cam.z = zoom2d(from.z * k);
      cam.x = (start.x - x) / from.z + from.x - (now.x - x) / cam.z;
      cam.y = (start.y - y) / from.z + from.y - (now.y - y) / cam.z;
      if (Math.abs(dx) + Math.abs(dy) > 8) state.selected = null;
    }
    redraw();
  }

  function moveDrag(d: Drag, e: PointerEvent) {
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) {
      d.moved = true;
      if (!state.view3d) state.selected = null;
    }
    if (!state.view3d) {
      cam.x = d.from.x - dx / cam.z;
      cam.y = d.from.y - dy / cam.z;
    } else if (d.pan) pan3d(d.from, dx, dy);
    else {
      c3.yaw = d.from.yaw - dx * 0.006;
      c3.pitch = Math.max(0.06, Math.min(1.5, d.from.pitch + dy * 0.005));
    }
    redraw();
  }

  /** A finger went up. Returns whether that was all there is to do. */
  function liftFinger(e: PointerEvent) {
    fingers.delete(e.pointerId);
    clearTimeout(holdTimer);
    if (pinch) {
      if (fingers.size < 2) pinch = drag = null;
      return true;
    }
    if (drag?.held) {
      drag = null;
      swallowClicks();
      return true;
    }
    if (drag && !drag.moved && state.fight) tipAt(e, 3500);
    return false;
  }

  fig.addEventListener('contextmenu', e => e.preventDefault());
  fig.addEventListener('pointerdown', e => {
    fig.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      clearTimeout(holdTimer);
      if (fingers.size >= 2) {
        pinch = { ...twoFingers(), from: cameraNow() };
        drag = null;
        return;
      }
      holdTimer = setTimeout(() => {
        if (!drag || drag.moved || !state.fight || fingers.size !== 1) return;
        const player = playerAt(...onCanvas(e));
        if (!player) return;
        drag.held = true;
        showTip(null);
        openPlayerMenu(player, e.clientX, e.clientY);
        navigator.vibrate?.(15);
      }, 550);
    }
    drag = {
      x: e.clientX,
      y: e.clientY,
      moved: false,
      pan: e.button === 2 || e.shiftKey,
      held: false,
      from: cameraNow(),
    };
  });
  fig.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch) {
        if (fingers.size >= 2 && state.fight) movePinch(pinch);
        return;
      }
    }
    if (!state.fight) return;
    if (drag) moveDrag(drag, e);
    else if (e.pointerType !== 'touch') tipAt(e);
  });
  fig.addEventListener('pointercancel', e => {
    fingers.delete(e.pointerId);
    clearTimeout(holdTimer);
    if (fingers.size < 2) pinch = null;
    drag = null;
  });
  fig.addEventListener('pointerup', e => {
    if (e.pointerType === 'touch' && liftFinger(e)) return;
    const clicked = drag && !drag.moved && state.fight;
    drag = null;
    if (!clicked) {
      if (e.button !== 2) redraw();
      return;
    }
    const at = onCanvas(e);
    const player = playerAt(...at);
    if (e.button === 2) {
      if (player) openPlayerMenu(player, e.clientX, e.clientY);
      return;
    }
    if (state.view3d && e.altKey) {
      propHideAt(...at);
      return;
    }
    if (player) {
      if (e.ctrlKey || e.shiftKey || e.metaKey) spotToggle([player]);
      else state.selected = player;
    }
    redraw();
  });
  fig.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      if (!state.fight) return;
      if (state.view3d) c3.dist = distance3d(c3.dist * Math.exp(e.deltaY * 0.0015));
      else {
        // the spot under the mouse stays there
        const at = onCanvas(e);
        const before = S2W(...at);
        cam.z = zoom2d(cam.z * Math.exp(-e.deltaY * 0.0015));
        const after = S2W(...at);
        cam.x += before[0] - after[0];
        cam.y += before[1] - after[1];
      }
      redraw();
    },
    { passive: false },
  );
  fig.addEventListener('dblclick', e => {
    if (!state.fight) return;
    const at = onCanvas(e);
    state.selected = null;
    if (state.view3d) {
      const ground = groundUnder(...at);
      if (ground) {
        c3.goal = ground;
        c3.dist = Math.max(800, c3.dist * 0.6);
      }
    } else {
      [cam.x, cam.y] = S2W(...at);
      cam.z = zoom2d(cam.z * 1.8);
    }
    draw();
  });
}
