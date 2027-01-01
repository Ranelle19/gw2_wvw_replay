// Drag and drop of log files.
import { addToEvening } from './evening.js';
import { state } from '../state.js';
import { EMBED } from '../ui/environment.js';
import { $ } from '../util/dom.js';

const drop = $('#drop');

export function initDrop() {
  addEventListener('dragover', e => {
    if (EMBED) return;
    e.preventDefault();
    drop.style.display = 'grid';
    drop.classList.add('over');
  });
  addEventListener('dragleave', e => {
    if (!EMBED && !e.relatedTarget) {
      drop.classList.remove('over');
      if (state.fight) drop.style.display = 'none';
    }
  });
  addEventListener('drop', e => {
    if (EMBED) return;
    e.preventDefault();
    drop.classList.remove('over');
    const F = [...e.dataTransfer.files];
    if (F.length) addToEvening(F, F.length > 1 ? 'first' : 'last');
    else if (state.fight) drop.style.display = 'none';
  });
  $('#openNew').onclick = () => {
    drop.style.display = 'grid';
  };
}
