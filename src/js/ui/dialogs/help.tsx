// Controls and help.
import { createEffect } from 'solid-js';
import { EMBED } from '../../environment.ts';
import { state } from '../../state.ts';
import { saveSetting } from '../../util/settings.ts';
import { Dialog } from '../components/dialog.tsx';
import { ReportLink } from '../report-link.tsx';

let opened = EMBED;

/** The first log of every visit opens the help, so everyone sees the controls once. */
function openOnFirstLog() {
  createEffect(
    () => state.fight,
    fight => {
      if (!fight || opened || navigator.webdriver) return;
      opened = true;
      setTimeout(() => (state.dialog ??= 'help'), 250);
    },
  );
}

export function Help() {
  openOnFirstLog();
  createEffect(
    () => state.dialog === 'help',
    open => {
      if (open) saveSetting('gw2r_helpseen', '1');
    },
  );
  return (
    <Dialog
      name="help"
      id="help"
      label="Controls and help"
      title="How to use the replay"
      buttons={
        <button
          class="sm"
          title="Every pet, spirit, illusion, elemental, spirit weapon and banner model"
          onClick={() => (state.dialog = 'models')}
        >
          Models
        </button>
      }
    >
      <Controls />
      <p class="note dialog-foot">
        Something wrong or an idea? <ReportLink kind="bug">Report a problem</ReportLink> ·{' '}
        <ReportLink kind="idea">Suggest an idea</ReportLink> (opens GitHub; you see everything before sending). Logs are
        read in your browser and never uploaded. Free fan project by Ranelle · not affiliated with ArenaNet or NCSoft.
      </p>
    </Dialog>
  );
}

