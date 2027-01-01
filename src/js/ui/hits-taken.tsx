// "What hit them": skills, attackers and recaps of each down of the followed player.
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import { feedTime } from '../clock.ts';
import { MISS } from '../core/game-data.ts';
import { type SkillTaken, sumHits, takenBy } from '../fight/hits-taken.ts';
import { teamCol } from '../fight/sides.ts';
import { skName } from '../fight/skills.ts';
import { jump } from '../playback/player.ts';
import { draw } from '../render/draw.ts';
import { dn } from '../render/tokens.ts';
import { state } from '../state.ts';
import type { Agent, Fight, Hit, HitResult, LifeEvent } from '../types.ts';
import { fmt, kfmt } from '../util/format.ts';
import { type Choices, Segments } from './components/controls.tsx';
import { SkillIcon } from './components/skill-icon.tsx';
import { Window, windows } from './windows.tsx';

type Scope = '15' | 'all' | 'recap';
const SCOPES: Choices<Scope> = [
  ['15', 'Last 15 s'],
  ['all', 'Whole fight so far'],
  ['recap', 'Downs & deaths'],
];
const [scope, setScope] = createSignal<Scope>('15');

const MISSED: Partial<Record<HitResult, string>> = { 4: 'evaded', 3: 'blocked', 7: 'blinded', 6: 'invulnerable' };

export function HitsTaken() {
  return (
    <Show when={state.hitsOpen && state.fight} keyed>
      {fight => (
        <Show when={state.selected} keyed>
          {player => (
            <Window name="hits" id="hitsp">
              <Panel fight={fight} player={player} />
            </Window>
          )}
        </Show>
      )}
    </Show>
  );
}

/** Ends the panel above the skill bar when they would overlap. */
function fitAboveBar() {
  const { el } = windows.hits;
  if (!el) return;
  el.style.maxHeight = '';
  const r = el.getBoundingClientRect();
  const bar = windows.skillbar.el?.getBoundingClientRect();
  if (bar?.width && bar.right > r.left && bar.top > r.top + 160) el.style.maxHeight = bar.top - r.top - 10 + 'px';
}

function Panel(props: { fight: Fight; player: Agent }) {
  createEffect(() => [feedTime(), scope()], fitAboveBar);
  return (
    <>
      <div class="sbh">
        <b>What hit {dn(props.player)}</b>
        <span style={{ flex: '1' }} />
        <button class="sm" id="hclose" title="Close" onClick={() => (state.hitsOpen = false)}>
          ×
        </button>
      </div>
      <Segments label="Which hits" value={scope()} choices={SCOPES} onChange={s => setScope(s)} />
      <Show when={scope() === 'recap'} fallback={<Totals fight={props.fight} player={props.player} />}>
        <For
          each={props.player.ev.filter(e => e[1] !== 'up')}
          fallback={<p class="note">They never went down or died in this fight.</p>}
        >
          {([time, kind]) => <Recap fight={props.fight} player={props.player} time={time} kind={kind} />}
        </For>
      </Show>
    </>
  );
}

function Totals(props: { fight: Fight; player: Agent }) {
  const taken = createMemo(() =>
    sumHits(takenBy(props.fight, props.player, scope() === '15' ? feedTime() - 15000 : -1, feedTime())),
  );
  return (
    <>
      <div class="hsum">
        <div>
          <b>{kfmt(taken().damage)}</b>
          <span>damage</span>
        </div>
        <div>
          <b>{taken().landed}</b>
          <span>hits</span>
        </div>
        <div>
          <b>{taken().landed ? Math.round((taken().crits / taken().landed) * 100) : 0}%</b>
          <span>crits</span>
        </div>
        <div>
          <b>{taken().attackers.length}</b>
          <span>attackers</span>
        </div>
      </div>
      <div class="hms">
        <For
          each={taken().missed}
          fallback={
            <span class="note" style={{ margin: '0' }}>
              Nothing evaded, blocked or blinded
            </span>
          }
        >
          {([result, count]) => (
            <span class={`hm r${result}`}>
              {count} {MISSED[result]}
            </span>
          )}
        </For>
      </div>
      <Show
        when={taken().skills.length}
        fallback={<p class="note">No damage taken {scope() === '15' ? 'in the last 15 s' : 'so far'}.</p>}
      >
        <table class="ht">
          <tbody>
            <tr class="hd">
              <th />
              <th>Skill</th>
              <th>From</th>
              <th class="n">Hits</th>
              <th class="n">Dmg</th>
              <th class="n">%</th>
            </tr>
            <For each={taken().skills.slice(0, 30)} keyed={s => s.skill}>
              {s => <SkillRow taken={s()} share={taken().damage ? (s().damage / taken().damage) * 100 : 0} />}
            </For>
          </tbody>
        </table>
      </Show>
      <Show when={taken().attackers.length}>
        <div class="hat">
          <span class="cl">Top attackers</span>
          <For each={taken().attackers.slice(0, 6)} keyed={([a]) => a}>
            {entry => (
              <button
                class="sm"
                style={{ '--c': teamCol(entry()[0].t) }}
                onClick={() => {
                  state.selected = entry()[0];
                  draw();
                }}
              >
                {dn(entry()[0])} · {kfmt(entry()[1])}
              </button>
            )}
          </For>
        </div>
      </Show>
    </>
  );
}

