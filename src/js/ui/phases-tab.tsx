// Pushes tab.
import { type ParentProps, For } from 'solid-js';
import { jump } from '../playback/player.ts';
import type { Analysis } from '../types.ts';
import { fmt, fmtD, fmtN } from '../util/format.ts';

export function PhasesTab(props: { analysis: Analysis }) {
  return (
    <>
      <p class="lab">Fight phases</p>
      <p class="note" style={{ 'margin-top': '0' }}>
        The fight split into pushes wherever damage stopped for more than 6 seconds.
      </p>
      <For each={props.analysis.phases} fallback={<p class="note">No clear pushes found.</p>}>
        {p => (
          <div class="card">
            <div class="row" style={{ 'justify-content': 'space-between' }}>
              <b>
                Push {p.n} · {fmt(p.t0)}–{fmt(p.t1)}
              </b>
              <button class="sm" onClick={() => jump(p.t0)}>
                Watch
              </button>
            </div>
            <table class="tight">
              <tbody>
                <Row label="Damage dealt / taken">
                  {fmtN(p.sd)} / {fmtN(p.ed)}
                </Row>
                <Row label="Enemy downs / kills">
                  {p.eDowns} / {p.eDeaths}
                </Row>
                <Row label="Squad downs / deaths">
                  {p.sDowns} / {p.sDeaths}
                </Row>
                <Row label="Strips / cleanses">
                  {p.strips} / {p.cleanses}
                </Row>
                <Row label="Blob spread / tag distance">
                  {fmtD(p.coh)} / {fmtD(p.tag)}
                </Row>
              </tbody>
            </table>
          </div>
        )}
      </For>
    </>
  );
}

function Row(props: ParentProps<{ label: string }>) {
  return (
    <tr>
      <td>{props.label}</td>
      <td class="n">{props.children}</td>
    </tr>
  );
}
