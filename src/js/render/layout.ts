// How much of the map the header, side panel and timeline cover.
import { PHONE } from '../environment.ts';
import { state } from '../state.ts';

/** Set by the components that draw them. */
export const parts = {} as { header: HTMLElement; panel: HTMLElement; controls: HTMLElement };

/** Height covered at the bottom. */
export const safeB = () => parts.controls.offsetHeight + 24;

/** Width covered on the left. */
export const panelW = () => (!PHONE() && state.panel ? parts.panel.offsetLeft + parts.panel.offsetWidth + 12 : 0);
