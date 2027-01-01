// The players in the spotlight and how visible everyone else is.
import { For, Show } from 'solid-js';
import { teamCol } from '../fight/sides.ts';
import { draw } from '../render/draw.ts';
import { spotClear, spotToggle } from '../render/spotlight.ts';
import { dn } from '../render/tokens.ts';
import { state } from '../state.ts';
import { saveSetting } from '../util/settings.ts';

const MAX = 8;

export function SpotlightBar() {
  return (
    <Show when={state.fight && state.spotlight.size}>
      <div id="spotbar">
        <b>Spotlight</b>
        <For each={[...state.spotlight].slice(0, MAX)}>
          {player => (
            <button
              class="sm sp"
              style={{ '--c': teamCol(player.t) }}
              title="Remove from spotlight"
              onClick={() => spotToggle([player], false)}
            >
              {dn(player)} ×
            </button>
          )}
        </For>
        <Show when={state.spotlight.size > MAX}>
          <span class="note" style={{ margin: '0' }}>
            +{state.spotlight.size - MAX} more
          </span>
        </Show>
        <label title="How visible everyone else is">
          Others{' '}
          <input
            type="range"
            min="0"
            max="0.6"
            step="0.02"
            value={state.spotlightFade}
            onInput={e => {
              state.spotlightFade = +e.currentTarget.value;
              saveSetting('gw2spotA', e.currentTarget.value);
              draw();
            }}
          />{' '}
          <span>{Math.round(state.spotlightFade * 100)}%</span>
        </label>
        <button class="sm" id="spotclr" onClick={spotClear}>
          Clear
        </button>
      </div>
    </Show>
  );
}
