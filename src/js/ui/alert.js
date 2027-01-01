// Short messages at the top of the map.
import { $ } from '../util/dom.js';

export function alertBox(msg) {
  $('#toast').textContent = msg;
  $('#toast').hidden = false;
  clearTimeout(alertBox.t);
  alertBox.t = setTimeout(() => ($('#toast').hidden = true), 5000);
}
