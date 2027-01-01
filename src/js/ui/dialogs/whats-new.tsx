// What's new, shown once per update to people who have used the page before.
import { onSettled } from 'solid-js';
import { NEWS_VERSION } from '../../constants.ts';
import { EMBED, query } from '../../environment.ts';
import { state } from '../../state.ts';
import { readSetting, saveSetting } from '../../util/settings.ts';
import { Dialog } from '../components/dialog.tsx';
import { WipBadge } from '../components/wip-badge.tsx';

const SEEN = 'gw2r_wn';

function usedBefore() {
  try {
    return Object.keys(localStorage).some(k => k.startsWith('gw2r_') && k !== SEEN);
  } catch {
    return false;
  }
}

// before this visit saves anything
const returning = usedBefore();

export function WhatsNew() {
  onSettled(() => {
    const timer = setTimeout(() => {
      if (state.dialog) return;
      const seen = readSetting(SEEN, '');
      saveSetting(SEEN, NEWS_VERSION);
      if (seen !== NEWS_VERSION && returning && !EMBED && !query.has('nonew')) state.dialog = 'news';
    }, 700);
    return () => clearTimeout(timer);
  });
  return (
    <Dialog name="news" id="wnew" label="What's new" title="What's new" close="Got it">
      <News />
      <p class="note dialog-foot">Shown once per update. Press ? any time for all controls.</p>
    </Dialog>
  );
}

function News() {
  return (
    <ul class="wnl">
      <li>
        <b>Edge of the Mists in 3D:</b> arcdps logs the same height for everyone on this map, so players floated far
        above the ground. The replay now spots that and stands everyone (and their skills and projectiles) on the 3D
        ground.
      </li>
      <li>
        <b>Facing:</b> every player shows an arrow for where their body points, and the selected player gets a vision
        cone (2D and 3D). Change it in Layers → Facing. arcdps logs the body direction, not the camera or target.
      </li>
      <li>
        <b>Summons disappear on time:</b> banners, rifts, tablets and pets vanish when the log stops seeing them, and
        dead illusions and spirits no longer stay in 3D.
      </li>
      <li>
        <b>Commander pressure (Layers → Commander pressure)</b>
        <WipBadge />
        <b>:</b> for the last 5 seconds, how many strikes the tag took compared with squadmates standing just as close
        to the same enemies, plus how many skills and missiles were aimed at them. Only your own squad's tag counts; to
        check anyone else, right-click them → "Set as commander". When it's on, the tag gets a "Tag under pressure" pill
        and the timeline gets marks (alert level in Layers). <b>Help tune it:</b> in the Spikes tab, use "Next moment",
        mark each clip Focused / Not focused, then press "Send labels". It goes straight to Ranelle; "Export" still
        saves a file if you prefer.
      </li>
      <li>
        <b>More skills on the skill bar:</b> the replay now reads cast animations from the log, so shouts, banners,
        stances, mantras and other skills that don't hit anyone show up too.
      </li>
      <li>
        <b>Sharper map up close:</b> zoom in on the 2D map and buildings, walls, rocks and trees are drawn crisply.
      </li>
      <li>
        <b>Phones and tablets:</b> pinch to zoom, tap a player for info, hold for the player menu, ☰ Menu for the
        buttons.
      </li>
      <li>
        <b>Commander focus:</b> see when the enemy goes for your tag: a live "Focus 4×" under the commander, marks on
        the timeline, a new timeline graph, and a summary in the Spikes tab.
      </li>
      <li>
        <b>Summons in the scoreboard:</b> each side shows how many pets 🐾, illusions ✦, spirits 🌿, other summons ⚙ and
        siege ⚒ it has alive. Siege draws dashed lines to what it hits (hover one for its range), and summons leave a
        little puff when they die.
      </li>
      <li>
        <b>Pets, summons and banners as models:</b> every ranger pet, ranger spirit, mesmer clone and phantasm,
        elemental, guardian spirit weapon and banner now has its own little model in 2D and 3D. Hover one to see whose
        it is; follow a player to link their summons to them. Layers → Pets, summons &amp; banners.
      </li>
      <li>
        <b>Skill bar:</b> Firebrand tomes and Druid Celestial Avatar now show their own five skills while they're in
        use. Skill names always come in English.
      </li>
      <li>
        <b>Movement trails</b> are off by default now (Layers to turn them on). Objects on the ground have clearer
        labels; hover or tap them for the full name.
      </li>
      <li>
        <b>Fight focus (🎯 or F):</b> only the area around your squad is drawn, so big fights play smoother. Size and a
        pinned spot are in Layers.
      </li>
      <li>
        <b>Commander ring:</b> a dashed ring around the tag shows how many of the squad are on tag.
      </li>
      <li>
        <b>Big fights run smoother:</b> if playback stutters, the replay draws a little simpler by itself.
      </li>
      <li>
        <b>Movable windows:</b> drag the scoreboard, squad frames, kill feed and the rest; × turns a window into a small
        bubble.
      </li>
      <li>
        <b>Report a problem</b> and <b>Suggest an idea</b> links in the help (?).
      </li>
    </ul>
  );
}
