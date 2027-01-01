// The canvases on the page. Components create them and hand them over with attachCanvases() before the first frame.
import { state } from '../state.ts';
import type { Ctx } from '../types.ts';

/** The 2D canvas. In 3D it lies over the WebGL canvas and holds players and labels. */
export let canvas: HTMLCanvasElement;
/** Its context, swapped while the spotlight layer is drawn. */
export let ctx: Ctx;
/** The WebGL canvas. */
export let glCanvas: HTMLCanvasElement;
/** The box around both. */
export let fig: HTMLElement;

export const context2d = (c: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) =>
  c.getContext('2d', options)!;

export function attachCanvases(box: HTMLElement, main: HTMLCanvasElement, webgl: HTMLCanvasElement) {
  fig = box;
  canvas = main;
  ctx = context2d(main);
  glCanvas = webgl;
}

export function setContext(c: Ctx) {
  ctx = c;
}

/** A tainted canvas stays tainted, so recording starts on a new one. */
export function freshCanvas() {
  const n = document.createElement('canvas');
  n.id = 'cv';
  canvas.replaceWith(n);
  canvas = n;
  ctx = context2d(n);
  state.canvasTainted = false;
}