function SkillRow(props: { taken: SkillTaken; share: number }) {
  return (
    <tr title={`${props.taken.crits} crits`}>
      <td class="ic">
        <SkillIcon id={props.taken.skill} />
      </td>
      <td>{skName(props.taken.skill)}</td>
      <td class="wh">
        {props.taken.from.slice(0, 2).map(dn).join(', ')}
        <Show when={props.taken.from.length > 2}>
          {' '}
          <em>+{props.taken.from.length - 2}</em>
        </Show>
      </td>
      <td class="n">{props.taken.hits}</td>
      <td class="n">{kfmt(props.taken.damage)}</td>
      <td class="n pc">
        <span style={{ width: `${props.share.toFixed(0)}%` }} />
        {props.share.toFixed(0)}
      </td>
    </tr>
  );
}

/** The 6 seconds before they went down or died. */
function Recap(props: { fight: Fight; player: Agent; time: number; kind: LifeEvent }) {
  const hits = createMemo(() => takenBy(props.fight, props.player, props.time - 6000, props.time + 60));
  const later = () => props.time > feedTime();
  const dead = () => props.kind === 'dead';
  return (
    <div class={['hrc', { fut: later() }]}>
      <div class="hrh">
        <b style={{ color: dead() ? '#ff5f5a' : '#f0b43c' }}>{dead() ? 'Died' : 'Downed'}</b> at {fmt(props.time)}
        <Show when={later()}>
          {' '}
          <em>(later in the fight)</em>
        </Show>
        <span style={{ flex: '1' }} />
        <span class="note" style={{ margin: '0' }}>
          {kfmt(sumHits(hits()).damage)} dmg in 6 s
        </span>
        <button class="sm" onClick={() => jump(props.time - 4000)}>
          Jump
        </button>
      </div>
      <Show
        when={hits().length}
        fallback={<p class="note">No hits logged in the 6 s before. Probably conditions or falling.</p>}
      >
        <table class="ht">
          <tbody>
            <For each={hits()}>{hit => <HitRow hit={hit} before={hit.t - props.time} />}</For>
          </tbody>
        </table>
      </Show>
    </div>
  );
}

function HitRow(props: { hit: Hit; before: number }) {
  const missed = () => MISS.has(props.hit.r);
  const blow = () => (props.hit.r === 8 ? 'killing blow' : props.hit.r === 9 ? 'downed' : null);
  return (
    <tr class={{ mi: missed() }}>
      <td class="tt">{(props.before / 1000).toFixed(1)}s</td>
      <td class="ic">
        <SkillIcon id={props.hit.sk} />
      </td>
      <td>
        {skName(props.hit.sk)}
        <Show when={blow()}>
          {' '}
          <em class="kb">{blow()}</em>
        </Show>
      </td>
      <td class="wh">{dn(props.hit.own)}</td>
      <td class="n">
        <Show when={!missed()} fallback={MISSED[props.hit.r]}>
          {kfmt(props.hit.v)}
          <Show when={props.hit.r === 1}>
            <i class="crit">!</i>
          </Show>
        </Show>
      </td>
    </tr>
  );
}
