// Where the map and terrain came from, and importing other terrain.
import { type ParentProps } from 'solid-js';
import { doFlip } from '../../fight/flip.ts';
import { applyImported, autoAlign, dropImported, importObj, placement } from '../../render3d/obj-import.ts';
import { state } from '../../state.ts';
import { FileButton } from '../components/controls.tsx';

export function MapNotes() {
  return (
    <section>
      <p class="lab">Map</p>
      <p class="note">{state.mapNote}</p>
      <p class="note">{state.iconStatus?.note}</p>
      <p class="note">{state.terrainNote}</p>
      <ImportTerrain />
      <p class="note">
        Map image misaligned with the players?{' '}
        <button id="flip" onClick={doFlip}>
          Flip north/south
        </button>
      </p>
    </section>
  );
}

function ImportTerrain() {
  return (
    <details class="imp">
      <summary>Import real terrain (.obj)</summary>
      <p class="note">
        Export the map from your own game files as an .obj with a community Gw2.dat tool (for example Tyria3D or
        Gw2Browser), then load it here. Use Auto-align, then fine-tune until players stand on the ground.
      </p>
      <FileButton id="objfile" class="fbtn" accept=".obj" onPick={([f]) => importObj(f)}>
        Choose .obj file
      </FileButton>
      <div class="xf">
        <Value name="scale" step="0.01">
          Scale
        </Value>
        <Value name="rot" step="1">
          Rotate °
        </Value>
        <Value name="ox" step="10">
          Offset east
        </Value>
        <Value name="oy" step="10">
          Offset south
        </Value>
        <Value name="oh" step="10">
          Offset height
        </Value>
        <Switch name="zup">Model is Z-up</Switch>
        <Switch name="flipy">Mirror north/south</Switch>
      </div>
      <div class="row">
        <button class="sm" onClick={autoAlign}>
          Auto-align
        </button>
        <button class="sm" onClick={dropImported}>
          Back to rebuilt terrain
        </button>
      </div>
      <p class="note">{placement.note}</p>
    </details>
  );
}

function Value(props: ParentProps<{ name: 'scale' | 'rot' | 'ox' | 'oy' | 'oh'; step: string }>) {
  return (
    <label>
      {props.children}
      <input
        type="number"
        step={props.step}
        value={+placement[props.name].toFixed(3)}
        onChange={e => {
          placement[props.name] = +e.currentTarget.value || (props.name === 'scale' ? 1 : 0);
          applyImported();
        }}
      />
    </label>
  );
}

function Switch(props: ParentProps<{ name: 'zup' | 'flipy' }>) {
  return (
    <label class="ck">
      <input
        type="checkbox"
        checked={placement[props.name]}
        onChange={e => {
          placement[props.name] = e.currentTarget.checked;
          autoAlign();
        }}
      />{' '}
      {props.children}
    </label>
  );
}
