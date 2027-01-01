// The logs in a folder someone picked.
import { For, Match, Show, Switch } from 'solid-js';
import { mergeFile } from '../fight/merge.ts';
import { compareWith } from '../logs/compare.ts';
import { addToEvening } from '../logs/evening.ts';
import { type FolderLog, addShown, closeFolder, folder, scanFolder, shownLogs } from '../logs/folder.ts';
import { state } from '../state.ts';
import { fmt } from '../util/format.ts';

const MAX_ROWS = 400;

export function FolderBrowser() {
  const count = () => {
    const shown = shownLogs().length;
    return `${folder.logs.length} logs${shown !== folder.logs.length ? `, ${shown} shown` : ''}`;
  };
  return (
    <Show when={state.folderOpen}>
      <div id="browser">
        <div class="bwrap">
          <div class="row dialog-head">
            <h2 class="dialog-title">
              Your logs <small class="note">{count()}</small>
            </h2>
            <div class="row">
              <input
                id="bq"
                placeholder="Filter by name, folder or map"
                defaultValue={folder.filter}
                onInput={e => (folder.filter = e.currentTarget.value)}
              />
              <button id="bscan" disabled={folder.scanned !== null} onClick={scanFolder}>
                {folder.scanned === null ? 'Scan details' : `Scanning ${folder.scanned}/${folder.logs.length}`}
              </button>
              <button
                id="badd"
                title="Add every log shown in the list (use the filter, e.g. a date like 20261201) to the evening's fight list"
                onClick={addShown}
              >
                Add shown to evening
              </button>
              <button id="bclose" onClick={closeFolder}>
                Close
              </button>
            </div>
          </div>
          <div class="scroll">
            <table class="tight">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Folder</th>
                  <th class="n">Size</th>
                  <th>Fight</th>
                  <th />
                </tr>
              </thead>
              <tbody id="blist">
                <For
                  each={shownLogs().slice(0, MAX_ROWS)}
                  fallback={
                    <tr>
                      <td colspan="5" class="note">
                        No arcdps logs in this folder.
                      </td>
                    </tr>
                  }
                >
                  {log => <LogRow log={log} />}
                </For>
              </tbody>
            </table>
          </div>
          <p class="note">
            "Scan details" reads each log to show map, length, squad vs enemies and kills/deaths. It runs on your PC
            only.
          </p>
        </div>
      </div>
    </Show>
  );
}

function LogRow(props: { log: FolderLog }) {
  const stats = () => (props.log.st && 'map' in props.log.st ? props.log.st : null);
  const error = () => (props.log.st && 'err' in props.log.st ? props.log.st.err : null);
  const use = (action: (file: File) => void) => {
    state.folderOpen = false;
    action(props.log.file);
  };
  return (
    <tr>
      <td>{props.log.when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
      <td>{props.log.dir}</td>
      <td class="n">{(props.log.file.size / 1e6).toFixed(1)} MB</td>
      <td>
        <Switch fallback={<span class="note">not scanned</span>}>
          <Match when={stats()}>
            {s => (
              <>
                {s().mapName} · {fmt(s().dur)} · {s().squad} vs {s().enemies} ·{' '}
                <b style={{ color: 'var(--us)' }}>{s().kills}</b>/<b style={{ color: 'var(--ea)' }}>{s().deaths}</b>
              </>
            )}
          </Match>
          <Match when={error()}>{text => <span class="note">{text()}</span>}</Match>
        </Switch>
      </td>
      <td class="n">
        <button class="sm" onClick={() => use(f => addToEvening([f], 'last'))}>
          Open
        </button>
        <Show when={state.fight}>
          {' '}
          <button class="sm" onClick={() => use(compareWith)}>
            Compare
          </button>{' '}
          <button class="sm" onClick={() => use(mergeFile)}>
            Merge
          </button>
        </Show>
      </td>
    </tr>
  );
}
