// Movable windows: drag to move, × shrinks one to a round bubble, a click on the bubble brings it back.
import { type ParentProps, For, Show, createSignal, onSettled } from 'solid-js';
import { PHONE, SLIM } from '../environment.ts';
import { draw } from '../render/draw.ts';
import { parts } from '../render/layout.ts';
import { state } from '../state.ts';
import { alertBox } from '../toast.ts';
import type { Point } from '../types.ts';
import { reactive } from '../util/reactive.ts';
import { readJSON, readSetting, saveJSON } from '../util/settings.ts';

const WINDOWS = {
  panel: ['Squad & analysis', '📋'],
  hud: ['Squad frames', '👥'],
  score: ['Scoreboard', '⚔'],
  kfeed: ['Kill feed', '☠'],
  legend: ['Legend', 'ℹ'],
  mini: ['Minimap', '🗺'],
  kpis: ['Fight stats', '📊'],
  skillbar: ['Skill bar', '🗡️'],
  hits: ['What hit them', '🎯'],
} as const;

export type WindowName = keyof typeof WINDOWS;

const NAMES = Object.keys(WINDOWS) as WindowName[];

interface WindowState {
  /** Shrunk to its bubble. */
  min: boolean;
  /** Where the person dragged the window and its bubble. They are shown at the nearest place on the screen. */
  pos: Point | null;
  bubble: Point | null;
  el: HTMLElement | null;
}

/** Phones and ?embed=slim keep their own layout. */
const storageKey = () => (PHONE() ? 'gw2r_win_m' : SLIM ? 'gw2r_win_slim' : 'gw2r_win');

type Saved = Partial<Record<WindowName, { min?: boolean; pos?: Point | null; bpos?: Point | null }>>;
const saved = readJSON<Saved>(storageKey(), {});

export const windows = Object.fromEntries(
  NAMES.map(name => [
    name,
    reactive<WindowState>(
      { min: !!saved[name]?.min, pos: saved[name]?.pos ?? null, bubble: saved[name]?.bpos ?? null, el: null },
      ['min', 'bubble'],
    ),
  ]),
) as Record<WindowName, WindowState>;

const save = () =>
  saveJSON(
    storageKey(),
    Object.fromEntries(NAMES.map(n => [n, { min: windows[n].min, pos: windows[n].pos, bpos: windows[n].bubble }])),
  );

const redraw = () => {
  if (state.fight && !state.playing) draw();
};

/** Goes up when the page changes size. */
const [resized, setResized] = createSignal(0);

const onScreen = ([x, y]: Point, width: number, height: number): Point => [
  Math.max(0, Math.min(innerWidth - Math.min(width, innerWidth), x)),
  Math.max(0, Math.min(innerHeight - height, y)),
];

const bubbleSize = () => (PHONE() ? 44 : 40);

function place(w: WindowState) {
  if (!w.pos || !w.el) return;
  const r = w.el.getBoundingClientRect();
  if (!r.width) return;
  const [x, y] = onScreen(w.pos, r.width, r.height);
  Object.assign(w.el.style, {
    position: 'fixed',
    left: x + 'px',
    top: y + 'px',
    right: 'auto',
    bottom: 'auto',
    transform: 'none',
  });
}

// a window has no size before it shows, and its content changes it
const sizes = new ResizeObserver(entries => {
  for (const e of entries) for (const n of NAMES) if (windows[n].el === e.target) place(windows[n]);
});

/** Keeps clicks that end a drag from doing anything. */
function swallowClick() {
  const swallow = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  addEventListener('click', swallow, true);
  setTimeout(() => removeEventListener('click', swallow, true), 60);
}

/** Reports how far the mouse moved from where it went down. The map underneath gets none of it. */
function draggable(el: HTMLElement, { skip, start, move }: { skip?: string; start?(): void; move(to: Point): void }) {
  el.addEventListener('pointerdown', down => {
    if (down.button !== 0 || (skip && (down.target as Element).closest(skip))) return;
    down.stopPropagation();
    let from: DOMRect | null = null;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - down.clientX;
      const dy = e.clientY - down.clientY;
      if (!from) {
        if (Math.hypot(dx, dy) < 5) return;
        from = el.getBoundingClientRect();
        document.body.classList.add('wdrag');
        start?.();
      }
      move([from.left + dx, from.top + dy]);
      e.preventDefault();
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove, true);
      removeEventListener('pointerup', onUp, true);
      removeEventListener('pointercancel', onUp, true);
      document.body.classList.remove('wdrag');
      if (!from) return;
      swallowClick();
      save();
      redraw();
    };
    addEventListener('pointermove', onMove, true);
    addEventListener('pointerup', onUp, true);
    addEventListener('pointercancel', onUp, true);
  });
  for (const type of ['mousedown', 'dblclick', 'wheel']) el.addEventListener(type, e => e.stopPropagation());
}

