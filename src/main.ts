import { Capacitor } from '@capacitor/core';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/fraunces/900.css';
import '@fontsource/lora/400.css';
import '@fontsource/lora/500.css';
import '@fontsource/lora/400-italic.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/caveat/600.css';
import '@fontsource/caveat/700.css';
import '@fontsource/ibm-plex-mono/500.css';
import './style/theme.css';
import './style/game.css';

import { chapters, visitState } from './content/chapters';
import { START_SCENE, scenes } from './content/scenes';
import { words } from './content/words';
import { preloadAllArt } from './engine/preloader';
import { SAVE_KEY, clearSave, load, newGame, save } from './engine/state';
import { restore } from './engine/storage';
import { chapterColumns } from './ui/chapters';
import { h } from './ui/dom';
import { eraseWarning } from './ui/erase-warning';
import { Game } from './ui/game';
import { BACKGROUND_KEY, MUTED_KEY, sound } from './ui/sound';
import { fitView, pageSize, view } from './ui/view';

const params = new URLSearchParams(location.search);
const debug = params.has('debug');

const stage = document.getElementById('stage')!;

// Fit the 1280x720 stage to the window. On phones and tablets the room carries on
// past the stage to the screen's edges; on a computer it's letterboxed on warm paper.
// The game is landscape only: on a phone held upright the stage is turned
// sideways (where the browser can't lock the screen), so it always plays wide.
const isPhone = window.matchMedia('(pointer: coarse)').matches;
// Only iOS has navigator.standalone: true when opened from the home screen.
const homeScreenApp = !Capacitor.isNativePlatform() && (navigator as Navigator & { standalone?: boolean }).standalone === true;
function fit() {
  const [vw, vh] = pageSize(
    [window.visualViewport?.width ?? window.innerWidth, window.visualViewport?.height ?? window.innerHeight],
    [window.screen.width, window.screen.height],
    homeScreenApp,
  );
  const turn = isPhone && vh > vw;
  const scale = turn ? fitView(vh, vw, isPhone) : fitView(vw, vh, isPhone);
  document.documentElement.style.height = `${vh}px`;
  stage.style.left = `${vw / 2}px`;
  stage.style.top = `${vh / 2}px`;
  stage.style.setProperty('--bleed-x', `${view.bleedX}px`);
  stage.style.setProperty('--bleed-y', `${view.bleedY}px`);
  stage.style.setProperty('--scale', String(scale));
  // Held upright, the status bar is over the stage's left end, even when iOS says it takes no room.
  stage.style.setProperty('--status-bar', turn && homeScreenApp ? '54px' : '0px');
  stage.style.transform = `translate(-50%, -50%)${turn ? ' rotate(90deg)' : ''} scale(${scale})`;
  stage.dataset.turned = turn ? 'true' : 'false';
  stage.dataset.scale = String(scale);
}
window.addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
fit();

// Where the browser allows it (Android), go full screen and lock to landscape
// on the first tap. iOS Safari can't lock, so the turned stage above covers it.
// The iOS app is already full screen and landscape, and asking again there would
// put the system's close button over the game.
if (isPhone && !Capacitor.isNativePlatform()) {
  const lock = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
    } catch {
      // Not supported here: the turned stage keeps it landscape.
    }
    fit();
  };
  window.addEventListener('pointerup', () => void lock(), { once: true });
}

function titleScreen() {
  const saved = load();
  const screen = h(
    'div',
    { class: 'title-screen' },
    h(
      'div',
      { class: 'title-card-box' },
      h('div', { class: 'title-kicker' }, 'A Tabby Moretti mystery'),
      h('h1', { class: 'title-logo' }, 'Locked in', h('br'), 'at Closing'),
      h(
        'div',
        { class: 'title-actions' },
        saved ? h('button', { class: 'big-btn', onclick: () => begin(false) }, 'Continue') : '',
        h('button', { class: `big-btn${saved ? ' secondary' : ''}`, onclick: () => warn('New game', () => begin(true)) }, saved ? 'New game' : 'Start'),
        h('button', { class: 'big-btn secondary', onclick: () => showChapters() }, 'Chapters'),
      ),
    ),
  );
  stage.append(screen);

  /** Asks first if there's a save to lose. */
  function warn(action: string, yes: () => void) {
    if (!saved) return yes();
    const ask = h('div', { class: 'chapter-list' }, h('div', { class: 'pause-menu' }, ...eraseWarning(action, yes, () => ask.remove())));
    screen.append(ask);
  }

  function showChapters() {
    const list = h('div', { class: 'chapter-list' },
      h('h2', { class: 'chapter-head' }, 'Chapters'),
      chapterColumns(
        (c) => warn(`Play “${c.title}”`, () => { screen.remove(); startChapter(c.id); }),
        (r) => {
          // The address names the room, so "Start again" and a refresh come back to it.
          history.replaceState(null, '', `${location.pathname}?scene=${r.scene}`);
          screen.remove();
          startScene(r.scene);
        },
      ),
      h('button', { class: 'big-btn secondary', onclick: () => list.remove() }, 'Back'),
    );
    screen.append(list);
  }

  function begin(fresh: boolean) {
    screen.remove();
    if (fresh) clearSave();
    const state = (!fresh && load()) || newGame(START_SCENE);
    const game = new Game(stage, state, debug);
    expose(game);
    void game.start();
  }
}

/** Starts the game at a chapter, replacing any save. */
function startChapter(id: string) {
  const ch = chapters.find((c) => c.id === id) ?? chapters[0];
  clearSave();
  const state = ch.state();
  save(state);
  const game = new Game(stage, state, debug);
  expose(game);
  void game.start();
}

/** Starts straight in a scene. The rooms off the hall open as they are during the investigation. */
function startScene(id: string) {
  const state = scenes[id].contained ? visitState(id) : newGame(id);
  if (params.get('words') === 'all') state.words = words.map((w) => w.id);
  const game = new Game(stage, state, debug, scenes[id].contained);
  expose(game);
  void game.start();
}

async function boot() {
  await restore([SAVE_KEY, MUTED_KEY, BACKGROUND_KEY]);
  sound.loadSettings();
  sound.preload();
  const fill = h('div', { class: 'loader-fill' });
  const label = h('div', { class: 'loader-label' }, 'Sketching the mall…');
  const loader = h('div', { class: 'loader-screen' }, label, h('div', { class: 'loader-bar' }, fill));
  stage.append(loader);

  await preloadAllArt((loaded, total) => {
    const pct = total ? Math.round((loaded / total) * 100) : 100;
    fill.style.width = `${pct}%`;
  });
  // The first thing on screen is a place name, so its lettering has to be there already.
  await Promise.all(['900 96px Fraunces', '700 42px Caveat'].map((font) => document.fonts.load(font))).catch(() => undefined);
  loader.remove();

  // ?scene=mall-entrance jumps straight to a scene.
  // ?words=all hands you every word. Both are for testing, and the pause
  // menu's chapter list opens the contained rooms with ?scene=.
  const jump = params.get('scene');
  const chapter = params.get('chapter');
  if (chapter) {
    // The pause menu's chapter list reloads with ?chapter=<id>; drop it so a refresh resumes normally.
    history.replaceState(null, '', location.pathname);
    startChapter(chapter);
  } else if (jump && scenes[jump]) {
    startScene(jump);
  } else {
    titleScreen();
  }
}

void boot();


/** The browser playthrough test drives the game through this handle. */
function expose(game: Game) {
  (window as unknown as { __game: Game }).__game = game;
}
