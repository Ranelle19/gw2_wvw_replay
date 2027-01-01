import { For, Show, createMemo } from 'solid-js';
import { COLORS } from '../../constants.ts';
import { objName, ownerAt, wvwColour, wvwName } from '../../map/objectives.ts';
import { jump } from '../../playback/player.ts';
import { state } from '../../state.ts';
import type { Capture, Fight, Objective } from '../../types.ts';
import { fmt } from '../../util/format.ts';
import { rosterTime } from '../../clock.ts';

const ORDER = ['Keep', 'Tower', 'Camp'];
const rank = (o: Objective) => (ORDER.includes(o.k) ? ORDER.indexOf(o.k) : ORDER.length);

export function Objectives(props: { fight: Fight }) {
  const objectives = createMemo(() =>
    props.fight.objStat.length
      ? state.objectives.filter(o => o.id !== null && o.k !== 'Spawn').sort((a, b) => rank(a) - rank(b))
      : [],
  );
  return (
    <section>
      <p class="lab">Objectives</p>
      <Show when={objectives().length} fallback={<p class="note">No objective data for this map.</p>}>
        <table class="tight">
          <tbody>
            <For each={objectives()}>{objective => <ObjectiveRow fight={props.fight} objective={objective} />}</For>
          </tbody>
        </table>
        <Show
          when={props.fight.caps.length}
          fallback={<p class="note">No objective changed hands during this fight.</p>}
        >
          <p class="lab" style={{ 'margin-top': '10px', 'font-size': '15px' }}>
            Captures in this fight
          </p>
          <table class="tight">
            <tbody>
              <For each={props.fight.caps}>{capture => <CaptureRow capture={capture} />}</For>
            </tbody>
          </table>
        </Show>
      </Show>
    </section>
  );
}

function ObjectiveRow(props: { fight: Fight; objective: Objective }) {
  const owner = createMemo(() => ownerAt(props.objective.id, rosterTime()));
  return (
    <tr>
      <td>
        <span
          class="dot"
          style={{ background: (owner() !== null && wvwColour(owner()!)) || COLORS.mute, 'border-radius': '2px' }}
        />
        {props.objective.n}
      </td>
      <td class="note" style={{ margin: '0' }}>
        {props.objective.k}
      </td>
      <td class="n">
        {owner() === null ? '–' : wvwName(owner()!)}
        {owner() === props.fight.squadTeam ? ' (you)' : ''}
      </td>
    </tr>
  );
}

function CaptureRow(props: { capture: Capture }) {
  return (
    <tr class="j" onClick={() => jump(props.capture.t)}>
      <td>{fmt(props.capture.t)}</td>
      <td>{objName(props.capture.id)}</td>
      <td class="n">
        <span style={{ color: wvwColour(props.capture.from) || COLORS.mute }}>{wvwName(props.capture.from)}</span> →{' '}
        <b style={{ color: wvwColour(props.capture.to) || COLORS.ink }}>{wvwName(props.capture.to)}</b>
      </td>
    </tr>
  );
}
