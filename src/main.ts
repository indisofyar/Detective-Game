import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/lora/400.css';
import '@fontsource/lora/500.css';
import '@fontsource/lora/400-italic.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/caveat/600.css';
import '@fontsource/ibm-plex-mono/500.css';
import './style/theme.css';
import './style/game.css';

import { START_SCENE, scenes } from './content/scenes';
import { words } from './content/words';
import { preloadAllArt } from './engine/preloader';
import { clearSave, load, newGame } from './engine/state';
import { h } from './ui/dom';
import { Game } from './ui/game';
import { sound } from './ui/sound';

const params = new URLSearchParams(location.search);
const debug = params.has('debug');

const stage = document.getElementById('stage')!;

// Fit the 1280x720 stage to the window, letterboxed on warm paper.
function fit() {
  const vw = window.visualViewport?.width ?? window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const scale = Math.min(vw / 1280, vh / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
window.addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
fit();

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
        h('button', { class: `big-btn${saved ? ' secondary' : ''}`, onclick: () => begin(true) }, saved ? 'New game' : 'Start'),
      ),
    ),
    h('p', { class: 'title-note' }, 'First playable slice · 3/4 crayon diorama'),
  );
  stage.append(screen);

  function begin(fresh: boolean) {
    screen.remove();
    if (fresh) clearSave();
    const state = (!fresh && load()) || newGame(START_SCENE);
    const game = new Game(stage, state, debug);
    void game.start(fresh);
  }
}

async function boot() {
  sound.preload();
  const fill = h('div', { class: 'loader-fill' });
  const label = h('div', { class: 'loader-label' }, 'Sketching the mall…');
  const loader = h('div', { class: 'loader-screen' }, label, h('div', { class: 'loader-bar' }, fill));
  stage.append(loader);

  await preloadAllArt((loaded, total) => {
    const pct = total ? Math.round((loaded / total) * 100) : 100;
    fill.style.width = `${pct}%`;
  });
  loader.remove();

  // ?scene=mall-entrance jumps straight to a scene (skips the cold open).
  // ?words=all hands you every word. Both are for testing.
  const jump = params.get('scene');
  if (jump && scenes[jump]) {
    const state = newGame(jump);
    if (params.get('words') === 'all') state.words = words.map((w) => w.id);
    void new Game(stage, state, debug).start(false);
  } else {
    titleScreen();
  }
}

void boot();

// Phones held upright get a gentle nudge to turn sideways.
const rotate = h(
  'div',
  { class: 'rotate-hint' },
  h('p', {}, 'Turn your phone sideways for the best view.'),
  h('button', { class: 'big-btn', onclick: () => rotate.remove() }, 'Play anyway'),
);
document.body.append(rotate);
