// Opens a log or replay file.
import { readReplay } from '../core/replay-file.js';
import { prep } from '../fight/fight.js';
import { flipRaw } from '../fight/flip.js';
import { loadClassIcons, loadSkills } from '../fight/skills.js';
import { renderEve } from './evening.js';
import { loadMap } from '../map/map-info.js';
import { loadRealBld } from '../map/real-map.js';
import { fit } from '../render/camera2d.js';
import { fig } from '../render/canvas.js';
import { draw } from '../render/draw.js';
import { SPOT, renderSpot } from '../render/spotlight.js';
import { c3 } from '../render3d/camera3d.js';
import { GL } from '../render3d/gl.js';
import { drawn, state } from '../state.js';
import { loadNotes } from '../ui/notes-tab.js';
import { showErr } from '../ui/report.js';
import { setup } from '../ui/setup.js';
import { renderTab } from '../ui/tabs.js';
import { winDecorate } from '../ui/windows.js';
import { $ } from '../util/dom.js';

export async function openFile(f, entry) {
  $('#err').textContent = '';
  $('#status').textContent = 'Reading ' + f.name + '…';
  let nd;
  let raw;
  try {
    state.playing = false;
    $('#play').textContent = '▶ Play';
    const ab = await f.arrayBuffer();
    raw = ab.slice(0);
    $('#status').textContent = 'Loading ' + f.name + '…';
    await new Promise(r => setTimeout(r, 20));
    nd = await readReplay(ab);
    nd.file = nd.file || f.name;
    if (!nd.agents.some(a => a.p)) throw new Error('No player positions in this log');
  } catch (e) {
    showErr(
      'Could not read ' +
        f.name +
        ': ' +
        (e.message || e) +
        (state.fight ? ' · the fight that was open stays open.' : ''),
    );
    $('#status').textContent = '';
    return false;
  }
  try {
    const gen = ++state.loadId;
    state.fight = nd;
    state.lastLog = { name: f.name, ab: raw };
    state.compare = null;
    SPOT.clear();
    renderSpot();
    c3.init = false;
    state.view3d = false;
    $('#v3').setAttribute('aria-pressed', 'false');
    $('#gl').hidden = true;
    fig.classList.remove('d3');
    GL.imported = null;
    GL.tex = null;
    GL.texState = 'none';
    GL.texSrc = null;
    state.tour = null;
    state.manualCommander = null;
    state.agents = state.fight.agents;
    state.selected = null;
    state.time = 0;
    state.map = null;
    state.objectives = [];
    state.flipped = true;
    flipRaw(state.fight);
    state.skills = {};
    drawn.roster = drawn.feed = '';
    prep();
    setup();
    winDecorate();
    loadNotes();
    state.tab = 'live';
    renderTab();
    $('#drop').style.display = 'none';
    $('#browser').hidden = true;
    state.time = state.fight.t0 = Math.max(0, Math.min(...state.players.map(a => a.tr[0][0])));
    fit();
    draw();
    loadMap(state.fight.mapid, gen);
    loadSkills();
    loadClassIcons();
    loadRealBld(state.fight.mapid, gen);
    state.openFight = entry || state.evening.find(x => x.name === f.name && x.ab.byteLength === raw.byteLength) || null;
    renderEve();
    $('#status').textContent = '';
    return true;
  } catch (e) {
    showErr('Could not show this log: ' + (e.message || e));
    $('#status').textContent = '';
    return false;
  }
}

export async function readLog(f) {
  const Dx = await readReplay(await f.arrayBuffer());
  Dx.file = f.name;
  return Dx;
}
