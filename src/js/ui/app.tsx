// The page.
import { createEffect, onSettled } from 'solid-js';
import { EMBED, SLIM, TOUCH } from '../environment.ts';
import { parts } from '../render/layout.ts';
import { state } from '../state.ts';
import { SummaryDialog } from './dialogs/evening-summary.tsx';
import { Help } from './dialogs/help.tsx';
import { ModelGallery } from './dialogs/model-gallery.tsx';
import { SendLabels } from './dialogs/send-labels.tsx';
import { WhatsNew } from './dialogs/whats-new.tsx';
import { FightList } from './fight-list.tsx';
import { FightStats } from './fight-stats.tsx';
import { FolderBrowser } from './folder-browser.tsx';
import { Header } from './header.tsx';
import { HitsTaken } from './hits-taken.tsx';
import { onKeyDown } from './keyboard.ts';
import { MapView } from './map-view.tsx';
import { PlayerMenu, closePlayerMenu, menuOpenedAt } from './player-menu.tsx';
import { REPO } from './report-link.tsx';
import { SidePanel } from './side-panel.tsx';
import { SkillBar } from './skill-bar.tsx';
import { SpotlightBar } from './spotlight-bar.tsx';
import { StartScreen } from './start-screen.tsx';
import { Bubbles } from './windows.tsx';

export function App() {
  useBodyClasses();
  useBarHeights();
  usePageEvents();
  return (
    <>
      <SkillBar />
      <SpotlightBar />
      <HitsTaken />
      <PlayerMenu />
      <SendLabels />
      <a id="credit" href={REPO} target="_blank" rel="noopener">
        Replay by <b>Ranelle</b> ↗
      </a>
      <WhatsNew />
      <ModelGallery />
      <Help />
      <SummaryDialog />
      <FightList />
      <FolderBrowser />
      <StartScreen />
      <Header />
      <FightStats />
      <div class="app">
        <MapView />
        <SidePanel />
      </div>
      <Bubbles />
    </>
  );
}

/** The stylesheets look at these. */
function useBodyClasses() {
  createEffect(
    () => ({ touch: TOUCH, embed: EMBED, slim: SLIM, menuopen: state.menuOpen, cinema: state.cinema }),
    classes => {
      for (const [name, on] of Object.entries(classes)) document.body.classList.toggle(name, on);
    },
  );
}

/** Windows keep clear of the bars at the top and bottom. */
function useBarHeights() {
  onSettled(() => {
    const measure = () => {
      const { style } = document.documentElement;
      style.setProperty('--toph', parts.header.offsetHeight + 'px');
      style.setProperty('--ctlh', parts.controls.offsetHeight + 'px');
    };
    const resized = new ResizeObserver(measure);
    resized.observe(parts.header);
    resized.observe(parts.controls);
    return () => resized.disconnect();
  });
}

/** A click next to an open menu closes it. */
function onPointerDown(e: PointerEvent) {
  const at = e.target as Element;
  if (!at.closest('#ctx')) closePlayerMenu();
  if (!at.closest('#layers')) state.layersOpen = false;
  if (!at.closest('#evep,#evnav')) state.fightListOpen = false;
  if (!at.closest('header.top')) state.menuOpen = false;
}

// Firefox fires contextmenu after pointerup, when our menu is already under the mouse
function onContextMenu(e: MouseEvent) {
  if ((e.target as Element).closest('#ctx') || performance.now() - menuOpenedAt < 800) e.preventDefault();
}

function usePageEvents() {
  onSettled(() => {
    const stop = new AbortController();
    // in the capture phase: windows keep these from the map
    document.addEventListener('pointerdown', onPointerDown, { capture: true, signal: stop.signal });
    document.addEventListener('contextmenu', onContextMenu, { capture: true, signal: stop.signal });
    document.addEventListener('keydown', onKeyDown, stop);
    return () => stop.abort();
  });
}
