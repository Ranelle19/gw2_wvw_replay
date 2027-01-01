// Switches between the 2D map and the 3D view.
import { c3, fit3d } from './camera3d.ts';
import { draw } from '../render/draw.ts';
import { state } from '../state.ts';

export function set3d(on: boolean) {
  if (!state.fight) return;
  state.view3d = on;
  if (on && !c3.init) {
    fit3d();
    c3.init = true;
  }
  draw();
}
