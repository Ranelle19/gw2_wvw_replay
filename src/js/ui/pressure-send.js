// Sends pressure labels to the form run by Ranelle.
import { PRESS } from '../fight/pressure.js';
import { drawn } from '../state.js';
import { alertBox } from './alert.js';
import { plabAll, renderPress } from './pressure-panel.js';
import { WNVER } from './whats-new.js';
import { $, esc, readSetting, saveSetting } from '../util/dom.js';

const PFORM = {
  ack: 'https://script.google.com/macros/s/AKfycby0bE8lMqDgzgsEV91UPCNMVxnq9ONxpSeEEFw7Q3URvro2-rRGhucS3GwWu5NhaWo8og/exec',
  url: 'https://docs.google.com/forms/d/e/1FAIpQLScX-fXtGL5UFHHBd21PYJrv6bKOiHeOFTNuCGVeb4oUp48Z6A/formResponse',
  labels: 'entry.482532885',
  name: 'entry.642298009',
  ver: 'entry.1236910803',
  com: 'entry.1536002850',
};

// every mark has a stable record id (fight + time) and a revision (hash of the call and its numbers); a changed mark gets a new revision under the same id
function plabRev(x) {
  const s = JSON.stringify([x.l, x.m]);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

// delivery record per id: {rev, st}; st 'u' = sent but the receiver could not confirm it, 'a' = receiver confirmed this revision
function plabSent() {
  try {
    const v = JSON.parse(localStorage.getItem('gw2r_plab_sent2') || 'null');
    if (v && typeof v === 'object') return v;
  } catch (e) {}
  const o = {};
  try {
    const A = plabAll();
    for (const id of JSON.parse(localStorage.getItem('gw2r_plab_sent') || '[]')) {
      const i = id.lastIndexOf('#');
      const x = A[id.slice(0, i)] && A[id.slice(0, i)][id.slice(i + 1)];
      if (x) o[id] = { rev: plabRev(x), st: 'u' };
    }
  } catch (e) {}
  return o;
}

// random per-browser reviewer id, so two testers marking the same moment never replace each other's row
function plabUid() {
  let u = readSetting('gw2r_uid', '');
  if (!/^[a-z0-9]{12}$/.test(u)) {
    const a = new Uint8Array(12);
    crypto && crypto.getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => (a[i] = Math.random() * 256));
    u = [...a].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('');
    saveSetting('gw2r_uid', u);
  }
  return u;
}

function plabSentSave(S) {
  saveSetting('gw2r_plab_sent2', JSON.stringify(S));
}

// mode: 'all' | 'pending' (never sent, or changed since) | 'unconf' (sent, not confirmed) | 'acked'
export function plabRows(mode) {
  if (mode === true) mode = 'pending';
  if (mode === false) mode = 'all';
  const A = plabAll();
  const S = plabSent();
  const rows = [];
  for (const k in A) {
    for (const t in A[k]) {
      const x = A[k][t];
      const rid = k + '#' + t;
      const rev = plabRev(x);
      const s = S[rid];
      const st = !s || s.rev !== rev ? 'pending' : s.st === 'a' ? 'acked' : 'unconf';
      if (mode !== 'all' && mode !== st) continue;
      rows.push({ rid, rev, st, log: k.split('|')[0], t: +t / 1000, ...x });
    }
  }
  // a mark removed after it was sent becomes a removal record under the same id, so the receiver can drop it
  for (const rid in S) {
    const i = rid.lastIndexOf('#');
    const k = rid.slice(0, i);
    const t = rid.slice(i + 1);
    if (A[k] && A[k][t]) continue;
    const s = S[rid];
    const st = s.rev !== 'del' ? 'pending' : s.st === 'a' ? 'acked' : 'unconf';
    if (mode !== 'all' && mode !== st) continue;
    rows.push({ rid, rev: 'del', st, log: k.split('|')[0], t: +t / 1000, l: null, removed: true });
  }
  return rows;
}

