// Live tab: the followed player, the skill feed, objectives and enemies.
import { Show } from 'solid-js';
import { render } from '@solidjs/web';
import { state } from '../../state.js';
import { $ } from '../../util/dom.js';
import { Enemies } from './enemies.tsx';
import { Objectives } from './objectives.tsx';
import { SelectedPlayer } from './selected-player.tsx';
import { SkillFeed } from './skill-feed.tsx';

function LiveTab() {
  // keyed: each fight gets new components, so they can treat the parsed log as fixed
  return (
    <Show when={state.fight} keyed>
      {fight => (
        <>
          <SelectedPlayer fight={fight} />
          <SkillFeed fight={fight} />
          <Objectives fight={fight} />
          <Enemies />
        </>
      )}
    </Show>
  );
}

export function initLiveTab() {
  render(() => <LiveTab />, $('#live'));
}
