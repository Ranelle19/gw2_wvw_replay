// The fights of the evening.
import { For, Match, Show, Switch } from 'solid-js';
import { addToEvening, clearEvening, eveningIndex, openEve } from '../logs/evening.ts';
import { LOG_TYPES } from '../logs/open.ts';
import { shareReplay } from '../logs/share.ts';
import { mapLabel } from '../map/map-info.ts';
import { state } from '../state.ts';
import type { EveningEntry, EveningStats } from '../types.ts';
import { fmt } from '../util/format.ts';
import { FileButton } from './components/controls.tsx';
import { openSummary } from './dialogs/evening-summary.tsx';

/** Base64 makes the logs a third larger, and the page itself takes about 3 MB. */
const savedMB = () => Math.round((state.evening.reduce((n, e) => n + e.ab.byteLength, 0) * 1.37) / 1e6 + 3);

export function FightList() {
  return (
    <Show when={state.fightListOpen}>
      <div id="evep">
        <div class="row dialog-head">
          <b class="dialog-title">
            Fights this evening <small class="note">({state.evening.length})</small>
          </b>
          <button class="sm" onClick={() => (state.fightListOpen = false)}>
            Close
          </button>
        </div>
        <div class="evening-list">
          <table class="tight evt">
            <thead>
              <tr>
                <th>#</th>
                <th>Start</th>
                <th>Map</th>
                <th class="n">Length</th>
                <th class="n">Squad v enemies</th>
                <th class="n">Kills / deaths</th>
              </tr>
            </thead>
            <tbody id="evlist">
              <For each={state.evening}>
                {(entry, i) => <FightRow entry={entry} index={i()} current={i() === eveningIndex()} />}
              </For>
            </tbody>
          </table>
        </div>
        <div class="row evening-actions">
          <FileButton id="evadd" class="fbtn" accept={LOG_TYPES} multiple onPick={files => addToEvening(files)}>
            Add logs…
          </FileButton>
          <button id="evsum" title="Totals for every fight in the list" onClick={openSummary}>
            Evening summary
          </button>
          <button
            id="evsave"
            title="One HTML file with every fight of this evening and the maps they need"
            onClick={() => shareReplay(true)}
          >
            Save evening as one file (~{savedMB()} MB)
          </button>
          <button id="evclear" onClick={clearEvening}>
            Clear list
          </button>
        </div>
        <p class="note dialog-foot">
          Click a fight to open it. Page Up / Page Down switch fights. Drop several logs on the page to add them.
        </p>
      </div>
    </Show>
  );
}

function FightRow(props: { entry: EveningEntry; index: number; current: boolean }) {
  const stats = (): EveningStats | null => (props.entry.st && 'map' in props.entry.st ? props.entry.st : null);
  return (
    <tr class={{ cur: props.current }} onClick={() => openEve(props.index)}>
      <td>{props.index + 1}</td>
      <td>{props.entry.when.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</td>
      <Switch>
        <Match when={stats()}>
          {s => (
            <>
              <td>{mapLabel(s().map)}</td>
              <td class="n">{fmt(s().dur)}</td>
              <td class="n">
                {s().squad} v {s().enemies}
              </td>
              <td class="n">
                <b style={{ color: 'var(--us)' }}>{s().kills}</b> / <b style={{ color: 'var(--ea)' }}>{s().deaths}</b>
              </td>
            </>
          )}
        </Match>
        <Match when={!stats()}>
          <td colspan="4" class="note">
            {props.entry.name} · {props.entry.st ? 'unreadable' : 'reading…'}
          </td>
        </Match>
      </Switch>
    </tr>
  );
}
