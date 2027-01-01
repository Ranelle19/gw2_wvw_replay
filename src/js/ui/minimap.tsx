import { attachMinimap, miniJump } from '../render/minimap.ts';
import { state } from '../state.ts';
import { ShrinkButton, Window, shieldMap } from './windows.tsx';

export function Minimap() {
  const attach = (canvas: HTMLCanvasElement) => {
    attachMinimap(canvas);
    let down = false;
    canvas.addEventListener('pointerdown', e => {
      down = true;
      canvas.setPointerCapture(e.pointerId);
      miniJump(e);
    });
    canvas.addEventListener('pointermove', e => {
      if (down) miniJump(e);
    });
    canvas.addEventListener('pointerup', () => (down = false));
    shieldMap(canvas);
  };
  return (
    <Window name="mini" id="miniwrap" hidden={!state.minimap}>
      <div class="mhead">
        Map
        <ShrinkButton name="mini" />
      </div>
      <canvas id="mini" ref={attach} aria-label="Minimap: click to move the camera" />
    </Window>
  );
}
