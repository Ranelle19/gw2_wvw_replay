// Error messages and prefilled GitHub issues. Nothing is sent until the person submits it on GitHub.
import { mapLabel } from '../map/map-info.js';
import { state } from '../state.js';
import { alertBox } from './alert.js';
import { SLIM } from './environment.js';
import { $, esc } from '../util/dom.js';
import { fmt } from '../util/format.js';

const APPVER = '2026-12-08';

const REPO = 'https://github.com/Ranelle19/gw2_wvw_replay';

export function reportURL(kind, extra) {
  const bug = kind !== 'idea';
  const L = bug
    ? ['**What happened?**', '', '', '**What did you expect?**', '', '', '---']
    : ['**Your idea**', '', '', '---'];
  L.push(
    'Version: ' + APPVER,
    'Opened from: ' + (location.protocol === 'file:' ? 'file on disk' : location.host + location.pathname),
    'Browser: ' + navigator.userAgent,
  );
  if (state.fight) {
    L.push(
      `Log: ${state.fight.file} · ${mapLabel(state.fight.mapid)} (map ${state.fight.mapid}) · ${fmt(state.fight.dur)} · ${state.players.length} players`,
      `View: ${state.view3d ? '3D' : '2D'} at ${fmt(state.time)}` +
        (state.evening.length > 1
          ? ` · fight ${Math.max(1, state.evening.indexOf(state.openFight) + 1)} of ${state.evening.length}`
          : ''),
    );
  } else L.push('Log: none open');
  if (extra) L.push('Message: ' + extra);
  return (
    REPO +
    '/issues/new?title=' +
    encodeURIComponent(bug ? '[Bug] ' : '[Idea] ') +
    '&body=' +
    encodeURIComponent(L.join('\n'))
  );
}

const reportA = (txt, kind, extra) =>
  `<a href="${esc(reportURL(kind, extra))}" target="_blank" rel="noopener">${txt}</a>`;

export function showErr(msg) {
  $('#err').innerHTML = esc(msg) + (SLIM ? '' : ' · ' + reportA('Report a problem', 'bug', msg));
  if (state.fight) alertBox(msg);
}
