// The fight list: several logs from one evening.
import { fightStats, withLog } from '../fight/stats.ts';
import { openFile, pause, readLog, showErr } from './open.ts';
import { state } from '../state.ts';
import { alertBox, errorText } from '../toast.ts';
import type { EveningEntry } from '../types.ts';
import { reactive } from '../util/reactive.ts';

/** When the fight was recorded: arcdps puts that in the file name. */
export function logWhen(name: string, lastModified = 0): Date {
  const m = /(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/.exec(name);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : new Date(lastModified);
}

function sameBytes(a: ArrayBuffer, b: ArrayBuffer) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  return x.every((v, i) => v === y[i]);
}

export const createEntry = (name: string, ab: ArrayBuffer, when: Date, st: EveningEntry['st'] = null) =>
  reactive<EveningEntry>({ name, ab, when, st }, ['st']);

export const sortEvening = (list: EveningEntry[]) => [...list].sort((a, b) => +a.when - +b.when);

/** Position of the open fight in the list, -1 when it is not in there. */
export const eveningIndex = () => (state.openFight ? state.evening.indexOf(state.openFight) : -1);

/** Adds logs to the list and opens the earliest or latest of them, or none. */
export async function addToEvening(files: File[], open?: 'first' | 'last') {
  const added: EveningEntry[] = [];
  for (const f of files) {
    if (!/\.(zevtc|evtc|zip|gz|json)$/i.test(f.name)) continue;
    let ab;
    try {
      ab = await f.arrayBuffer();
    } catch (e) {
      showErr(`Could not read ${f.name}: ${errorText(e)}`);
      continue;
    }
    let e = state.evening.find(x => x.name === f.name && sameBytes(x.ab, ab));
    if (!e) {
      e = createEntry(f.name, ab, logWhen(f.name, f.lastModified));
      state.evening = sortEvening([...state.evening, e]);
    }
    added.push(e);
  }
  if (open && added.length) {
    const e = open === 'last' ? added[added.length - 1] : added.reduce((a, b) => (a.when <= b.when ? a : b));
    await openEve(state.evening.indexOf(e));
  }
  if (state.evening.length > 1 && added.length > 1) {
    alertBox(
      `${state.evening.length} fights in this evening's list. Use Fights, ◀ ▶ or Page Up / Page Down to switch.`,
    );
  }
  scanEve();
}

/** Opens what someone picked or dropped. */
export function openPicked(files: Iterable<File>) {
  const list = [...files];
  if (list.length) addToEvening(list, list.length > 1 ? 'first' : 'last');
}

export async function openEve(i: number) {
  const e = state.evening[i];
  if (!e) return false;
  state.fightListOpen = false;
  const ok = await openFile(new File([e.ab], e.name), e);
  if (!ok) {
    state.evening = state.evening.filter(x => x !== e);
    alertBox(e.name + ' is not a readable log, so it was taken out of the fight list.');
  }
  return ok;
}

export function clearEvening() {
  state.evening = state.openFight ? [state.openFight] : [];
  alertBox('Fight list cleared; the open fight stays.');
}

let scanning = false;

/** Fills in the numbers in the fight list. */
export async function scanEve() {
  if (scanning) return;
  scanning = true;
  try {
    let e;
    while ((e = state.evening.find(x => !x.st))) {
      try {
        const fight = await readLog(new File([e.ab], e.name));
        const { dur, squad, enemies, kills, deaths } = withLog(fight, fightStats);
        e.st = { map: fight.mapid, dur, squad, enemies, kills, deaths };
      } catch {
        e.st = { err: 'unreadable' };
      }
      await pause();
    }
  } finally {
    scanning = false;
  }
}
