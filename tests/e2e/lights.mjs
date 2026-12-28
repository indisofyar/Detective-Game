/**
 * Without a graphics card the browser takes about half a second to light a room, and
 * Tabby walks in slow motion. This draws the lit room only every so often, so that a
 * test plays at a normal speed. The last picture stays up in between.
 */
export function drawLightsLessOften(page, every = 2500) {
  return page.addInitScript((every) => {
    let game;
    Object.defineProperty(window, '__game', {
      configurable: true,
      get: () => game,
      set(g) {
        game = g;
        const { lighting } = g.room;
        const render = lighting.render.bind(lighting);
        let next = 0;
        lighting.render = (...args) => {
          if (performance.now() < next && !window.__drawNow) return;
          window.__drawNow = false;
          render(...args);
          next = performance.now() + every;
        };
      },
    });
  }, every);
}
