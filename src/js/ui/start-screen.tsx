// The first screen, also shown while files are dragged over the page.
import { Show, createSignal, onSettled } from 'solid-js';
import { EMBED, SLIM } from '../environment.ts';
import { openPicked } from '../logs/evening.ts';
import { openFolder } from '../logs/folder.ts';
import { LOG_TYPES } from '../logs/open.ts';
import { state } from '../state.ts';
import { pickFolder } from '../util/pick-files.ts';
import { FileButton } from './components/controls.tsx';
import { ReportLink } from './report-link.tsx';

/** Files are being dragged over the page. */
const [dragging, setDragging] = createSignal(false);

function onDragOver(e: DragEvent) {
  e.preventDefault();
  setDragging(true);
}

function onDragLeave(e: DragEvent) {
  // not when it only moved to another element
  if (!e.relatedTarget) setDragging(false);
}

function onDrop(e: DragEvent) {
  e.preventDefault();
  setDragging(false);
  openPicked(e.dataTransfer?.files ?? []);
}

export function StartScreen() {
  onSettled(() => {
    if (EMBED) return;
    const stop = new AbortController();
    addEventListener('dragover', onDragOver, stop);
    addEventListener('dragleave', onDragLeave, stop);
    addEventListener('drop', onDrop, stop);
    return () => stop.abort();
  });
  const chooseFolder = async () => openFolder(await pickFolder());
  return (
    <Show when={state.startScreen || dragging()}>
      <div id="drop" class={{ over: dragging() }}>
        <div class="box">
          <h2>GW2 WvW replay</h2>
          <p class="credit">
            made by Ranelle · free fan project · <ReportLink kind="bug">report a problem</ReportLink>
          </p>
          <p>
            Drop an arcdps log here (<b>.zevtc</b> or <b>.evtc</b>).
          </p>
          <p>
            It is read right here in your browser; nothing is uploaded. If you're online, the official map and skill
            icons are fetched from the GW2 API.
          </p>
          <FileButton id="file" accept={LOG_TYPES} multiple onPick={openPicked}>
            Choose log file(s)
          </FileButton>
          <button class="alt" onClick={chooseFolder}>
            Open log folder
          </button>
          <p>
            Tip: pick your arcdps log folder (usually Documents\Guild Wars 2\addons\arcdps\arcdps.combatlogs) to browse
            all your fights.
          </p>
          <p class="fan">
            Free, non-commercial fan project. Not affiliated with, endorsed by, or sponsored by ArenaNet, LLC or NCSoft
            Corporation. Guild Wars 2 and all related game content, map data and images © 2010–2026 ArenaNet, LLC. All
            rights reserved.
          </p>
          <p id="status">{state.status}</p>
          <p id="err">
            {state.error}
            <Show when={state.error && !SLIM}>
              {' '}
              ·{' '}
              <ReportLink kind="bug" message={state.error}>
                Report a problem
              </ReportLink>
            </Show>
          </p>
        </div>
      </div>
    </Show>
  );
}
