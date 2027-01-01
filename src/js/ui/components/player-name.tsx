import { Show } from 'solid-js';
import { dn } from '../../render/tokens.ts';
import { state } from '../../state.ts';
import type { Agent } from '../../types.ts';

const classIconUrl = (a: Agent) => (state.classIcons['e' + a.eid] ?? state.classIcons['p' + a.pr])?.src;

/** The icon of their elite specialisation or class. */
export function ClassIcon(props: { player: Agent; placeholder?: boolean }) {
  return (
    <Show when={classIconUrl(props.player)} fallback={props.placeholder ? <span class="ph" /> : null}>
      {url => <img src={url()} alt="" />}
    </Show>
  );
}

/** The commander's tag and the player's name. */
export function PlayerTitle(props: { player: Agent; commander: boolean }) {
  return (
    <>
      <Show when={props.commander}>
        <span class="ctag" title="Commander" />
      </Show>
      <b>{dn(props.player)}</b>
    </>
  );
}
