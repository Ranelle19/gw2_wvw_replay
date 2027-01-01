// Gallery of all summon models.
import { COLORS } from '../constants.js';
import { BANNERS } from '../models/banners.js';
import { mdDraw, mdHeight, mdKind } from '../models/index.js';
import { PETS } from '../models/pets.js';
import { SPIRITS } from '../models/spirits.js';
import { helpOpen } from './help.js';
import { $ } from '../util/dom.js';

// gallery of every model (help → Models, Layers → See all models)
const MDGAL = { cells: null, raf: 0 };

function mdGallery(on) {
  const el = $('#mdgal');
  el.hidden = !on;
  cancelAnimationFrame(MDGAL.raf);
  if (!on) return;
  if (!MDGAL.cells) {
    const cap = t => t.replace(/\b\w+/g, (w, i) => (i && /^(of|the)$/.test(w) ? w : w[0].toUpperCase() + w.slice(1)));
    const groups = [
      [
        'Banners',
        Object.keys(BANNERS)
          .filter(k => k !== 'banner')
          .map(cap),
      ],
      ['Ranger spirits', [...Object.keys(SPIRITS).map(cap), 'Spirit of Nature']],
      ['Guardian spirit weapons', ['Sword of Justice', 'Hammer of Wisdom', 'Bow of Truth', 'Shield of the Avenger']],
      [
        'Elementals',
        [
          'Fire Elemental',
          'Air Elemental',
          'Water Elemental',
          'Earth Elemental',
          'Ice Elemental',
          'Lesser Fire Elemental',
          'Lesser Air Elemental',
        ],
      ],
      [
        'Mesmer illusions',
        [
          'Clone',
          'Illusionary Berserker',
          'Illusionary Swordsman',
          'Illusionary Duelist',
          'Illusionary Warden',
          'Illusionary Disenchanter',
          'Illusionary Defender',
          'Illusionary Lancer',
          'Illusionary Sharpshooter',
          'Illusionary Avenger',
          'Illusionary Mage',
        ],
      ],
      ['Ranger pets', Object.keys(PETS).map(k => 'Juvenile ' + cap(k))],
      [
        'Engineer turrets, gyros and mech',
        [
          'Rifle Turret',
          'Flame Turret',
          'Rocket Turret',
          'Net Turret',
          'Thumper Turret',
          'Healing Turret',
          'Function Gyro',
          'Bulwark Gyro',
          'Medic Gyro',
          'Blast Gyro',
          'Shredder Gyro',
          'Sneak Gyro',
          'Purge Gyro',
          'Jade Mech',
        ],
      ],
      [
        'WvW siege',
        ['Catapult', 'Trebuchet', 'Arrow Cart', 'Ballista', 'Flame Ram', 'Siege Golem', 'Shield Generator'],
      ],
      [
        'Other summons and objects',
        [
          'Supply Crate',
          'First Aid Kit',
          'Tasting Platter',
          'Hound of Balthazar',
          'Black Hole',
          'Portal',
          'Tablet',
          'Continuum Rift',
          'Flesh Golem',
          'Bone Fiend',
          'Shadow Fiend',
          'Blood Fiend',
          'Bone Minion',
          'Flesh Wurm',
        ],
      ],
    ];
    const body = $('#mdBody');
    body.innerHTML = '';
    MDGAL.cells = [];
    for (const [title, names] of groups) {
      const h = document.createElement('h4');
      h.textContent = `${title} (${names.length})`;
      const gr = document.createElement('div');
      gr.className = 'mg';
      body.append(h, gr);
      for (const n of names) {
        const c = document.createElement('div');
        c.className = 'mc';
        const cv = document.createElement('canvas');
        cv.width = 208;
        cv.height = 208;
        const d = document.createElement('div');
        d.textContent = n;
        c.append(cv, d);
        gr.append(c);
        MDGAL.cells.push([cv, n]);
      }
    }
  }
  const t0 = performance.now();
  const ring = COLORS.us || '#4aa3ff';
  const frame = now => {
    if ($('#mdgal').hidden) return;
    const t = (now - t0) / 1000;
    const box = $('#mdgal .hbox').getBoundingClientRect();
    for (const [cv, n] of MDGAL.cells) {
      const r = cv.getBoundingClientRect();
      if (r.bottom < box.top || r.top > box.bottom) continue;
      const g = cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, 208, 208);
      const k = mdKind(n);
      const sc = Math.min(1.5, 165 / mdHeight(k, n));
      g.setTransform(sc, 0, 0, sc, 104, 186);
      g.beginPath();
      g.ellipse(0, 0, 30, 8, 0, 0, 7);
      g.fillStyle = ring + '33';
      g.fill();
      g.lineWidth = (2 / sc) * 1.4;
      g.strokeStyle = ring;
      g.stroke();
      try {
        mdDraw(g, n, t, { prof: 'Mesmer', weapon: 'sword' });
      } catch (e) {}
    }
    MDGAL.raf = requestAnimationFrame(frame);
  };
  MDGAL.raf = requestAnimationFrame(frame);
}

export function initModelGallery() {
  $('#mdOpenH').onclick = () => {
    helpOpen(false);
    mdGallery(true);
  };
  $('#mdOpenL').onclick = () => {
    $('#layers').open = false;
    mdGallery(true);
  };
  $('#mdClose').onclick = () => mdGallery(false);
  $('#mdgal').addEventListener('click', e => {
    if (e.target.id === 'mdgal') mdGallery(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#mdgal').hidden) {
      mdGallery(false);
      e.preventDefault();
    }
  });
}
