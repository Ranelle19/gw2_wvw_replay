// Spikes tab.
import { For, Show, createMemo } from 'solid-js';
import { cmdAt } from '../fight/analysis.ts';
import { skName } from '../fight/skills.ts';
import { jump } from '../playback/player.ts';
import { focusCol, tagFocus } from '../render/overlays2d.ts';
import { dn } from '../render/tokens.ts';
import { state } from '../state.ts';
import type { Analysis, Fight, Spike } from '../types.ts';
import { fmt, fmtD, fmtN } from '../util/format.ts';
import { SkillIcon } from './components/skill-icon.tsx';
import { PressureCard } from './pressure-card.tsx';

const SPREAD = { 'justify-content': 'space-between' };

export function SpikesTab(props: { fight: Fight; analysis: Analysis }) {
  return (
    <>
      <PressureCard />
      <p class="lab">Spikes</p>
      <p class="note" style={{ 'margin-top': '0' }}>
        Moments where 3+ enemies went down or died within 5 seconds.
      </p>
      <For each={props.analysis.spikes} fallback={<p class="note">No spikes found in this fight.</p>}>
        {(spike, i) => <SpikeCard spike={spike} number={i() + 1} />}
      </For>
      <CommanderFocus fight={props.fight} />
    </>
  );
}

function SpikeCard(props: { spike: Spike; number: number }) {
  return (
    <div class="card">
      <div class="row" style={SPREAD}>
        <b>
          Spike {props.number} · {fmt(props.spike.t0)}
        </b>
        <button class="sm" onClick={() => jump(props.spike.t0 - 4000)}>
          Watch
        </button>
      </div>
      <div class="note">
        {props.spike.downs} downs · {props.spike.deaths} kills · {fmtN(props.spike.dmg)} squad damage
        <Show when={props.spike.lost}>
          {' '}
          · <span style={{ color: 'var(--ea)' }}>{props.spike.lost} of yours died</span>
        </Show>
      </div>
      <div class="note">
        Blob spread {fmtD(props.spike.coh)} · avg distance to tag {fmtD(props.spike.tag)}
        <Show when={props.spike.first}>
          {hit => (
            <>
              {' '}
              · opened by {hit().own.n} ({skName(hit().sk)})
            </>
          )}
        </Show>
      </div>
      <div class="skl">
        <For each={props.spike.top}>
          {([skill, damage]) => (
            <span title={skName(skill)}>
              <SkillIcon id={skill} />
              <em>{fmtN(damage)}</em>
            </span>
          )}
        </For>
      </div>
    </div>
  );
}

/** How much of the enemy's damage went into the commander. */
function CommanderFocus(props: { fight: Fight }) {
  const focus = createMemo(() => {
    // analyze() sets the commander
    const commander = state.analysis && (props.fight.mainCmd || cmdAt(state.time));
    const f = tagFocus();
    return commander && f?.overall ? { ...f, overall: f.overall, commander } : null;
  });
  return (
    <>
      <p class="lab" style={{ 'margin-top': '14px' }}>
        Commander focus
      </p>
      <Show
        when={focus()}
        fallback={
          <p class="note">
            No commander tag in this log, or no enemy damage on the squad. You can pick one with "Set as commander" on a
            player.
          </p>
        }
      >
        {f => (
          <div class="card">
            <div class="row" style={SPREAD}>
              <b>{dn(f().commander)}</b>
              <b style={{ color: focusCol(f().overall) }}>{f().overall.toFixed(1)}×</b>
            </div>
            <div class="note">
              The tag took {(f().share * 100).toFixed(1)}% of the enemy damage on your squad; a fair share for {f().n}{' '}
              players is {(100 / f().n).toFixed(1)}%. Only your own squad's tag is used; a tag from another allied squad
              is ignored.
            </div>
            <div class="note" style={{ 'margin-top': '6px' }}>
              <Show when={f().ep.length} fallback="No moment where the tag took 3× its share.">
                <b>Focused moments</b> (3× or more over 5 s)
              </Show>
            </div>
            <For each={[...f().ep].sort((a, b) => b.peak - a.peak).slice(0, 8)}>
              {e => (
                <div class="row" style={{ ...SPREAD, gap: '8px', margin: '3px 0' }}>
                  <span>
                    {fmt(e.t0)} · <b style={{ color: focusCol(e.peak) }}>{e.peak.toFixed(1)}×</b> · {fmtN(e.dmg)} damage
                    · {e.att} {e.att === 1 ? 'enemy' : 'enemies'}
                  </span>
                  <button class="sm" onClick={() => jump(e.t0 - 3000)}>
                    Watch
                  </button>
                </div>
              )}
            </For>
            <Show when={f().by.length}>
              <div class="note" style={{ 'margin-top': '6px' }}>
                <b>Who hit the tag most</b>
              </div>
            </Show>
            <For each={f().by.slice(0, 5)}>
              {([enemy, damage]) => (
                <div class="row" style={SPREAD}>
                  <span>
                    {enemy.sp} <span class="note">{enemy.n}</span>
                  </span>
                  <span>{fmtN(damage)}</span>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>
    </>
  );
}
