import { For, Show, createMemo } from 'solid-js';
import { RESULT_NAMES } from '../../constants.ts';
import { loadSkills, skName } from '../../fight/skills.ts';
import { loadMap } from '../../map/map-info.ts';
import { draw } from '../../render/draw.ts';
import { dn, srcName } from '../../render/tokens.ts';
import { state } from '../../state.ts';
import { alertBox } from '../../toast.ts';
import type { FeedFilter, Fight } from '../../types.ts';
import { fmt, fmtN } from '../../util/format.ts';
import { feedTime } from '../../clock.ts';
import { type Choices, Segments } from '../components/controls.tsx';
import { SkillIcon } from '../components/skill-icon.tsx';
import { type CastRow, type HitRow, feedRows, recentDamage } from './feed.ts';

const FILTERS: Choices<FeedFilter> = [
  ['all', 'All'],
  ['out', 'Used by them'],
  ['in', 'Hits taken'],
];

export function SkillFeed(props: { fight: Fight }) {
  const rows = createMemo(() => feedRows(props.fight, state.selected, state.feedFilter, feedTime()));
  return (
    <section>
      <p class="lab">{state.selected ? `Skills: ${dn(state.selected)}` : 'Skill feed: your squad'}</p>
      <Show when={state.selected}>
        {player => {
          const damage = createMemo(() => recentDamage(props.fight, player(), feedTime()));
          return (
            <>
              <Segments
                id="feedf"
                label="Filter skill feed"
                value={state.feedFilter}
                choices={FILTERS}
                onChange={filter => (state.feedFilter = filter)}
              />
              <p class="note" id="feedsum">
                Last 15 s: dealt <b style={{ color: 'var(--us)' }}>{fmtN(damage().dealt)}</b> · taken{' '}
                <b style={{ color: 'var(--ea)' }}>{fmtN(damage().taken)}</b>
              </p>
            </>
          );
        }}
      </Show>
      <IconStatus fight={props.fight} />
      <ul id="feed">
        <For
          each={rows()}
          keyed={row => row.key}
          fallback={
            <li>
              <span />
              <span class="who">No hits in the last few seconds.</span>
              <span />
            </li>
          }
        >
          {row => {
            const hit = () => row() as HitRow;
            return (
              <Show when={row().kind === 'hit'} fallback={<CastItem row={row() as CastRow} />}>
                <HitItem row={hit()} />
              </Show>
            );
          }}
        </For>
      </ul>
      <Show when={!props.fight.casts.length}>
        <p class="note">This log has no skill-cast events, so the feed lists hits, blocks, evades and blinds.</p>
      </Show>
    </section>
  );
}

function IconStatus(props: { fight: Fight }) {
  const failed = () => state.iconStatus?.ok === false;
  const retry = () => {
    loadSkills();
    if (!state.map?.online) loadMap(props.fight.mapid);
  };
  return (
    <>
      <p class="note" id="iconbar" style={{ color: failed() ? 'var(--eb)' : undefined }}>
        {state.iconStatus?.note ?? 'Loading skill icons…'}
      </p>
      <Show when={failed()}>
        <button id="retry" onClick={retry}>
          Retry loading icons and map
        </button>
      </Show>
    </>
  );
}

function SkillName(props: { row: CastRow | HitRow }) {
  return (
    <div class="sn">
      {skName(props.row.skill)}
      <Show when={props.row.count > 1}>
        {' '}
        <span class="x">×{props.row.count}</span>
      </Show>
    </div>
  );
}

function CastItem(props: { row: CastRow }) {
  return (
    <li>
      <SkillIcon id={props.row.skill} />
      <div>
        <SkillName row={props.row} />
        <div class="who">cast · {fmt(props.row.time)}</div>
      </div>
      <b class="miss">cast</b>
    </li>
  );
}

function HitItem(props: { row: HitRow }) {
  const who = () => {
    const { hit, incoming, targets } = props.row;
    if (incoming) return `from ${srcName(hit)}`;
    const target = targets.size > 1 ? `${targets.size} targets` : dn(hit.d);
    return state.selected ? `→ ${target}` : `${srcName(hit)} → ${target}`;
  };
  const result = () => {
    const { hit, incoming, missed, damage } = props.row;
    return missed ? RESULT_NAMES[hit.r] : (incoming ? '−' : '') + fmtN(damage);
  };
  return (
    <li data-sk={props.row.skill} title="Click to show only this skill" onClick={() => toggleSolo(props.row.skill)}>
      <SkillIcon id={props.row.skill} />
      <div>
        <SkillName row={props.row} />
        <div class="who">{who()}</div>
      </div>
      <b
        class={{ miss: props.row.missed, crit: props.row.crit }}
        style={{ color: props.row.incoming && !props.row.missed ? 'var(--ea)' : undefined }}
      >
        {result()}
      </b>
    </li>
  );
}

/** Shows only this skill on the map, or all of them again. */
function toggleSolo(skill: number) {
  state.soloSkill = state.soloSkill === skill ? null : skill;
  alertBox(
    state.soloSkill !== null
      ? `Showing only ${skName(skill)}. Click it again (or Effects → Stop solo) to show all skills.`
      : 'Showing all skills again.',
  );
  draw();
}