export function pressSendOpen() {
  const pend = plabRows('pending');
  const unc = plabRows('unconf').filter(r => !r.removed);
  const ack = plabRows('acked').filter(r => !r.removed);
  const rem = pend.filter(r => r.removed).length;
  const chg = pend.filter(r => plabSent()[r.rid] && !r.removed).length;
  const all = [...pend, ...unc];
  const cmds = [...new Set(all.filter(r => r.cmd).map(r => r.cmd))];
  const s = n => (n === 1 ? '' : 's');
  $('#psInfo').innerHTML =
    (pend.length
      ? `<b>${pend.length}</b> marked moment${s(pend.length)} ready to send${chg || rem ? ` (${[chg ? `${chg} changed` : '', rem ? `${rem} removed` : ''].filter(Boolean).join(', ')} since you sent ${chg + rem === 1 ? 'it' : 'them'})` : ''}.`
      : `No new or changed marks.`) +
    (unc.length
      ? `<br><label style="display:flex;gap:6px;align-items:flex-start;margin-top:6px"><input type="checkbox" id="psUnc" ${pend.length ? '' : 'checked'}> <span>Also send again the <b>${unc.length}</b> sent before but <b>not confirmed</b> (from an older version or a failed reply). Sending again is safe: the newest copy of each moment replaces the older one.</span></label>`
      : '') +
    (ack.length ? `<br>${ack.length} confirmed as received.` : '') +
    (all.length
      ? `<br><span style="opacity:.85">Each one holds: the log file name, the time, your call (focused / not / unsure), the commander's character name (${cmds.slice(0, 3).map(esc).join(', ')}${cmds.length > 3 ? '…' : ''}) and the pressure numbers from the card.</span>`
      : '');
  const upd = () => {
    $('#psGo').disabled = !(pend.length || ($('#psUnc') && $('#psUnc').checked));
  };
  if ($('#psUnc')) $('#psUnc').onchange = upd;
  upd();
  $('#psName').value = readSetting('gw2r_pname', '');
  $('#psend').hidden = false;
}

// one batch: with an acknowledging receiver (PFORM.ack) the reply must list the ids and revisions it stored; Google Forms (no-cors) gives no readable reply
async function pressPost(payload, name, com) {
  if (PFORM.ack) {
    const r = await fetch(PFORM.ack, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, name, ver: WNVER, com }),
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json().catch(() => null);
    if (!j || j.ok !== true || !Array.isArray(j.stored)) throw new Error('no acknowledgement');
    return { ack: new Set(j.stored) };
  }
  const b = new URLSearchParams();
  b.set(PFORM.labels, JSON.stringify(payload));
  b.set(PFORM.name, name);
  b.set(PFORM.ver, WNVER);
  b.set(PFORM.com, com);
  await fetch(PFORM.url, { method: 'POST', mode: 'no-cors', body: b });
  return { ack: null };
}

async function pressSend() {
  const rows = [...plabRows('pending'), ...($('#psUnc') && $('#psUnc').checked ? plabRows('unconf') : [])];
  if (!rows.length) return;
  const name = $('#psName').value.trim().slice(0, 60);
  saveSetting('gw2r_pname', name);
  $('#psGo').disabled = true;
  $('#psGo').textContent = 'Sending…';
  let acked = 0;
  let unconf = 0;
  let failed = 0;
  let err = '';
  const S = plabSent();
  const nb = Math.ceil(rows.length / 40);
  for (let i = 0; i < rows.length; i += 40) {
    const part = rows.slice(i, i + 40);
    const uid = plabUid();
    const key = r => uid + '/' + r.rid;
    try {
      const res = await pressPost(
        {
          v: 3,
          reviewer: uid,
          settings: PRESS,
          part: [i / 40 + 1, nb],
          labels: part.map(({ st, ...r }) => ({ ...r, rid: key(r), local: r.rid })),
        },
        name,
        i ? '' : $('#psCom').value.trim(),
      );
      for (const r of part) {
        if (res.ack) {
          if (res.ack.has(key(r) + ':' + r.rev)) {
            S[r.rid] = { rev: r.rev, st: 'a' };
            acked++;
          } else failed++;
        } else {
          S[r.rid] = { rev: r.rev, st: 'u' };
          unconf++;
        }
      }
      plabSentSave(S);
    } catch (e) {
      failed += part.length;
      err = String(e.message || e);
    }
  }
  $('#psGo').textContent = 'Send';
  drawn.pressure = -1;
  renderPress();
  const s = n => (n === 1 ? '' : 's');
  if (!failed) {
    $('#psend').hidden = true;
    $('#psCom').value = '';
    alertBox(
      acked
        ? `Sent and confirmed ${acked} marked moment${s(acked)}. Thank you!`
        : `Sent ${unconf} marked moment${s(unconf)}. Google Forms can't confirm delivery, so they stay listed as "not confirmed" (sending again is safe). Thank you!`,
    );
  } else {
    pressSendOpen();
    alertBox(
      `${failed} marked moment${s(failed)} could not be sent${err ? ` (${err})` : ''}. They are still saved here: try again later, or use Export.`,
    );
  }
}

export function initPressureSend() {
  $('#psX').onclick = () => ($('#psend').hidden = true);
  $('#psGo').onclick = pressSend;
  $('#psend').addEventListener('click', e => {
    if (e.target.id === 'psend') $('#psend').hidden = true;
  });
}
