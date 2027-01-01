// Compare tab, also for merging logs of the same fight.
import { For, Show, createMemo } from 'solid-js';
import { mergeFile } from '../fight/merge.ts';
import { fightStats } from '../fight/stats.ts';
import { compareWith } from '../logs/compare.ts';
import { LOG_TYPES } from '../logs/open.ts';
import { state } from '../state.ts';
import type { Analysis, Fight, FightStats } from '../types.ts';
import { fmt, fmtD, fmtN, pct } from '../util/format.ts';
import { FileButton } from './components/controls.tsx';

type Key = Exclude<keyof FightStats, 'file' | 'map'>;
type Row = [label: string, key: Key, better: 'high' | 'low' | null, format?: (value: number) => string];

const ROWS: Row[] = [
  ['Duration', 'dur', null, fmt],
  ['Squad size', 'squad', null],
  ['Enemies seen', 'enemies', null],
  ['Enemy kills', 'kills', 'high'],
  ['Squad deaths', 'deaths', 'low'],
  ['Kill/death ratio', 'kdr', 'high', v => v.toFixed(2)],
  ['Enemy downs', 'edowns', 'high'],
  ['Squad downs', 'sdowns', 'low'],
  ['Damage dealt', 'dealt', 'high', fmtN],
  ['Damage taken', 'taken', 'low', fmtN],
  ['Squad DPS', 'dps', 'high', v => fmtN(Math.round(v))],
  ['Strips', 'strips', 'high'],
  ['Cleanses', 'cleanses', 'high'],
  ['Stability uptime', 'stab', 'high', pct],
  ['Aegis uptime', 'aegis', 'high', pct],
  ['Resistance uptime', 'resist', 'high', pct],
  ['Downs without stab', 'nostab', 'low'],
  ['Blob spread', 'coh', 'low', fmtD],
  ['Distance to tag', 'tag', 'low', fmtD],
  ['Spikes', 'spikes', 'high'],
];

const show = ([, key, , format = String]: Row, stats: FightStats) => {
  const v = stats[key];
  // no squad, no uptimes
  return v === null ? (format === pct ? pct(0) : '–') : format(v);
};

function verdict([, key, better]: Row, mine: FightStats, other: FightStats) {
  const a = mine[key];
  const b = other[key];
  if (!better || a === null || b === null || a === b) return undefined;
  return a > b === (better === 'high') ? 'var(--us)' : 'var(--ea)';
}

export function CompareTab(props: { fight: Fight; analysis: Analysis }) {
  const mine = createMemo(() => {
    void props.analysis;
    return fightStats();
  });
  return (
    <>
      <p class="lab">Compare fights</p>
      <p class="note" style={{ 'margin-top': '0' }}>
        Load a second log to compare it with this one. Green means this fight did better.
      </p>
      <div class="row" style={{ margin: '8px 0' }}>
        <FileButton id="cmpfile" class="fbtn" accept={LOG_TYPES} onPick={([f]) => compareWith(f)}>
          Choose log to compare
        </FileButton>
        <Show when={state.compare}>
          <button class="sm" id="cmpclear" onClick={() => (state.compare = null)}>
            Clear
          </button>
        </Show>
      </div>
      <table class="tight">
        <thead>
          <tr>
            <th />
            <th class="n">This fight</th>
            <th class="n" title={state.compare?.file}>
              {state.compare ? 'Other fight' : '–'}
            </th>
          </tr>
        </thead>
        <tbody>
          <For each={ROWS}>
            {row => (
              <tr>
                <td>{row[0]}</td>
                <td class="n" style={{ color: state.compare ? verdict(row, mine(), state.compare) : undefined }}>
                  {show(row, mine())}
                </td>
                <td class="n">{state.compare ? show(row, state.compare) : ''}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <Show when={state.compare}>{other => <p class="note">Other fight: {other().file}</p>}</Show>
      <p class="lab" style={{ 'margin-top': '16px' }}>
        Merge logs from the same fight
      </p>
      <p class="note" style={{ 'margin-top': '0' }}>
        If other squad members recorded this fight too, add their logs. Players their game saw but yours didn't are
        filled in, so you get a fuller picture of the enemy.
      </p>
      <FileButton id="mergefile" class="fbtn" accept={LOG_TYPES} multiple onPick={mergeFiles}>
        Add a log to merge
      </FileButton>
      <p class="note" id="mergenote">
        {props.analysis && props.fight.merged}
      </p>
    </>
  );
}

async function mergeFiles(files: File[]) {
  for (const f of files) await mergeFile(f);
}
