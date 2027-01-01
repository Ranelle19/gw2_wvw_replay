// Form controls.
import { type ParentProps, For, createEffect } from 'solid-js';
import { draw } from '../../render/draw.ts';
import { type Toggle, opt } from '../../state.ts';

export type Choices<T> = readonly (readonly [value: T, label: string])[];

interface SelectProps<T> {
  id?: string;
  label?: string;
  title?: string;
  value: T;
  choices: Choices<T>;
  onChange: (value: T) => void;
}

export function Select<T extends string | number>(props: SelectProps<T>) {
  let select!: HTMLSelectElement;
  // after the options are there: a select ignores a value it has no option for
  createEffect(
    () => [props.value, props.choices] as const,
    ([value]) => {
      select.value = String(value);
    },
  );
  return (
    <select
      ref={select}
      id={props.id}
      aria-label={props.label}
      title={props.title}
      onChange={e => props.onChange(props.choices[e.currentTarget.selectedIndex][0])}
    >
      <For each={props.choices}>{([value, label]) => <option value={value}>{label}</option>}</For>
    </select>
  );
}

/** A row of buttons, one of them pressed. */
export function Segments<T extends string>(props: {
  id?: string;
  label: string;
  value: T;
  choices: Choices<T>;
  onChange: (value: T) => void;
}) {
  return (
    <div class="seg" id={props.id} role="group" aria-label={props.label}>
      <For each={props.choices}>
        {([value, label]) => (
          <button aria-pressed={props.value === value ? 'true' : 'false'} onClick={() => props.onChange(value)}>
            {label}
          </button>
        )}
      </For>
    </div>
  );
}

/** A checkbox for one of the switches in `opt`. */
export function OptionCheck(props: ParentProps<{ name: Toggle; title?: string; onChange?: () => void }>) {
  return (
    <label title={props.title}>
      <input
        type="checkbox"
        data-t={props.name}
        checked={opt[props.name]}
        onChange={e => {
          opt[props.name] = e.currentTarget.checked;
          props.onChange?.();
          draw();
        }}
      />{' '}
      {props.children}
    </label>
  );
}

/** A button that asks for files. */
export function FileButton(
  props: ParentProps<{
    id: string;
    class?: string;
    accept: string;
    multiple?: boolean;
    onPick: (files: File[]) => void;
  }>,
) {
  return (
    <label class={props.class}>
      {props.children}
      <input
        type="file"
        id={props.id}
        accept={props.accept}
        multiple={props.multiple}
        onChange={e => {
          const files = [...(e.currentTarget.files ?? [])];
          // the same file can be picked again
          e.currentTarget.value = '';
          if (files.length) props.onPick(files);
        }}
      />
    </label>
  );
}
