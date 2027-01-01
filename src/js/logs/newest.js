// Opens the newest log from a remembered arcdps folder (Chrome, Edge, Opera).
import { addToEvening } from './evening.js';
import { state } from '../state.js';
import { alertBox } from '../ui/alert.js';
import { $ } from '../util/dom.js';
import { idb } from '../util/idb.js';

async function newestIn(dir, depth) {
  let best = null;
  for await (const [n, h] of dir.entries()) {
    if (h.kind === 'file' && /\.(zevtc|evtc)$/i.test(n)) {
      const m = n.match(/(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/);
      let t = m ? +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
      if (t === null) t = (await h.getFile()).lastModified;
      if (!best || t > best.t) best = { t, h };
    } else if (h.kind === 'directory' && depth > 0) {
      const b = await newestIn(h, depth - 1);
      if (b && (!best || b.t > best.t)) best = b;
    }
  }
  return best;
}

async function openNewest(pickNew) {
  if (!window.showDirectoryPicker) {
    alertBox(
      'This browser can’t remember folders. Pick your arcdps log folder; the newest log is at the top of the list.',
    );
    $('#dir').click();
    return;
  }
  let h = null;
  try {
    if (!pickNew) h = await idb.get('logdir');
  } catch (e) {}
  try {
    if (
      h &&
      (await h.queryPermission({ mode: 'read' })) !== 'granted' &&
      (await h.requestPermission({ mode: 'read' })) !== 'granted'
    ) {
      h = null;
    }
  } catch (e) {
    h = null;
  }
  if (!h) {
    alertBox(
      'Pick your arcdps log folder (usually Documents\\Guild Wars 2\\addons\\arcdps\\arcdps.cbtlogs). It is remembered for next time.',
    );
    try {
      h = await showDirectoryPicker({ id: 'arcdpslogs', mode: 'read' });
    } catch (e) {
      return;
    }
    try {
      await idb.set('logdir', h);
    } catch (e) {}
  }
  alertBox('Looking for your newest log in ' + h.name + '…');
  let best;
  try {
    best = await newestIn(h, 4);
  } catch (e) {
    alertBox('Could not read the folder: ' + (e.message || e));
    return;
  }
  if (!best) {
    alertBox('No .zevtc logs found in ' + h.name + '. Shift+click “Newest” to pick another folder.');
    return;
  }
  const f = await best.h.getFile();
  const known = state.evening.find(x => x.name === f.name);
  if (known && known === state.openFight) {
    alertBox(f.name + ' is already open: it is your newest log.');
    return;
  }
  await addToEvening([f], 'last');
}

export function initNewest() {
  $('#newest').onclick = e => openNewest(e.shiftKey);
}
