import { For, createMemo } from 'solid-js';
import { teamCol, teamName } from '../../fight/sides.ts';
import { state } from '../../state.ts';

/** Enemy players by team and specialisation. */
export function Enemies() {
  const teams = createMemo(() =>
    Object.keys(state.teams)
      .map(Number)
      .filter(team => state.teams[team] !== 'us')
      .map(team => {
        const players = state.players.filter(a => a.t === team);
        const counts = new Map<string, number>();
        for (const a of players) counts.set(a.sp, (counts.get(a.sp) ?? 0) + 1);
        return {
          name: teamName(team),
          color: teamCol(team),
          size: players.length,
          died: players.reduce((sum, a) => sum + a.deaths, 0),
          specs: [...counts].sort((a, b) => b[1] - a[1]),
        };
      })
      .filter(team => team.size),
  );
  return (
    <section>
      <p class="lab">Enemies</p>
      <For each={teams()}>
        {team => (
          <>
            <p class="lab" style={{ color: team.color }}>
              {team.name}: {team.size} players, {team.died} died
            </p>
            <div class="bars">
              <For each={team.specs}>
                {([spec, count]) => (
                  <div>
                    <span>{spec}</span>
                    <em style={{ width: `${(count / team.specs[0][1]) * 140}px`, background: team.color }} />
                    {count}
                  </div>
                )}
              </For>
            </div>
          </>
        )}
      </For>
      <p class="note">Enemy names are hidden by the game; only specialisation is logged.</p>
    </section>
  );
}
