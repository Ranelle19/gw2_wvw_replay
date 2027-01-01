// Effects tab: whose skills appear on the map, which ones and how they look.
import { type ParentProps, For, Show, createMemo, createSignal } from 'solid-js';
import { type SkillTotals, fx, fxOf, saveFXG, setSkillFx, skillStats, skillUse } from '../fight/skill-settings.ts';
import { skName } from '../fight/skills.ts';
import { AREA_SHAPES } from '../render/area-library.ts';
import { areaSpec, buildAreas } from '../render/areas.ts';
import { draw } from '../render/draw.ts';
import { HIT_STYLES, PROJ_STYLES } from '../render/hit-effects.ts';
import { state } from '../state.ts';
import { alertBox } from '../toast.ts';
import type { Agent, Shots } from '../types.ts';
import { fmtN } from '../util/format.ts';
import { type Choices, Segments, Select } from './components/controls.tsx';
import { SkillIcon } from './components/skill-icon.tsx';

const MAX_ROWS = 300;

const SCOPES: Choices<Shots> = [
  ['none', 'Off'],
  ['sel', 'Followed'],
  ['party', 'Their party'],
  ['big', 'Big ones'],
  ['all', 'Everyone'],
];
const LOOKS: Choices<string> = [
  ['own', "Each skill's own look"],
  ['plain', 'Plain lines and dots'],
];
const HITS = Object.entries(HIT_STYLES);
const PROJECTILES = Object.entries(PROJ_STYLES);

type Side = 'all' | 'us' | 'en';
const SIDES: Choices<Side> = [
  ['all', 'Everyone'],
  ['us', 'Your side'],
  ['en', 'Enemies'],
];
type Sort = 'uses' | 'dmg' | 'name';
const SORTS: Choices<Sort> = [
  ['uses', 'Most used'],
  ['dmg', 'Most damage'],
  ['name', 'Name'],
];
const ORDER: Record<Sort, (a: SkillTotals, b: SkillTotals) => number> = {
  uses: (a, b) => b.n + b.miss + b.proj - (a.n + a.miss + a.proj),
  dmg: (a, b) => b.dmg - a.dmg,
  name: (a, b) => skName(a.id).localeCompare(skName(b.id)),
};

const [search, setSearch] = createSignal('');
const [side, setSide] = createSignal<Side>('all');
const [sort, setSort] = createSignal<Sort>('uses');

export function EffectsTab() {
  const skills = createMemo(() => {
    // skillStats() runs again when the skill data is there
    void state.skills;
    if (!skillUse.size) skillStats();
    return [...skillUse.values()];
  });
  const rows = createMemo(() =>
    skills()
      .filter(s => (side() === 'all' || s[side() as 'us' | 'en']) && skName(s.id).toLowerCase().includes(search()))
      .sort(ORDER[sort()]),
  );
  const ticked = () => skills().filter(s => fxOf(s.id).vis === true).length;
  const showAll = (vis: boolean) => {
    setSkillFx(
      skills().map(s => s.id),
      { vis },
    );
    state.soloSkill = null;
    draw();
  };
  const resetStyles = () => {
    setSkillFx(
      skills().map(s => s.id),
      { hit: undefined, proj: undefined, col: undefined },
    );
    draw();
  };
  return (
    <>
      <p class="lab">Skill effects</p>
      <p class="note" style={{ 'margin-top': '0' }}>
        Choose whose skills appear on the map, which skills, and how they look. Saved in this browser for every log.
      </p>
      <p class="fxh">Whose effects</p>
      <Segments
        label="Whose effects"
        value={state.shots}
        choices={SCOPES}
        onChange={shots => {
          state.shots = shots;
          if (shots === 'sel' && !state.selected) alertBox('Click a player on the map to follow them.');
          draw();
        }}
      />
      <p class="note" style={{ margin: '2px 0 8px' }}>
        Followed = the player you click. Their party = that player's subgroup. Big ones = hits of 1.5k+, kills, downs,
        the top 25 damage skills and AoE skills, both sides.
      </p>
      <p class="fxh">Looks</p>
      <Segments
        label="Looks"
        value={fx.looks}
        choices={LOOKS}
        onChange={looks => {
          fx.looks = looks;
          saveFXG();
          draw();
        }}
      />
      <p class="fxh">Which skills</p>
      <Segments
        label="Which skills"
        value={fx.which}
        choices={[
          ['all', 'All skills'],
          ['ticked', `Only the ticked (${ticked()})`],
        ]}
        onChange={which => {
          fx.which = which;
          saveFXG();
          draw();
        }}
      />
      <div class="fxsides">
        <div>
          <p class="fxh">Your side</p>
          <SideCheck name="usHit">Their hits and ground effects</SideCheck>
          <SideCheck name="usProj">Their projectiles</SideCheck>
        </div>
        <div>
          <p class="fxh">The enemy</p>
          <SideCheck name="enHit">Their hits and ground effects</SideCheck>
          <SideCheck name="enProj">Their projectiles</SideCheck>
        </div>
      </div>
      <p class="fxh" style={{ 'margin-top': '12px' }}>
        Each skill
      </p>
      <div class="row" style={{ margin: '8px 0', gap: '6px' }}>
        <input
          id="fxq"
          class="text-field"
          placeholder="Search skills"
          defaultValue={search()}
          onInput={e => setSearch(e.currentTarget.value.toLowerCase())}
        />
        <Select id="fxside" label="Whose skills" value={side()} choices={SIDES} onChange={v => setSide(v)} />
        <Select id="fxsort" label="Sort" value={sort()} choices={SORTS} onChange={v => setSort(v)} />
      </div>
      <div class="row" style={{ gap: '6px', 'margin-bottom': '8px' }}>
        <button class="sm" onClick={() => showAll(true)}>
          Show all
        </button>
        <button class="sm" onClick={() => showAll(false)}>
          Hide all
        </button>
        <button class="sm" onClick={resetStyles}>
          Reset styles
        </button>
        <Show when={state.soloSkill !== null}>
          <button class="sm" style={{ 'border-color': 'var(--us)' }} onClick={() => solo(null)}>
            Stop solo: {skName(state.soloSkill!)}
          </button>
        </Show>
      </div>
      <div class="fxlist">
        <For each={rows().slice(0, MAX_ROWS)}>{skill => <SkillRow skill={skill} />}</For>
      </div>
      <Show when={rows().length > MAX_ROWS}>
        <p class="note">
          Showing {MAX_ROWS} of {rows().length}. Use search to find others.
        </p>
      </Show>
      <p class="note">
        Auto picks a style from the data: projectile skills show their projectile and an impact burst, melee skills a
        slash arc, skills that hit many targets at once a ground circle.
      </p>
    </>
  );
}

