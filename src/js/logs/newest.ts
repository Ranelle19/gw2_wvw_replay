// Opens the newest log from a remembered arcdps folder (Chrome, Edge, Opera).
import { addToEvening, logWhen } from './evening.ts';
import { openFolder } from './folder.ts';
import { state } from '../state.ts';
import { alertBox, errorText } from '../toast.ts';
import { idb } from '../util/idb.ts';
import { pickFolder } from '../util/pick-files.ts';

// not in TypeScript's own list yet: only Chromium has these
declare global {
  interface Window {
    showDirectoryPicker?(options: { id: string; mode: 'read' }): Promise<FileSystemDirectoryHandle>;
  }
  interface FileSystemHandle {
    queryPermission(options: { mode: 'read' }): Promise<PermissionState>;
    requestPermission(options: { mode: 'read' }): Promise<PermissionState>;
  }
}

interface Found {
  t: number;
  file: FileSystemFileHandle;
}

async function newestIn(dir: FileSystemDirectoryHandle, depth: number): Promise<Found | null> {
  let best: Found | null = null;
  for await (const h of dir.values()) {
    let found: Found | null = null;
    if (h instanceof FileSystemFileHandle) {
      if (!/\.(zevtc|evtc)$/i.test(h.name)) continue;
      found = { t: +logWhen(h.name) || (await h.getFile()).lastModified, file: h };
    } else if (h instanceof FileSystemDirectoryHandle && depth > 0) found = await newestIn(h, depth - 1);
    if (found && (!best || found.t > best.t)) best = found;
  }
  return best;
}

/** The folder from last time, if the browser still lets us read it. */
async function rememberedFolder() {
  try {
    const h = await idb.get<FileSystemDirectoryHandle>('logdir');
    if (!h) return null;
    const ok =
      (await h.queryPermission({ mode: 'read' })) === 'granted' ||
      (await h.requestPermission({ mode: 'read' })) === 'granted';
    return ok ? h : null;
  } catch {
    return null;
  }
}

export async function openNewest(pickNew: boolean) {
  if (!window.showDirectoryPicker) {
    alertBox(
      'This browser can’t remember folders. Pick your arcdps log folder; the newest log is at the top of the list.',
    );
    openFolder(await pickFolder());
    return;
  }
  let dir = pickNew ? null : await rememberedFolder();
  if (!dir) {
    alertBox(
      'Pick your arcdps log folder (usually Documents\\Guild Wars 2\\addons\\arcdps\\arcdps.cbtlogs). It is remembered for next time.',
    );
    try {
      dir = await window.showDirectoryPicker({ id: 'arcdpslogs', mode: 'read' });
    } catch {
      return;
    }
    try {
      await idb.set('logdir', dir);
    } catch {}
  }
  alertBox('Looking for your newest log in ' + dir.name + '…');
  let best: Found | null;
  try {
    best = await newestIn(dir, 4);
  } catch (e) {
    alertBox('Could not read the folder: ' + errorText(e));
    return;
  }
  if (!best) {
    alertBox('No .zevtc logs found in ' + dir.name + '. Shift+click “Newest” to pick another folder.');
    return;
  }
  const f = await best.file.getFile();
  const known = state.evening.find(x => x.name === f.name);
  if (known && known === state.openFight) {
    alertBox(f.name + ' is already open: it is your newest log.');
    return;
  }
  await addToEvening([f], 'last');
}
