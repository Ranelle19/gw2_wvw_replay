// The logs in a folder someone picked.
import { MAPNAMES } from '../constants.ts';
import { fightStats, withLog } from '../fight/stats.ts';
import { addToEvening, logWhen } from './evening.ts';
import { pause, readLog } from './open.ts';
import { state } from '../state.ts';
import { alertBox, errorText } from '../toast.ts';
import type { FightStats } from '../types.ts';
import { pickFolder } from '../util/pick-files.ts';
import { reactive } from '../util/reactive.ts';

export interface FolderLog {
  file: File;
  when: Date;
  dir: string;
  /** Filled in by scanFolder(). */
  st: (FightStats & { mapName: string }) | { err: string } | null;
}

export const folder = reactive(
  {
    logs: [] as FolderLog[],
    filter: '',
    /** How many logs the scan has read, null when none is running. */
    scanned: null as number | null,
  },
  ['logs', 'filter', 'scanned'],
);

export async function browseFolder() {
  if (!folder.logs.length) openFolder(await pickFolder());
  else state.folderOpen = true;
}

export function openFolder(files: Iterable<File>) {
  const list = [...files];
  if (!list.length) return;
  folder.logs = list
    .filter(f => /\.(zevtc|evtc)$/i.test(f.name))
    .map(file =>
      reactive<FolderLog>(
        {
          file,
          when: logWhen(file.name, file.lastModified),
          dir: file.webkitRelativePath.split('/').at(-2) ?? '',
          st: null,
        },
        ['st'],
      ),
    )
    .sort((a, b) => +b.when - +a.when);
  state.folderOpen = true;
  state.startScreen = false;
}

export function closeFolder() {
  state.folderOpen = false;
  if (!state.fight) state.startScreen = true;
}

/** The logs that match the filter. */
export function shownLogs() {
  const q = folder.filter.toLowerCase();
  if (!q) return folder.logs;
  return folder.logs.filter(r => {
    const map = r.st && 'mapName' in r.st ? r.st.mapName : '';
    return `${r.file.name} ${r.dir} ${map}`.toLowerCase().includes(q);
  });
}

/** Reads each log for its map, length and result. */
export async function scanFolder() {
  folder.scanned = 0;
  for (const r of folder.logs) {
    if (r.st) continue;
    if (!state.folderOpen) break;
    try {
      const fight = await readLog(r.file);
      r.st = { ...withLog(fight, fightStats), mapName: MAPNAMES[fight.mapid] || 'Map ' + fight.mapid };
    } catch (e) {
      r.st = { err: 'unreadable: ' + errorText(e) };
    }
    folder.scanned++;
    await pause();
  }
  folder.scanned = null;
}

export async function addShown() {
  const logs = shownLogs();
  if (!logs.length) {
    alertBox('No logs in the list.');
    return;
  }
  if (
    logs.length > 40 &&
    !confirm(`Add ${logs.length} logs? Type a date in the filter (e.g. 20261201) to pick one evening.`)
  ) {
    return;
  }
  state.folderOpen = false;
  await addToEvening(
    logs.map(r => r.file),
    'first',
  );
}
