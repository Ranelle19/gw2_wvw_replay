// Marks people give commander pressure moments, kept in the browser, and sending them to the form run by Ranelle.
import { NEWS_VERSION } from '../constants.ts';
import { PRESS, type Pressure, pressSeries } from './pressure.ts';
import { dn } from '../render/tokens.ts';
import { state } from '../state.ts';
import { errorText } from '../toast.ts';
import { download } from '../util/download.ts';
import { reactive } from '../util/reactive.ts';
import { readJSON, readSetting, saveJSON, saveSetting } from '../util/settings.ts';

const LABELS = 'gw2r_plab';
const SENT = 'gw2r_plab_sent2';

/** Focused, not focused, not sure. */
export type Call = 'y' | 'n' | 'u';

interface Label {
  l: Call;
  /** The commander, and whether they were picked by hand. */
  cmd: string;
  manual: boolean;
  map: number;
  /** The numbers on the card. */
  m: Record<string, number | null>;
}

/** Fight -> time in ms -> label. */
type Labels = Record<string, Record<string, Label>>;

/** Record id -> what was sent: 'u' if nobody confirmed it, 'a' if the receiver did. */
type Sent = Record<string, { rev: string; st: 'u' | 'a' }>;

export interface LabelRow extends Partial<Label> {
  /** Fight and time. Stays the same when the label changes. */
  rid: string;
  /** Changes with the label. */
  rev: string;
  st: 'pending' | 'unconf' | 'acked';
  log: string;
  t: number;
  /** Sent before and deleted since, so the receiver can drop it. */
  removed?: boolean;
}

