// Commander pressure readout and the marks people give it.
import { type ParentProps, Match, Show, Switch, createMemo } from 'solid-js';
import { feedTime } from '../clock.ts';
import { PRESS, type Pressure, pressureAt } from '../fight/pressure.ts';
import {
  type Call,
  exportLabels,
  fightLabels,
  labelCount,
  labelRows,
  nextUnmarked,
  setLabel,
} from '../fight/pressure-labels.ts';
import { jump } from '../playback/player.ts';
import { draw } from '../render/draw.ts';
import { focusCol } from '../render/overlays2d.ts';
import { dn } from '../render/tokens.ts';
import { opt, state } from '../state.ts';
import { alertBox } from '../toast.ts';
import type { Agent } from '../types.ts';
import { fmt } from '../util/format.ts';
import { saveSetting } from '../util/settings.ts';
import { WipBadge } from './components/wip-badge.tsx';

export function setPress(on: boolean) {
  opt.press = on;
  saveSetting('gw2r_press', on ? '1' : '0');
  draw();
}

export function PressureCard() {
  return (
    <div id="cpress">
      <div class="card">
        <Show when={opt.press} fallback={<TurnedOff />}>
          <Readout />
        </Show>
      </div>
    </div>
  );
}

function TurnedOff() {
  return (
    <>
      <b>Commander pressure</b> <WipBadge />
      <div class="note" style={{ margin: '4px 0 6px' }}>
        A test feature that checks whether the enemy goes for your tag, compared with squadmates standing just as close.
        It also adds a pill under the tag and marks on the timeline. You can switch it off again in Layers.
      </div>
      <button class="sm" onClick={() => setPress(true)}>
        Turn it on
      </button>
    </>
  );
}

function Readout() {
  const time = createMemo(() => Math.round(feedTime() / 500) * 500);
  const pressure = createMemo(() => pressureAt(time()));
  const tagged = () => {
    const p = pressure();
    return p.none ? null : p;
  };
  const comparable = () => {
    const p = tagged();
    return p?.engaged ? p : null;
  };
  return (
    <>
      <Show
        when={tagged()}
        fallback={<NoTag main={pressure().none ? (pressure() as { main: Agent | null }).main : null} />}
      >
        {p => (
          <>
            <div class="row" style={{ 'justify-content': 'space-between' }}>
              <b>
                Commander pressure · {fmt(p().t0)}–{fmt(p().t1)}
              </b>{' '}
              <WipBadge />
              <span class="note">
                {dn(p().c)}
                <Show when={p().manual}>
                  {' '}
                  <b title="Set by hand with “Set as commander”">(manual tag)</b>
                </Show>
              </span>
            </div>
            <Show
              when={p().engaged}
              fallback={
                <div class="note">
                  Tag not in a fight in these 5 s (no enemy within {PRESS.gate} range).
                  {p().tagDownN ? ` ${p().tagDownN} strikes while downed.` : ''}
                </div>
              }
            >
              <Numbers pressure={p()} />
            </Show>
          </>
        )}
      </Show>
      <Marks time={time()} pressure={comparable()} />
    </>
  );
}

