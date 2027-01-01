// What is under the mouse on the map.
import { type Element, For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { frameTime } from '../clock.ts';
import { BN, CN } from '../core/game-data.ts';
import { boonAt } from '../fight/analysis.ts';
import { lifeState, sample } from '../fight/fight.ts';
import { teamName } from '../fight/sides.ts';
import { canvas } from '../render/canvas.ts';
import { GADUNK, SIEGE, gadgetLabel, gadgetName } from '../render/summons.ts';
import { barAt, dn, hpAt } from '../render/tokens.ts';
import type { Agent } from '../types.ts';

export interface Tip {
  /** Position on the map canvas. */
  x: number;
  y: number;
  agent: Agent;
  /** Summons and gadgets in the same place. */
  here: Agent[];
}

const [tip, setTip] = createSignal<Tip | null>(null);

let timer = 0;

/** Shows a tooltip, for a while or until the next call. */
export function showTip(t: Tip | null, ms?: number) {
  clearTimeout(timer);
  setTip(t);
  if (ms) timer = setTimeout(() => setTip(null), ms);
}

export function Tooltip() {
  return <Show when={tip()}>{t => <Box tip={t()} />}</Show>;
}

function Box(props: { tip: Tip }) {
  let box!: HTMLDivElement;
  createEffect(
    () => props.tip,
    t => {
      box.style.top = t.y + 10 + 'px';
      box.style.left = Math.max(4, Math.min(t.x + 14, canvas.clientWidth - box.offsetWidth - 8)) + 'px';
    },
  );
  return (
    <div id="tip" ref={box}>
      <Show when={props.tip.agent.p} fallback={<Summon agent={props.tip.agent} />}>
        <Player player={props.tip.agent} here={props.tip.here} />
      </Show>
    </div>
  );
}

const gadgetTitle = (a: Agent) => gadgetName(a) + (a.own ? ` (${dn(a.own)}'s)` : '');

function Player(props: { player: Agent; here: Agent[] }) {
  const barrier = () => barAt(props.player, frameTime());
  const life = () => lifeState(props.player, frameTime());
  const height = () => sample(props.player, frameTime())?.[3];
  const others = () => [...new Set(props.here.map(gadgetTitle))].join(', ');
  return (
    <>
      <b>{dn(props.player)}</b>
      <br />
      {props.player.sp} · {teamName(props.player.t)}
      {props.player.sq ? ` · group ${props.player.g}` : ''}
      <br />
      Health {Math.round(hpAt(props.player, frameTime()))}%{barrier() > 0 ? ` + ${Math.round(barrier())}% barrier` : ''}{' '}
      ·{' '}
      <Show when={life() === 'down'} fallback={life() === 'dead' ? 'dead' : 'fighting'}>
        <b style={{ color: 'var(--eb)' }}>downed</b>
      </Show>
      <br />
      height {Math.round(height() ?? 0)}
      <Effects player={props.player} names={BN} />
      <Effects player={props.player} names={CN} />
      <Show when={others()}>
        <br />
        <span style={{ opacity: '.8' }}>Also here: {others()}</span>
      </Show>
    </>
  );
}

/** Boons or conditions they have, on a line of their own. */
function Effects(props: { player: Agent; names: Record<number, readonly [name: string, color: string]> }): Element {
  const active = createMemo(() =>
    Object.entries(props.names)
      .map(([id, [name, color]]) => ({ name, color, stacks: boonAt(props.player, +id, frameTime()) }))
      .filter(e => e.stacks),
  );
  return (
    <Show when={active().length}>
      <br />
      <For each={active()}>
        {(e, i) => (
          <>
            {i() ? ' · ' : ''}
            <span style={{ color: e.color }}>
              {e.name}
              {e.stacks > 1 ? ` ×${e.stacks}` : ''}
            </span>
          </>
        )}
      </For>
    </Show>
  );
}

function Summon(props: { agent: Agent }) {
  const health = () => hpAt(props.agent, frameTime());
  const label = () => gadgetLabel(props.agent);
  const kind = () => (SIEGE.test(props.agent.n) ? 'siege' : props.agent.gad ? 'placed object' : 'summon');
  return (
    <>
      <b>{gadgetName(props.agent)}</b>
      <Show when={label() !== '?'}>
        {' '}
        <span style={{ opacity: '.7' }}>({label()})</span>
      </Show>
      <br />
      {[
        props.agent.t != null && teamName(props.agent.t),
        kind(),
        props.agent.own && `${dn(props.agent.own)}'s`,
        health() > 0 && health() < 99.5 && `health ${Math.round(health())}%`,
      ]
        .filter(Boolean)
        .join(' · ')}
      <Show when={GADUNK(props.agent.n)}>
        <br />
        <span style={{ opacity: '.7' }}>arcdps did not record a name for it</span>
      </Show>
    </>
  );
}
