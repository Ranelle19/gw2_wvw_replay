// Live tab: the followed player, the skill feed, objectives and enemies.
import type { Fight } from '../../types.ts';
import { Enemies } from './enemies.tsx';
import { Objectives } from './objectives.tsx';
import { SelectedPlayer } from './selected-player.tsx';
import { SkillFeed } from './skill-feed.tsx';
import { MapNotes } from './map-notes.tsx';

export function LiveTab(props: { fight: Fight }) {
  return (
    <div id="live">
      <SelectedPlayer fight={props.fight} />
      <SkillFeed fight={props.fight} />
      <Objectives fight={props.fight} />
      <Enemies />
      <MapNotes />
    </div>
  );
}
