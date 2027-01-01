// The map with everything on top of it.
import { Show, onSettled } from 'solid-js';
import { TOUCH } from '../environment.ts';
import { attachCanvases } from '../render/canvas.ts';
import { draw } from '../render/draw.ts';
import { GL } from '../render3d/gl.ts';
import { state } from '../state.ts';
import { toast } from '../toast.ts';
import { KillFeed } from './kill-feed.tsx';
import { HeightLegend, Legend } from './legend.tsx';
import { attachMapInput } from './map-input.ts';
import { Minimap } from './minimap.tsx';
import { Scoreboard } from './scoreboard.tsx';
import { SquadFrames } from './squad-frames.tsx';
import { TimelineBar } from './timeline-bar.tsx';
import { Tooltip } from './tooltip.tsx';

export function MapView() {
  let fig!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  let glCanvas!: HTMLCanvasElement;
  onSettled(() => {
    attachCanvases(fig, canvas, glCanvas);
    attachMapInput(fig);
    const resized = new ResizeObserver(() => draw());
    resized.observe(fig);
    return () => resized.disconnect();
  });
  return (
    <div class="mapcol">
      <div
        ref={fig}
        class={['fig', { d3: state.view3d }]}
        id="fig"
        tabindex="0"
        aria-label="Battlefield map. Drag to pan, scroll to zoom."
      >
        <canvas id="gl" ref={glCanvas} hidden={!state.view3d || !GL.ok} />
        <canvas id="cv" ref={canvas} />
        <Show when={toast()}>
          <div id="toast" role="status">
            {toast()}
          </div>
        </Show>
        <Scoreboard />
        <KillFeed />
        <SquadFrames />
        <div class="hud" id="hud">
          {hint()}
        </div>
        <Legend />
        <HeightLegend />
        <Tooltip />
        <Minimap />
      </div>
      <TimelineBar />
    </div>
  );
}

function hint() {
  if (state.view3d) {
    return 'Drag to orbit · right-drag to pan · scroll to zoom · double-click to focus · W/A/S/D move · Q/E turn';
  }
  if (TOUCH) {
    return 'Drag to pan · pinch to zoom · tap a player for info · hold for options · double-tap to zoom in';
  }
  return 'Drag to pan · scroll to zoom · click a player to follow · Ctrl+click = spotlight · space = play';
}
