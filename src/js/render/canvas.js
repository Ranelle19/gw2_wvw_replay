// The main 2D canvas. Its context is swapped while the spotlight layer is drawn.
import { state } from '../state.js';
import { $ } from '../util/dom.js';

export let canvas = $('#cv');

export let ctx = canvas.getContext('2d');

export const fig = $('#fig');

export function setContext(c) {
  ctx = c;
}

export function freshCanvas() {
  const n = document.createElement('canvas');
  n.id = 'cv';
  canvas.replaceWith(n);
  canvas = n;
  ctx = canvas.getContext('2d');
  state.canvasTainted = false;
}
