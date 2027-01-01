// Notes and bookmarks.
import { For, flush } from 'solid-js';
import { rosterTime } from '../clock.ts';
import { addNote, addNotes, removeNote } from '../fight/notes.ts';
import { jump } from '../playback/player.ts';
import { state } from '../state.ts';
import { alertBox } from '../toast.ts';
import type { Fight, Note } from '../types.ts';
import { download } from '../util/download.ts';
import { fmt } from '../util/format.ts';
import { FileButton } from './components/controls.tsx';

let input: HTMLInputElement | undefined;

/** Opens the tab, ready for typing. */
export function openNotes() {
  state.tab = 'notes';
  flush();
  input?.focus();
}

async function copy(fight: Fight) {
  const lines = state.notes.map(n => `${fmt(n.t)}  ${n.text}`);
  try {
    await navigator.clipboard.writeText(
      [`${fight.file} (${state.map ? state.map.name : 'map ' + fight.mapid})`, ...lines].join('\n'),
    );
    alertBox('Notes copied.');
  } catch {
    alertBox('Copy failed: your browser blocked clipboard access.');
  }
}

function save(fight: Fight) {
  const json = JSON.stringify({ file: fight.file, notes: state.notes }, null, 1);
  download(fight.file.replace(/\.z?evtc$/i, '') + '-notes.json', new Blob([json], { type: 'application/json' }));
}

async function load(file: File) {
  try {
    const json = JSON.parse(await file.text());
    const list: Partial<Note>[] = Array.isArray(json) ? json : json.notes;
    addNotes(list.flatMap(n => (typeof n.t === 'number' && n.text ? { t: n.t, text: String(n.text) } : [])));
  } catch {
    alertBox('That is not a notes file.');
  }
}

export function NotesTab(props: { fight: Fight }) {
  return (
    <>
      <p class="lab">Notes</p>
      <p class="note" style={{ 'margin-top': '0' }}>
        Pin moments of this fight. Notes are saved in this browser for this log file and shown as pink flags on the
        timeline.
      </p>
      <form
        id="noteform"
        class="row"
        style={{ margin: '8px 0' }}
        onSubmit={e => {
          e.preventDefault();
          const text = input?.value.trim();
          if (!text) return;
          addNote(text);
          input!.value = '';
        }}
      >
        <input ref={el => (input = el)} id="notetext" class="text-field" placeholder="e.g. bad push into their bomb" />
        <button>Add at {fmt(rosterTime())}</button>
      </form>
      <table class="tight">
        <tbody>
          <For
            each={state.notes}
            fallback={
              <tr>
                <td class="note">No notes yet.</td>
              </tr>
            }
          >
            {note => (
              <tr class="j" onClick={() => jump(note.t)}>
                <td style={{ width: '58px' }}>{fmt(note.t)}</td>
                <td style={{ 'white-space': 'normal' }}>{note.text}</td>
                <td class="n">
                  <button
                    class="sm"
                    aria-label="Delete note"
                    onClick={e => {
                      e.stopPropagation();
                      removeNote(note);
                    }}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
      <div class="row" style={{ 'margin-top': '10px' }}>
        <button class="sm" onClick={() => copy(props.fight)}>
          Copy as text
        </button>
        <button class="sm" onClick={() => save(props.fight)}>
          Save notes file
        </button>
        <FileButton id="noteimp" class="fbtn" accept=".json" onPick={([f]) => load(f)}>
          Load notes file
        </FileButton>
      </div>
    </>
  );
}
