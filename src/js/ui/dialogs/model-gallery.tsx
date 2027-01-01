// Gallery of every model the replay draws.
import { For, onSettled } from 'solid-js';
import { COLORS } from '../../constants.ts';
import { BANNERS } from '../../models/banners.ts';
import { mdDraw, mdHeight, mdKind } from '../../models/index.ts';
import { PETS } from '../../models/pets.ts';
import { SPIRITS } from '../../models/spirits.ts';
import { context2d } from '../../render/canvas.ts';
import { Dialog } from '../components/dialog.tsx';

const SIZE = 208;

const title = (name: string) =>
  name.replace(/\b\w+/g, (w, i) => (i && /^(of|the)$/.test(w) ? w : w[0].toUpperCase() + w.slice(1)));

const GROUPS: [title: string, names: string[]][] = [
  [
    'Banners',
    Object.keys(BANNERS)
      .filter(k => k !== 'banner')
      .map(title),
  ],
  ['Ranger spirits', [...Object.keys(SPIRITS).map(title), 'Spirit of Nature']],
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
  ['Ranger pets', Object.keys(PETS).map(k => 'Juvenile ' + title(k))],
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
  ['WvW siege', ['Catapult', 'Trebuchet', 'Arrow Cart', 'Ballista', 'Flame Ram', 'Siege Golem', 'Shield Generator']],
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

export function ModelGallery() {
  return (
    <Dialog name="models" id="mdgal" label="All models" title="Models">
      <p class="note dialog-intro">
        Every pet, summon and banner the replay draws. The ring under each one is the owner's side; in the replay you
        can hover one to see whose it is.
      </p>
      <Models />
    </Dialog>
  );
}

function Models() {
  const pictures = new Map<string, HTMLCanvasElement>();
  onSettled(() => {
    const start = performance.now();
    let request = 0;
    const frame = (now: number) => {
      for (const [name, canvas] of pictures) {
        const { top, bottom } = canvas.getBoundingClientRect();
        if (bottom > 0 && top < innerHeight) drawModel(canvas, name, (now - start) / 1000);
      }
      request = requestAnimationFrame(frame);
    };
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  });
  return (
    <div id="mdBody">
      <For each={GROUPS}>
        {([group, names]) => (
          <>
            <h4>
              {group} ({names.length})
            </h4>
            <div class="mg">
              <For each={names}>
                {name => (
                  <div class="mc">
                    <canvas ref={el => pictures.set(name, el)} width={SIZE} height={SIZE} />
                    <div>{name}</div>
                  </div>
                )}
              </For>
            </div>
          </>
        )}
      </For>
    </div>
  );
}

function drawModel(canvas: HTMLCanvasElement, name: string, seconds: number) {
  const g = context2d(canvas);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, SIZE, SIZE);
  const scale = Math.min(1.5, 165 / mdHeight(mdKind(name), name));
  g.setTransform(scale, 0, 0, scale, SIZE / 2, 186);
  g.beginPath();
  g.ellipse(0, 0, 30, 8, 0, 0, 7);
  g.fillStyle = COLORS.us + '33';
  g.fill();
  g.lineWidth = (2 / scale) * 1.4;
  g.strokeStyle = COLORS.us;
  g.stroke();
  mdDraw(g, name, seconds, { prof: 'Mesmer', weapon: 'sword' });
}
