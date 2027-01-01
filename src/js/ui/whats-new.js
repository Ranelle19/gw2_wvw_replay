// What's new dialog.
import { $ } from '../util/dom.js';

export const WNVER = '2026-12-13';

let WNUSED = false;

try {
  WNUSED = Object.keys(localStorage).some(k => k.startsWith('gw2r_') && k !== 'gw2r_wn');
} catch (e) {}

function whatsNew() {
  try {
    const seen = localStorage.getItem('gw2r_wn');
    const used = WNUSED;
    localStorage.setItem('gw2r_wn', WNVER);
    if (
      seen === WNVER ||
      !used ||
      new URLSearchParams(location.search).has('nonew') ||
      new URLSearchParams(location.search).has('embed')
    ) {
      return;
    }
    $('#wnew').hidden = false;
  } catch (e) {}
}

export function initWhatsNew() {
  $('#wnClose').onclick = () => ($('#wnew').hidden = true);
  $('#wnew').addEventListener('click', e => {
    if (e.target.id === 'wnew') $('#wnew').hidden = true;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#wnew').hidden) {
      $('#wnew').hidden = true;
      e.preventDefault();
    }
  });
  setTimeout(whatsNew, 700);
}
