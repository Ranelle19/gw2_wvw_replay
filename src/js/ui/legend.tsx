// What the colours and shapes on the map mean.
import { For, Show } from 'solid-js';
import { teamCol, teamName } from '../fight/sides.ts';
import { wvwName } from '../map/objectives.ts';
import { hcol } from '../render/ground2d.ts';
import { opt, state } from '../state.ts';
import { ShrinkButton, Window } from './windows.tsx';

export function Legend() {
  const size = (team: number) => state.players.filter(a => a.t === team).length;
  return (
    <Show when={state.fight}>
      <Window name="legend" id="legend" class="legend">
        <details>
          <summary>Legend</summary>
          <For each={Object.keys(state.teams).map(Number)}>
            {team => (
              <div>
                <i
                  style={{
                    'border-color': teamCol(team),
                    'border-radius': state.teams[team] === 'us' ? '50%' : '3px',
                  }}
                />
                {[teamName(team), wvwName(team)].filter(Boolean).join(' · ')} ({size(team)})
              </div>
            )}
          </For>
          <div class="lg">
            ● circle = your side · ■ square = enemy
            <br />
            icon = class · thick ring = your squad
            <br />
            bar under player = health (white = barrier)
            <br />
            pulsing amber ring = downed
            <br />
            white dot + tail = projectile · line = hit
          </div>
        </details>
        <ShrinkButton name="legend" />
      </Window>
    </Show>
  );
}

/** Shown while players are coloured by height. */
export function HeightLegend() {
  const colors = () => {
    const [low, high] = state.fight ? [state.minHeight, state.maxHeight] : [0, 1];
    return [low, (low + high) / 2, high].map(hcol).join(',');
  };
  return (
    <Show when={state.fight && opt.height}>
      <div class="legend" id="hl">
        <span id="hlt">
          Height: {Math.round(state.minHeight)} → {Math.round(state.maxHeight)}
        </span>
        <span id="hbar" style={{ background: `linear-gradient(90deg,${colors()})` }} />
      </div>
    </Show>
  );
}