function NoTag(props: { main: Agent | null }) {
  return (
    <>
      <b>Commander pressure</b> <WipBadge />
      <div class="note">
        No commander tag was logged at this moment
        <Switch>
          <Match when={props.main?.sq}> (the log's main commander, {dn(props.main)}, had no tag up here)</Match>
          <Match when={props.main}>
            . The only tag in this log belongs to {dn(props.main)}, an allied commander outside your squad
          </Match>
        </Switch>
        . To check someone anyway, right-click them and pick "Set as commander"; the card then marks it as a manual tag.
      </div>
    </>
  );
}

const number = (n: number) => n.toFixed(n < 10 ? 1 : 0);

function Numbers(props: { pressure: Pressure }) {
  const peers = (n: number) => (props.pressure.peers ? number(n) : '–');
  const big = { 'font-family': "Bahnschrift,'Arial Narrow',sans-serif", 'font-weight': '800', 'line-height': 'normal' };
  return (
    <>
      <Show
        when={props.pressure.ratio}
        fallback={
          <>
            <div style={{ ...big, 'font-size': '17px', color: 'var(--mute)' }}>No comparable front-liners</div>
            <div class="note">
              Only {props.pressure.peers} squadmate{props.pressure.peers === 1 ? ' was' : 's were'} as close to these
              enemies, so there is no fair comparison: raw counts below.
            </div>
          </>
        }
      >
        {ratio => (
          <>
            <div style={{ ...big, 'font-size': '26px', color: focusCol(ratio()) }}>{ratio().toFixed(1)}×</div>
            <div class="note" style={{ 'margin-top': '-2px' }}>
              strikes on the tag vs {props.pressure.peers} squadmates at the same distance from these enemies
            </div>
          </>
        )}
      </Show>
      <table class="t" style={{ 'margin-top': '6px' }}>
        <thead>
          <tr>
            <th />
            <th class="n">tag</th>
            <th class="n" title="Median of the comparable squadmates">
              peers
            </th>
          </tr>
        </thead>
        <tbody>
          <Row tag={props.pressure.tag} peers={peers(props.pressure.base * props.pressure.tsec)}>
            Strikes
          </Row>
          <Row tag={props.pressure.tagDef}>· blocked / evaded</Row>
          <Row tag={props.pressure.tagAtk} peers={peers(props.pressure.baseAtk)}>
            Enemies attacking
          </Row>
          <Row tag={props.pressure.tagA} peers={peers(props.pressure.baseA)}>
            Skills aimed (cast)
          </Row>
          <Row tag={props.pressure.tagM} peers={peers(props.pressure.baseM)}>
            Missiles aimed
          </Row>
          <Row tag={props.pressure.tagSingle}>
            <span title="No other squad member got a contact from the same enemy and skill within 0.3 s either side">
              Single observed recipient
            </span>
          </Row>
          <Show when={props.pressure.tagDownN}>
            <Row tag={props.pressure.tagDownN}>Strikes while downed</Row>
          </Show>
          <Row tag={props.pressure.dmgShare === null ? '–' : props.pressure.dmgShare.toFixed(1) + '×'}>
            Damage share (old)
          </Row>
        </tbody>
      </table>
      <div class="note" style={{ 'margin-top': '4px' }}>
        Strikes = hits from an enemy player or their summon while the tag was up, including blocked, evaded, absorbed
        and blinded ones; condition ticks, crowd-control rows and down/kill results are not counted, and hits while
        downed are listed separately. Peers are squadmates within {PRESS.band} range of the tag's distance to the
        nearest {PRESS.front} enemies, counted only for the time they were there. The log records which skills and
        missiles were aimed at someone, but not who an enemy had selected the whole time. <b>This is a test feature:</b>{' '}
        the numbers are not final yet. Mark moments below and press Send labels to help tune it.
      </div>
    </>
  );
}

function Row(props: ParentProps<{ tag: number | string; peers?: string }>) {
  return (
    <tr>
      <td>{props.children}</td>
      <td class="n">
        <b>{props.tag}</b>
      </td>
      <td class="n">{props.peers}</td>
    </tr>
  );
}

function showNext() {
  const t = nextUnmarked();
  if (t === null) {
    alertBox(
      Object.keys(fightLabels()).length
        ? 'Every fighting moment of this fight is marked. Load another log, or export your labels.'
        : 'Nothing to mark in this fight: your squad\'s tag was never in a fight with enough squadmates nearby to compare. You can pick a player with "Set as commander" and try again.',
    );
    return;
  }
  state.playing = false;
  jump(t);
}

function saveAll() {
  const n = exportLabels();
  alertBox(
    `Saved commander-pressure-labels.json with ${n} marked moment${n === 1 ? '' : 's'}. Send it to Ranelle so the alert level can be tuned.`,
  );
}

function Marks(props: { time: number; pressure: Pressure | null }) {
  const unsent = createMemo(() => labelRows().filter(r => r.st === 'pending').length);
  return (
    <div style={{ 'margin-top': '8px', 'padding-top': '8px', 'border-top': '1px solid #ffffff1a' }}>
      <div class="note" style={{ margin: '0 0 5px' }}>
        <b>Your call:</b> did the enemy go for the tag in these 5 s? Watch the clip, then mark it.{' '}
        <span style={{ opacity: '.75' }}>
          ({Object.keys(fightLabels()).length} marked in this fight · {labelCount()} in total)
        </span>
      </div>
      <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap' }}>
        <Show when={props.pressure}>
          {p => (
            <>
              <CallButton call="y" color="#ff7b72" time={props.time} pressure={p()}>
                🎯 Focused
              </CallButton>
              <CallButton call="n" color="#7bd88f" time={props.time} pressure={p()}>
                Not focused
              </CallButton>
              <CallButton call="u" color="#c9ccd1" time={props.time} pressure={p()}>
                Not sure
              </CallButton>
            </>
          )}
        </Show>
        <button
          class="sm"
          title="Jump to a fight moment you haven't marked yet (mixes high, middle and low numbers)"
          onClick={showNext}
        >
          Next moment ▸
        </button>
        <Show when={labelCount() || unsent()}>
          <button
            class="sm"
            style={{ background: '#f2c14e', color: '#1b1400', 'border-color': '#f2c14e', 'font-weight': '700' }}
            title="Send your marks to Ranelle so the alert level can be tuned"
            onClick={() => (state.dialog = 'labels')}
          >
            Send labels{unsent() ? ` (${unsent()} new)` : ''}
          </button>
        </Show>
        <button class="sm" disabled={!labelCount()} title="Download all your marks as a file" onClick={saveAll}>
          Export
        </button>
      </div>
    </div>
  );
}

function CallButton(props: ParentProps<{ call: Call; color: string; time: number; pressure: Pressure }>) {
  const chosen = () => fightLabels()[props.time]?.l === props.call;
  return (
    <button
      class="sm"
      aria-pressed={chosen() ? 'true' : 'false'}
      style={chosen() ? { background: props.color, color: '#111', 'border-color': props.color } : {}}
      onClick={() => setLabel(props.time, chosen() ? null : props.call, props.pressure)}
    >
      {props.children}
    </button>
  );
}