function Controls() {
  return (
    <div class="hcols">
      <section>
        <h4>Playback</h4>
        <dl>
          <dt>Space</dt>
          <dd>play / pause</dd>
          <dt>← →</dt>
          <dd>back / forward 5 seconds</dd>
          <dt>, .</dt>
          <dd>step 0.2 seconds back / forward</dd>
          <dt>Timeline</dt>
          <dd>click or drag to jump; amber S-bands are spikes, ticks are downs and deaths</dd>
          <dt>Commander focus</dt>
          <dd>
            "Focus 4×" under the tag = it takes 4× its fair share of enemy damage; purple/red marks on the timeline,
            details in Spikes
          </dd>
          <dt>Spike tour</dt>
          <dd>plays every big spike in a row</dd>
        </dl>
      </section>
      <section>
        <h4>Object labels</h4>
        <dl>
          <dt>Hover / tap</dt>
          <dd>the full name and, for summons, whose it is</dd>
          <dt>Siege</dt>
          <dd>dashed lines show what it hits; hover one for its range</dd>
          <dt>Scoreboard 🐾 ✦ 🌿 ⚙ ⚒</dt>
          <dd>pets, illusions, spirits, other summons and siege alive per side</dd>
          <dt>Models</dt>
          <dd>
            pets, spirits, illusions, elementals, spirit weapons and banners; follow a player to see lines to their
            summons. The Models button up here shows them all
          </dd>
          <dt>STD TAC STR SPB GLD BAN</dt>
          <dd>Battle Standard, Banners of Tactics / Strength, Spirit Banner, Guild Heroes Banner, other banners</dd>
          <dt>CAT TRB BAL AC RAM SG GOL</dt>
          <dd>catapult, trebuchet, ballista, arrow cart, ram, shield generator, golem</dd>
          <dt>RFT BH POR TAB AID</dt>
          <dd>Continuum Rift, Black Hole, portal, tablet, first aid kit</dd>
          <dt>?</dt>
          <dd>an object arcdps did not name</dd>
        </dl>
      </section>
      <section>
        <h4>Fight focus</h4>
        <dl>
          <dt>F or 🎯 Focus</dt>
          <dd>only draw a circle around your squad: smoother big fights</dd>
          <dt>Layers</dt>
          <dd>circle size, or pin it to one spot</dd>
        </dl>
      </section>
      <section>
        <h4>Phone &amp; tablet</h4>
        <dl>
          <dt>☰ Menu</dt>
          <dd>all the buttons from the top bar</dd>
          <dt>Drag</dt>
          <dd>move the map (3D: orbit)</dd>
          <dt>Pinch</dt>
          <dd>zoom; in 3D two fingers also move the camera</dd>
          <dt>Tap a player</dt>
          <dd>their info for a few seconds</dd>
          <dt>Hold a player</dt>
          <dd>the player menu (follow, spotlight, rings…)</dd>
          <dt>Double-tap</dt>
          <dd>zoom in there</dd>
          <dt>Bubbles</dt>
          <dd>tap to open a window, drag to move it</dd>
        </dl>
      </section>
      <section>
        <h4>2D map</h4>
        <dl>
          <dt>Drag</dt>
          <dd>move the map (left or right mouse button)</dd>
          <dt>Wheel</dt>
          <dd>zoom at the mouse</dd>
          <dt>Double-click</dt>
          <dd>zoom in on that spot</dd>
          <dt>Minimap</dt>
          <dd>click or drag to jump the camera</dd>
        </dl>
      </section>
      <section>
        <h4>Players (map and list)</h4>
        <dl>
          <dt>Click</dt>
          <dd>follow them: skill bar, hits and camera</dd>
          <dt>Click again</dt>
          <dd>in the list: stop following (or Unfollow on the skill bar)</dd>
          <dt>Shift+click / Ctrl+click</dt>
          <dd>spotlight: add or remove them, others fade</dd>
          <dt>Right-click</dt>
          <dd>
            player menu: jump to their next down / death / kill, what hit them, spotlight their party or side, their
            path, range rings, notes
          </dd>
          <dt>Hover</dt>
          <dd>name, class, health, buffs; objects under them too</dd>
          <dt>Enter</dt>
          <dd>in the list: same as click</dd>
        </dl>
      </section>
      <section>
        <h4>3D view</h4>
        <dl>
          <dt>Drag</dt>
          <dd>orbit</dd>
          <dt>Right-drag / Shift+drag</dt>
          <dd>pan</dd>
          <dt>Wheel</dt>
          <dd>zoom</dd>
          <dt>Double-click</dt>
          <dd>focus that spot</dd>
          <dt>W A S D</dt>
          <dd>move</dd>
          <dt>Q E</dt>
          <dd>turn</dd>
          <dt>Alt+click</dt>
          <dd>hide an object and its copies (Layers → Show hidden objects)</dd>
          <dt>Slice</dt>
          <dd>Layers → Slice: cut keeps open by height or from the camera side; [ ] move the cut</dd>
        </dl>
      </section>
      <section>
        <h4>Fights &amp; sharing</h4>
        <dl>
          <dt>Open log</dt>
          <dd>pick one or several logs (or drop them on the page)</dd>
          <dt>◀ Fights ▶</dt>
          <dd>all fights of the evening; Page Up / Page Down switch</dd>
          <dt>Log folder</dt>
          <dd>browse your arcdps folder; filter by date and “Add shown to evening”</dd>
          <dt>Share replay</dt>
          <dd>one HTML file with this fight inside, for friends</dd>
          <dt>Save evening</dt>
          <dd>one file with every fight in the list</dd>
          <dt>Newest</dt>
          <dd>opens your latest log (remembers the arcdps folder; Shift+click to change it)</dd>
          <dt>Evening summary</dt>
          <dd>in the Fights list: totals per side and per player for the night</dd>
        </dl>
      </section>
      <section>
        <h4>Reading the screen</h4>
        <dl>
          <dt>Scoreboard</dt>
          <dd>downs and kills each side caused so far; “Not in this log” = fights between the other sides</dd>
          <dt>Kill feed</dt>
          <dd>latest downs and kills; click one to jump there</dd>
          <dt>▼ ✖ on map</dt>
          <dd>a down / a kill, ringed in the colour of the side that did it</dd>
          <dt>Red ring −19k</dt>
          <dd>player taking a spike (damage in the last 2 s)</dd>
          <dt>Squad frames</dt>
          <dd>health, white = barrier, yellow pip = stability, blue pip = aegis, ◆ = commander</dd>
          <dt>Shapes</dt>
          <dd>circle = your side, square = enemy, thick ring = your squad</dd>
        </dl>
      </section>
      <section>
        <h4>Screen</h4>
        <dl>
          <dt>U</dt>
          <dd>hide / show the whole interface</dd>
          <dt>Layers</dt>
          <dd>turn every overlay on or off; Clean / Standard / Everything presets</dd>
          <dt>Panel / Minimap</dt>
          <dd>show or hide them</dd>
          <dt>×</dt>
          <dd>on the scoreboard and squad frames hides them</dd>
          <dt>Esc</dt>
          <dd>close the open menu or pop-up</dd>
          <dt>H or ?</dt>
          <dd>this help</dd>
        </dl>
      </section>
    </div>
  );
}