function solo(skill: number | null) {
  state.soloSkill = skill;
  draw();
}

function SideCheck(props: ParentProps<{ name: 'usHit' | 'usProj' | 'enHit' | 'enProj' }>) {
  return (
    <label>
      <input
        type="checkbox"
        checked={fx[props.name]}
        onChange={e => {
          fx[props.name] = e.currentTarget.checked;
          saveFXG();
          draw();
        }}
      />{' '}
      {props.children}
    </label>
  );
}

const nobody = { pr: '?' } as Agent;

function SkillRow(props: { skill: SkillTotals }) {
  const id = () => props.skill.id;
  const name = () => skName(id());
  const settings = () => fxOf(id());
  const visible = () => (fx.which === 'ticked' ? settings().vis === true : settings().vis !== false);
  const area = createMemo(() => areaSpec(id(), nobody));
  const areas = createMemo<Choices<string>>(() =>
    Object.entries(AREA_SHAPES).map(([shape, label]) => [
      shape,
      shape === 'auto' ? 'Area: ' + AREA_SHAPES[area()?.shape ?? 'none'] : label,
    ]),
  );
  const totals = () => {
    const s = props.skill;
    return [
      `${s.n + s.miss} hits`,
      s.proj && `${s.proj} projectiles`,
      s.buffs && `${s.buffs} uses`,
      s.us && s.en ? 'both sides' : s.us ? 'your side' : 'enemies',
      s.dmg && fmtN(s.dmg),
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const change = (to: Parameters<typeof setSkillFx>[1]) => {
    setSkillFx([id()], to);
    if ('area' in to || 'col' in to) buildAreas();
    draw();
  };
  return (
    <div class={['fxrow', { solo: state.soloSkill === id() }]}>
      <label class="fxv">
        <input
          type="checkbox"
          checked={visible()}
          aria-label={`Show ${name()}`}
          onChange={e => change({ vis: e.currentTarget.checked })}
        />
      </label>
      <SkillIcon id={id()} />
      <div class="fxn">
        <div class="sn" title={name()}>
          {name()}
        </div>
        <div class="who">{totals()}</div>
      </div>
      <div class="fxc">
        <Select label="Hit style" value={settings().hit ?? 'auto'} choices={HITS} onChange={hit => change({ hit })} />
        <Show when={props.skill.proj}>
          <Select
            label="Projectile style"
            value={settings().proj ?? 'auto'}
            choices={PROJECTILES}
            onChange={proj => change({ proj })}
          />
        </Show>
        <Select
          label="Area shape"
          title="Area effect (wells, domes, walls)"
          value={settings().area?.shape ?? 'auto'}
          choices={areas()}
          onChange={shape => change({ area: { ...settings().area, shape } })}
        />
        <input
          type="number"
          class="text-field radius"
          value={settings().area?.r ?? ''}
          placeholder={String(area()?.r ?? 'radius')}
          title="Area radius"
          onChange={e => change({ area: { ...settings().area, r: +e.currentTarget.value || null } })}
        />
        <input
          type="color"
          class={{ unset: !settings().col }}
          value={settings().col ?? '#3fd0c0'}
          title="Custom colour"
          onInput={e => change({ col: e.currentTarget.value })}
        />
        <button class="sm" title="Show only this skill" onClick={() => solo(state.soloSkill === id() ? null : id())}>
          Solo
        </button>
      </div>
    </div>
  );
}
