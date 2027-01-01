import { Match, Switch } from 'solid-js';
import { chapterLabel } from '../../fight/skills.ts';
import { state } from '../../state.ts';

export function SkillIcon(props: { id: number }) {
  const skill = () => state.skills[props.id];
  return (
    <Switch fallback={<span class="ph" />}>
      <Match when={skill()?.fake}>
        <span
          class="ph"
          style={{
            display: 'grid',
            'place-items': 'center',
            font: "800 13px Bahnschrift,'Arial Narrow',sans-serif",
            color: '#ffc966',
            background: '#3a2a12',
          }}
        >
          {chapterLabel(skill()?.name ?? '')}
        </span>
      </Match>
      <Match when={skill()?.icon}>{icon => <img src={icon()} alt="" loading="lazy" />}</Match>
    </Switch>
  );
}