/** Keeps the map from panning and zooming under an element. */
export function shieldMap(el: HTMLElement) {
  for (const type of ['pointerdown', 'mousedown', 'dblclick', 'wheel']) {
    el.addEventListener(type, e => e.stopPropagation());
  }
}

let topmost = 30;

interface WindowProps {
  name: WindowName;
  id: string;
  class?: string;
  /** No part of it moves the map, not even the buttons. */
  shield?: boolean;
  hidden?: boolean;
}

export function Window(props: ParentProps<WindowProps>) {
  let el!: HTMLDivElement;
  onSettled(() => {
    const w = windows[props.name];
    w.el = el;
    sizes.observe(el);
    draggable(el, {
      skip: 'button,a,input,select,textarea,canvas',
      start() {
        el.style.zIndex = String(++topmost);
      },
      move(to) {
        const r = el.getBoundingClientRect();
        w.pos = onScreen(to, r.width, r.height);
        place(w);
      },
    });
    if (props.shield) shieldMap(el);
    return () => {
      sizes.unobserve(el);
      w.el = null;
    };
  });
  return (
    <div ref={el} id={props.id} hidden={props.hidden} class={[props.class, { wmin: windows[props.name].min }]}>
      {props.children}
    </div>
  );
}

export function ShrinkButton(props: { name: WindowName; class?: string; title?: string }) {
  return (
    <button
      class={props.class ?? 'wx'}
      title={props.title ?? 'Shrink to a bubble'}
      onClick={() => shrinkWindow(props.name)}
    >
      ×
    </button>
  );
}

const bubbleShows = (name: WindowName) => windows[name].min && (name !== 'skillbar' || !!state.selected?.p);

/** Where a bubble goes that was never moved. */
function bubbleSpot(name: WindowName): Point {
  if (SLIM || innerWidth <= 1100) {
    const others = NAMES.filter(n => n !== name && windows[n].bubble && bubbleShows(n)).length;
    return [innerWidth - 52, (parts.header.offsetHeight || 48) + 70 + others * 50];
  }
  const r = windows[name].el?.getBoundingClientRect();
  return onScreen(r?.width ? [r.left + 4, r.top + 4] : [16, innerHeight * 0.3 + NAMES.indexOf(name) * 48], 40, 40);
}

export function shrinkWindow(name: WindowName) {
  const w = windows[name];
  w.bubble ??= bubbleSpot(name);
  w.min = true;
  save();
  redraw();
}

export function restoreWindow(name: WindowName) {
  windows[name].min = false;
  if (name === 'panel') state.panel = true;
  save();
  redraw();
}

export function resetWindows() {
  for (const n of NAMES) {
    const w = windows[n];
    for (const k of ['position', 'left', 'top', 'right', 'bottom', 'transform', 'zIndex'] as const) {
      if (w.el) w.el.style[k] = '';
    }
    Object.assign(w, { min: false, pos: null, bubble: null });
  }
  state.panel = true;
  // the next visit starts like the first one
  localStorage.removeItem(storageKey());
  alertBox('Windows are back in their default places.');
  draw();
}

/** On the first visit, small screens start with a clear map and most windows as bubbles. */
function firstVisit() {
  const small: WindowName[] = PHONE()
    ? ['panel', 'hud', 'kfeed', 'mini', 'legend', 'kpis']
    : SLIM
      ? ['panel', 'hud', 'kpis']
      : innerWidth <= 1100
        ? ['hud', 'mini', 'kpis']
        : [];
  if (!small.length || readSetting(storageKey(), '')) return;
  for (const n of small) shrinkWindow(n);
  if (PHONE()) state.panel = false;
}

/** The bubbles of all shrunk windows. */
export function Bubbles() {
  onSettled(() => {
    firstVisit();
    const onResize = () => {
      for (const n of NAMES) place(windows[n]);
      setResized(n => n + 1);
    };
    addEventListener('resize', onResize);
    return () => removeEventListener('resize', onResize);
  });
  return (
    <For each={NAMES}>
      {name => (
        <Show when={bubbleShows(name)}>
          <Bubble name={name} />
        </Show>
      )}
    </For>
  );
}

function Bubble(props: { name: WindowName }) {
  const at = () => {
    resized();
    return onScreen(windows[props.name].bubble ?? [16, 16], bubbleSize(), bubbleSize());
  };
  return (
    <button
      ref={el =>
        draggable(el, {
          move(to) {
            windows[props.name].bubble = onScreen(to, bubbleSize(), bubbleSize());
          },
        })
      }
      class="wbub"
      title={`${WINDOWS[props.name][0]} · click to open, drag to move`}
      style={{ left: `${at()[0]}px`, top: `${at()[1]}px` }}
      onClick={() => restoreWindow(props.name)}
    >
      {WINDOWS[props.name][1]}
    </button>
  );
}
