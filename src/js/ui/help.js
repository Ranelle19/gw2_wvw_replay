// Help dialog.
import { reportURL } from './report.js';
import { $ } from '../util/dom.js';

export const helpOpen = on => {
  if (on) {
    $('#repBug').href = reportURL('bug');
    $('#repIdea').href = reportURL('idea');
  }
  $('#help').hidden = !on;
  if (on) {
    try {
      localStorage.setItem('gw2r_helpseen', '1');
    } catch (e) {}
  }
};

export function initHelp() {
  $('#helpBtn').onclick = () => helpOpen(true);
  $('#repStart').addEventListener('pointerdown', () => ($('#repStart').href = reportURL('bug')));
  $('#repStart').href = reportURL('bug');
  $('#helpClose').onclick = () => helpOpen(false);
  $('#help').addEventListener('click', e => {
    if (e.target.id === 'help') helpOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'h' || e.key === 'H' || e.key === '?') {
      helpOpen($('#help').hidden);
      e.preventDefault();
    } else if (e.key === 'Escape' && !$('#help').hidden) {
      helpOpen(false);
      e.preventDefault();
    }
  });
}
