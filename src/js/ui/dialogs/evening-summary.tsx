// Totals over all fights of the evening.
import { type ParentProps, For, Show, createSignal, onSettled } from 'solid-js';
import { COLORS } from '../../constants.ts';
import { type EveningSummary, type TotalKey, eveningSummary, summaryText } from '../../logs/evening-summary.ts';
import { state } from '../../state.ts';
import { alertBox, errorText } from '../../toast.ts';
import { fmt, fmtN } from '../../util/format.ts';
import { Dialog } from '../components/dialog.tsx';

const COLUMNS: [key: TotalKey | 'n', label: string][] = [
  ['n', 'Player'],
  ['f', 'Fights'],
  ['dmg', 'Damage'],
  ['kl', 'Kills'],
  ['dn', 'Downs'],
  ['downed', 'Downed'],
  ['deaths', 'Deaths'],
  ['st', 'Strips'],
  ['cl', 'Cleanses'],
];

const [summary, setSummary] = createSignal<EveningSummary | null>(null);
const [progress, setProgress] = createSignal('');
const [sort, setSort] = createSignal<TotalKey | 'n'>('dmg');

export function openSummary() {
  if (!state.evening.length) {
    alertBox('Open some logs first: the summary adds up every fight in the list.');
    return;
  }
  state.fightListOpen = false;
  state.dialog = 'summary';
}

async function copy() {
  const s = summary();
  if (!s) return;
  const text = summaryText(s);
  try {
    await navigator.clipboard.writeText(text);
    alertBox('Summary copied: paste it in Discord.');
  } catch {
    prompt('Copy this summary:', text);
  }
}

export function SummaryDialog() {
  return (
    <Dialog
      name="summary"
      id="esum"
      label="Evening summary"
      title="Evening summary"
      buttons={
        <button class="sm" title="Copy a short summary to paste in Discord" onClick={copy}>
          Copy for Discord
        </button>
      }
    >
      <Summary />
    </Dialog>
  );
}

function Summary() {
  onSettled(() => {
    setSummary(null);
    setProgress('Reading the fights…');
    eveningSummary(setProgress).then(setSummary, e => setProgress('Could not build the summary: ' + errorText(e)));
  });
  return (
    <div id="esumBody">
      <Show when={summary()} fallback={<p class="note">{progress()}</p>}>
        {s => (
          <>
            <div class="kpis" style={{ margin: '4px 0 10px' }}>
              <Tile label="fights">{s().n}</Tile>
              <Tile label="fight time">{fmt(s().dur)}</Tile>
              <Tile label="kills by your side" color={COLORS.us}>
                {s().us.k}
              </Tile>
              <Tile label="your side died" color={COLORS.ea}>
                {s().us.lk}
              </Tile>
              <Tile label="downs by your side">{s().us.d}</Tile>
              <Tile label="your side downed">{s().us.ld}</Tile>
              <Tile label="kill / death">{s().us.lk ? (s().us.k / s().us.lk).toFixed(2) : s().us.k}</Tile>
            </div>
            <p class="note" style={{ margin: '0 0 8px' }}>
              {s().maps.join(' · ')}
              {s().unknown ? ` · ${s().unknown} downs/kills between other sides are not counted (not in the logs)` : ''}
            </p>
            <Players summary={s()} />
            <p class="note" style={{ margin: '8px 0 0' }}>
              Kills and downs per player go to whoever did the most damage just before; damage, strips and cleanses are
              what the logs recorded for your squad.
            </p>
          </>
        )}
      </Show>
    </div>
  );
}

function Tile(props: ParentProps<{ label: string; color?: string }>) {
  return (
    <div class="kpi">
      <b style={{ color: props.color }}>{props.children}</b>
      <span>{props.label}</span>
    </div>
  );
}

function Players(props: { summary: EveningSummary }) {
  const sorted = () => {
    const key = sort();
    return [...props.summary.players].sort((a, b) =>
      key === 'n' ? a.n.localeCompare(b.n) : b[key] - a[key] || b.dmg - a.dmg,
    );
  };
  return (
    <div style={{ 'max-height': '52vh', overflow: 'auto' }}>
      <table class="tight evt esumt">
        <thead>
          <tr>
            <For each={COLUMNS}>
              {([key, label]) => (
                <th class={{ n: key !== 'n', on: sort() === key }} onClick={() => setSort(key)}>
                  {label}
                  {sort() === key ? ' ▾' : ''}
                </th>
              )}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={sorted()}>
            {p => (
              <tr>
                <td>
                  <b>{p.n}</b> <span class="note">{p.spec}</span>
                </td>
                <td class="n">{p.f}</td>
                <td class="n">{fmtN(p.dmg)}</td>
                <td class="n">{p.kl}</td>
                <td class="n">{p.dn}</td>
                <td class="n">{p.downed}</td>
                <td class="n">{p.deaths}</td>
                <td class="n">{p.st}</td>
                <td class="n">{p.cl}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}
