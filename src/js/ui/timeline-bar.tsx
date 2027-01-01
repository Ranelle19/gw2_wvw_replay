// Playback controls and the timeline under the map.
import { For, Show, createEffect, createSignal } from 'solid-js';
import { frameTime } from '../clock.ts';
import { isUs } from '../fight/sides.ts';
import { objName, wvwColour, wvwName } from '../map/objectives.ts';
import { jump, togglePlay } from '../playback/player.ts';
import { draw } from '../render/draw.ts';
import { parts } from '../render/layout.ts';
import { attachTimeline } from '../render/timeline.ts';
import { state } from '../state.ts';
import type { Graph } from '../types.ts';
import { fmt, fmtN } from '../util/format.ts';
import { type Choices, Select } from './components/controls.tsx';

const SPEEDS: Choices<number> = [0.25, 0.5, 1, 2, 4, 8].map(v => [v, `${v}×`]);
const GRAPHS: Choices<Graph> = [
  ['alive', 'Graph: players alive'],
  ['dps', 'Graph: damage per second'],
  ['coh', 'Graph: blob spread'],
  ['tag', 'Graph: distance to tag'],
  ['focus', 'Graph: commander focus'],
  ['press', 'Graph: commander pressure (WIP)'],
];
/** Events this close to the mouse are in the tooltip. */
const NEAR_MS = 1500;

interface Hover {
  time: number;
  x: number;
  y: number;
}

const [hover, setHover] = createSignal<Hover | null>(null);

function attachInput(canvas: HTMLCanvasElement) {
  attachTimeline(canvas);
  let down = false;
  const timeAt = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * state.fight!.dur;
  };
  canvas.addEventListener('pointerdown', e => {
    if (!state.fight) return;
    down = true;
    canvas.setPointerCapture(e.pointerId);
    jump(timeAt(e));
  });
  canvas.addEventListener('pointermove', e => {
    if (!state.fight) return;
    if (down) jump(timeAt(e));
    setHover({ time: timeAt(e), x: e.clientX, y: canvas.getBoundingClientRect().top });
  });
  canvas.addEventListener('pointerup', () => (down = false));
  canvas.addEventListener('pointercancel', () => (down = false));
  canvas.addEventListener('pointerleave', () => setHover(null));
}

export function TimelineBar() {
  return (
    <>
      <div class="ctl" ref={el => (parts.controls = el)}>
        <div class="tlrow">
          <div class="row">
            <button id="play" aria-label="Play or pause" onClick={togglePlay}>
              {state.playing ? '❚❚ Pause' : '▶ Play'}
            </button>
            <span id="clock">{fmt(frameTime())}</span>
            <Select
              id="speed"
              label="Playback speed"
              value={state.speed}
              choices={SPEEDS}
              onChange={v => (state.speed = v)}
            />
            <span class="note" id="tlhint">
              click or drag the timeline to jump · hover for details
            </span>
          </div>
          <Select
            id="tlg"
            label="Timeline graph"
            value={state.graph}
            choices={GRAPHS}
            onChange={v => {
              state.graph = v;
              draw();
            }}
          />
        </div>
        <canvas id="tl" ref={attachInput} aria-label="Timeline: click or drag to jump" />
      </div>
      <Show when={hover()}>{h => <HoverTip hover={h()} />}</Show>
    </>
  );
}

const near = (t: number, time: number) => Math.abs(t - time) < NEAR_MS;

/** Who went down or died around a time, on your side or the other. */
function losses(us: boolean, time: number) {
  const count = (kind: 'down' | 'dead') =>
    state.players
      .filter(a => isUs(a) === us)
      .reduce((n, a) => n + a.ev.filter(e => e[1] === kind && near(e[0], time)).length, 0);
  const down = count('down');
  const dead = count('dead');
  return down || dead ? ` · ${us ? 'yours' : 'enemies'}: ${down} down, ${dead} dead` : '';
}

function HoverTip(props: { hover: Hover }) {
  let box!: HTMLDivElement;
  createEffect(
    () => props.hover,
    h => {
      box.style.left = Math.min(innerWidth - box.offsetWidth - 8, h.x + 12) + 'px';
      box.style.top = h.y - 34 + 'px';
    },
  );
  const spike = () =>
    (state.analysis?.spikes.findIndex(s => props.hover.time >= s.t0 - 4000 && props.hover.time <= s.t1 + 500) ?? -1) +
    1;
  const dps = () => {
    const { analysis } = state;
    return analysis?.dps[Math.max(0, Math.min(analysis.secs - 1, Math.floor(props.hover.time / 1000)))] ?? 0;
  };
  const note = () => state.notes.find(n => near(n.t, props.hover.time));
  return (
    <div id="tltip" ref={box}>
      <b>{fmt(props.hover.time)}</b>
      <Show when={spike()}>
        {' '}
        · <span style={{ color: 'var(--eb)' }}>Spike {spike()}</span>
      </Show>
      {losses(false, props.hover.time)}
      {losses(true, props.hover.time)}
      <For each={state.fight?.caps.filter(c => near(c.t, props.hover.time))}>
        {c => (
          <>
            {' '}
            ·{' '}
            <b style={{ color: wvwColour(c.to) ?? undefined }}>
              {objName(c.id)} captured by {wvwName(c.to)}
            </b>
          </>
        )}
      </For>{' '}
      · squad dps {fmtN(Math.round(dps()))}
      <Show when={note()}>{n => <> · 📌 {n().text}</>}</Show>
    </div>
  );
}
