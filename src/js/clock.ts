// Playback time for the panels. The map reads state.time on every frame; panels follow these slower clocks.
import { createSignal } from 'solid-js';
import { state } from './state.ts';

const ticks: (() => void)[] = [];

/** While playing, moves on once per `step` ms of the fight. While paused, always shows the exact time. */
function createClock(step: number) {
  const [time, setTime] = createSignal(0);
  let shown = 0;
  ticks.push(() => {
    if (state.playing && Math.floor(state.time / step) === Math.floor(shown / step)) return;
    shown = state.time;
    setTime(shown);
  });
  return time;
}

/** For the clock itself, health bars and skill cooldowns. */
export const frameTime = createClock(100);
export const feedTime = createClock(200);
export const rosterTime = createClock(500);

/** draw() calls this for each frame. */
export function tickClocks() {
  for (const tick of ticks) tick();
}