function revision(x: Label) {
  const s = JSON.stringify([x.l, x.m]);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

const splitId = (rid: string) => {
  const i = rid.lastIndexOf('#');
  return [rid.slice(0, i), rid.slice(i + 1)];
};

const readLabels = () => readJSON<Labels>(LABELS, {});

function readSent(): Sent {
  const sent = readJSON<Sent | null>(SENT, null);
  if (sent) return sent;
  // older versions saved a list of ids
  const out: Sent = {};
  const labels = readLabels();
  for (const rid of readJSON<string[]>('gw2r_plab_sent', [])) {
    const [fight, time] = splitId(rid);
    const x = labels[fight]?.[time];
    if (x) out[rid] = { rev: revision(x), st: 'u' };
  }
  return out;
}

const store = reactive({ labels: readLabels(), sent: readSent() }, ['labels', 'sent']);

const fightKey = () => (state.fight!.file || 'fight') + '|' + Math.round(state.fight!.dur / 1000);

/** Labels of the open fight by time. */
export const fightLabels = () => store.labels[fightKey()] ?? {};

export const labelCount = () => Object.values(store.labels).reduce((n, x) => n + Object.keys(x).length, 0);

/** Sets or, with null, removes the label at a time. */
export function setLabel(t: number, call: Call | null, r: Pressure) {
  // another tab may have saved some
  const labels = readLabels();
  const k = fightKey();
  const fight = (labels[k] ??= {});
  if (!call) delete fight[t];
  else {
    fight[t] = {
      l: call,
      cmd: dn(r.c),
      manual: r.manual,
      map: state.fight!.mapid,
      m: {
        ratio: r.ratio,
        tsec: r.tsec,
        peers: r.peers,
        tag: r.tag,
        peerMed: r.peers ? r.base * r.tsec : null,
        def: r.tagDef,
        atk: r.tagAtk,
        peerAtk: r.baseAtk,
        cast: r.tagA,
        peerCast: r.baseA,
        mis: r.tagM,
        peerMis: r.baseM,
        single: r.tagSingle,
        down: r.tagDownN,
        dmgShare: r.dmgShare,
      },
    };
  }
  if (!Object.keys(fight).length) delete labels[k];
  saveJSON(LABELS, labels);
  store.labels = labels;
}

/** All labels and how sending them went. */
export function labelRows(): LabelRow[] {
  const { labels, sent } = store;
  const rows: LabelRow[] = [];
  const status = (rid: string, rev: string) => {
    const s = sent[rid];
    return !s || s.rev !== rev ? 'pending' : s.st === 'a' ? 'acked' : 'unconf';
  };
  const add = (rid: string, rev: string, rest: Partial<LabelRow>) => {
    const [fight, time] = splitId(rid);
    rows.push({ rid, rev, st: status(rid, rev), log: fight.split('|')[0], t: +time / 1000, ...rest });
  };
  for (const [fight, byTime] of Object.entries(labels)) {
    for (const [time, x] of Object.entries(byTime)) add(`${fight}#${time}`, revision(x), x);
  }
  for (const rid in sent) {
    const [fight, time] = splitId(rid);
    if (!labels[fight]?.[time]) add(rid, 'del', { removed: true });
  }
  return rows;
}

export const wasSent = (r: LabelRow) => !!store.sent[r.rid];

/** A moment nobody marked yet: high, middle and low pressure in turn. Null when there are none left. */
export function nextUnmarked(): number | null {
  const series = pressSeries();
  if (!series) return null;
  const done = Object.keys(fightLabels()).map(Number);
  const open: [time: number, ratio: number][] = [];
  series.r.forEach((ratio, s) => {
    const t = s * 1000;
    if (s < 5 || isNaN(ratio) || done.some(x => Math.abs(x - t) < 5000)) return;
    open.push([t, ratio]);
  });
  if (!open.length) return null;
  open.sort((a, b) => b[1] - a[1]);
  return open[[0, Math.floor(open.length / 2), open.length - 1][done.length % 3]][0];
}

/** Saves all labels as a file and returns how many there are. */
export function exportLabels() {
  const labels = labelRows().map(r => (r.removed ? { ...r, l: null } : r));
  const json = { made: new Date().toISOString(), version: NEWS_VERSION, settings: PRESS, labels };
  download('commander-pressure-labels.json', new Blob([JSON.stringify(json, null, 1)], { type: 'application/json' }));
  return labels.length;
}

const RECEIVER =
  'https://script.google.com/macros/s/AKfycby0bE8lMqDgzgsEV91UPCNMVxnq9ONxpSeEEFw7Q3URvro2-rRGhucS3GwWu5NhaWo8og/exec';

/** Random id of this browser, so two people marking the same moment never replace each other's row. */
function reviewer() {
  let id = readSetting('gw2r_uid', '');
  if (!/^[a-z0-9]{12}$/.test(id)) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    id = Array.from(bytes, x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('');
    saveSetting('gw2r_uid', id);
  }
  return id;
}

/** Sends one batch and returns the ids and revisions the receiver stored. */
async function post(body: object): Promise<Set<string>> {
  const r = await fetch(RECEIVER, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const reply = await r.json().catch(() => null);
  if (!reply || reply.ok !== true || !Array.isArray(reply.stored)) throw new Error('no acknowledgement');
  return new Set(reply.stored);
}

const BATCH = 40;

export async function sendLabels(rows: LabelRow[], name: string, comment: string) {
  const uid = reviewer();
  const sent = readSent();
  let confirmed = 0;
  let error = '';
  const batches = Math.ceil(rows.length / BATCH);
  for (let i = 0; i < batches; i++) {
    const part = rows.slice(i * BATCH, (i + 1) * BATCH);
    try {
      const stored = await post({
        v: 3,
        reviewer: uid,
        settings: PRESS,
        part: [i + 1, batches],
        labels: part.map(({ st, ...r }) => ({
          ...r,
          l: r.l ?? null,
          rid: `${uid}/${r.rid}`,
          local: r.rid,
        })),
        name,
        ver: NEWS_VERSION,
        com: i ? '' : comment,
      });
      for (const r of part) {
        if (!stored.has(`${uid}/${r.rid}:${r.rev}`)) continue;
        sent[r.rid] = { rev: r.rev, st: 'a' };
        confirmed++;
      }
      saveJSON(SENT, sent);
      store.sent = { ...sent };
    } catch (e) {
      error = errorText(e);
    }
  }
  return { confirmed, failed: rows.length - confirmed, error };
}
