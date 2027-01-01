import { type Element, type ParentProps, Show } from 'solid-js';
import { state } from '../../state.ts';
import type { Dialog as DialogName } from '../../types.ts';

interface Props {
  name: DialogName;
  id: string;
  label: string;
  title: string;
  /** What the close button says. */
  close?: string;
  /** More buttons next to it. */
  buttons?: Element;
}

export const closeDialog = () => (state.dialog = null);

/** A window over the page. Escape and a click next to it close it as well. */
export function Dialog(props: ParentProps<Props>) {
  return (
    <Show when={state.dialog === props.name}>
      <div id={props.id} onClick={e => e.target === e.currentTarget && closeDialog()}>
        <div class="hbox" role="dialog" aria-label={props.label}>
          <div class="row dialog-head">
            <b class="dialog-title">{props.title}</b>
            <span class="row">
              {props.buttons}
              <button class="sm" data-close onClick={closeDialog}>
                {props.close ?? 'Close (Esc)'}
              </button>
            </span>
          </div>
          {props.children}
        </div>
      </div>
    </Show>
  );
}
