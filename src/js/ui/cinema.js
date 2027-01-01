// Hides the whole interface.
import { draw } from '../render/draw.js';
import { alertBox } from './alert.js';
import { $ } from '../util/dom.js';

function setCinema(on) {
  document.body.classList.toggle('cinema', on);
  if (on) alertBox('Interface hidden · press U to bring it back');
  draw();
}

export function initCinema() {
  $('#cinemaBtn').onclick = () => {
    $('#layers').open = false;
    setCinema(true);
  };
  document.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'u' || e.key === 'U') {
      setCinema(!document.body.classList.contains('cinema'));
      e.preventDefault();
    }
  });
}
