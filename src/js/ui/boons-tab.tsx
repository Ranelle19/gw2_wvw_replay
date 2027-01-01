// Boons tab.
import { For, Show, createMemo } from 'solid-js';
import { PROF_COLORS } from '../constants.ts';
import { BN } from '../core/game-data.ts';
import { jump } from '../playback/player.ts';
import { draw } from '../render/draw.ts';
import { state } from '../state.ts';
import type { Agent, Analysis } from '../types.ts';
import { avg, fmt, fmtD, pct } from '../util/format.ts';
import { openPlayerMenu } from './player-menu.tsx';

const STABILITY = 1122;
const MIGHT = 740;
const SHOWN = [STABILITY, 743, 26980, 1187, 30328, 717];

const name = (id: number) => BN[id]![0];
const color = (id: number) => BN[id]![1];

function follow(player: Agent) {
  state.selected = player;
  state.tab = 'live';
  draw();
}

export function BoonsTab(props: { analysis: Analysis }) {
  const squad = createMemo(() => {
    // analyze() writes `up` into the players
    void props.analysis;
    return state.players
      .filter(a => a.sq)
      .map(player => ({ player, up: player.up }))
      .sort((a, b) => (b.up[STABILITY] || 0) - (a.up[STABILITY] || 0));
  });
  return (
    <>
      <p class="lab">Boon uptime (your squad)</p>
      <div class="kpis" style={{ margin: '4px 0 10px' }}>
        <For each={SHOWN.slice(0, 3)}>
          {id => (
            <div class="kpi">
              <b style={{ color: color(id) }}>{pct(avg(squad().map(a => a.up[id])) || 0)}</b>
              <span>{name(id)}</span>
            </div>
          )}
        </For>
        <div class="kpi">
          <b>
            {props.analysis.downs.filter(d => !d.stab).length}/{props.analysis.downs.length}
          </b>
          <span>downs without stab</span>
        </div>
      </div>
      <div class="scroll">
        <table class="tight">
          <thead>
            <tr>
              <th>Player</th>
              <For each={SHOWN}>
                {id => (
                  <th class="n" title={name(id)} style={{ color: color(id) }}>
                    {name(id).slice(0, 4)}
                  </th>
                )}
              </For>
              <th class="n" style={{ color: color(MIGHT) }}>
                Might
              </th>
            </tr>
          </thead>
          <tbody>
            <For each={squad()}>
              {({ player, up }) => (
                <tr
                  class={['p', { spot: state.spotlight.has(player) }]}
                  data-id={player.id}
                  onClick={() => follow(player)}
                  onContextMenu={e => {
                    e.preventDefault();
                    openPlayerMenu(player, e.clientX, e.clientY);
                  }}
                >
                  <td>
                    <span class="dot" style={{ background: PROF_COLORS[player.pr] }} />
                    <span class="nm">{player.n}</span>
                  </td>
                  <For each={SHOWN}>
                    {id => (
                      <td class="n" style={{ background: `rgba(63,208,192,${((up[id] || 0) * 0.45).toFixed(2)})` }}>
                        {pct(up[id] || 0)}
                      </td>
                    )}
                  </For>
                  <td class="n">{(up[MIGHT] || 0).toFixed(1)}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <p class="note">Share of time alive with the boon. Might = average stacks.</p>
      <p class="lab" style={{ 'margin-top': '14px' }}>
        Squad downs
      </p>
      <table class="tight">
        <thead>
          <tr>
            <th>Time</th>
            <th>Player</th>
            <th class="n">Stab</th>
            <th class="n">Tag dist</th>
          </tr>
        </thead>
        <tbody>
          <For
            each={props.analysis.downs}
            fallback={
              <tr>
                <td colspan="4" class="note">
                  No squad downs.
                </td>
              </tr>
            }
          >
            {down => (
              <tr class="j" onClick={() => jump(down.t - 3000)}>
                <td>{fmt(down.t)}</td>
                <td>
                  <span class="nm">{down.a.n}</span>
                </td>
                <td class="n" style={{ color: down.stab ? undefined : 'var(--ea)' }}>
                  <Show when={down.stab} fallback="none">
                    {down.stab} stacks
                  </Show>
                </td>
                <td class="n">{fmtD(down.tag)}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <p class="note">{props.analysis.stabStrips.length} stability stacks were stripped off your squad by enemies.</p>
    </>
  );
}
