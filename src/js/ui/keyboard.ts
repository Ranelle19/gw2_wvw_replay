// Keyboard shortcuts.
import { eveningIndex, openEve } from '../logs/evening.ts';
import { jump, togglePlay } from '../playback/player.ts';
import { draw } from '../render/draw.ts';
import { c3 } from '../render3d/camera3d.ts';
import { groundAt } from '../render3d/terrain.ts';
import { opt, state } from '../state.ts';
import { toggleFocus } from './header.tsx';
import { setCinema, setSliceHeight } from './layers-menu.tsx';
import { closePlayerMenu } from './player-menu.tsx';

const skip = (ms: number) => () => jump(state.time + ms);

/** Moves the 3D camera over the ground: how far forward and to the right. */
const walk = (forward: number, right: number) => () => {
  const step = c3.dist * 0.06;
  const x = -Math.sin(c3.yaw) * step;
  const z = -Math.cos(c3.yaw) * step;
  move3d(x * forward - z * right, z * forward + x * right);
};

const turn = (angle: number) => () => {
  c3.yaw += angle;
  move3d(0, 0);
};

function move3d(x: number, z: number) {
  state.selected = null;
  c3.tx += x;
  c3.tz += z;
  const ground = groundAt(c3.tx, c3.tz);
  if (ground !== null) c3.ty += (ground * state.heightScale - c3.ty) * 0.5;
  if (!state.playing) draw();
}

const switchFight = (by: number) => () => {
  const i = eveningIndex() + by;
  if (state.evening[i]) openEve(i);
};

const ALWAYS: Record<string, () => void> = {
  h: () => toggleHelp(),
  '?': () => toggleHelp(),
  u: () => setCinema(!state.cinema),
  pagedown: switchFight(1),
  pageup: switchFight(-1),
};

const IN_FIGHT: Record<string, () => void> = {
  ' ': togglePlay,
  arrowright: skip(5000),
  arrowleft: skip(-5000),
  '.': skip(200),
  ',': skip(-200),
  f: toggleFocus,
};

const IN_3D: Record<string, () => void> = {
  w: walk(1, 0),
  s: walk(-1, 0),
  a: walk(0, -1),
  d: walk(0, 1),
  q: turn(0.08),
  e: turn(-0.08),
};

const IN_SLICE: Record<string, () => void> = {
  '[': () => setSliceHeight(opt.sliceH - 100),
  ']': () => setSliceHeight(opt.sliceH + 100),
};

function toggleHelp() {
  state.dialog = state.dialog === 'help' ? null : 'help';
}

function actionFor(key: string) {
  const in3d = state.fight && state.view3d;
  return (
    ALWAYS[key] ?? (state.fight && IN_FIGHT[key]) ?? (in3d && IN_3D[key]) ?? (in3d && opt.slice ? IN_SLICE[key] : null)
  );
}

export function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    closePlayerMenu();
    if (state.dialog) e.preventDefault();
    state.dialog = null;
    return;
  }
  const target = e.target as HTMLElement;
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName) || e.ctrlKey || e.altKey || e.metaKey) return;
  const action = actionFor(e.key.toLowerCase());
  if (!action) return;
  e.preventDefault();
  action();
}
