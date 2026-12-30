import { h, toStagePoint } from './dom';

/** How far a finger moves before a word lifts off the page, in stage px. */
const LIFT = 8;
/** On a page long enough to scroll, a finger rests this long on a word to lift it. A quicker swipe scrolls. */
const HOLD_MS = 160;
/** A word dropped this close to a blank still goes in it, in stage px. */
const NEAR = 34;
/** Holding a word this close to the top or bottom of the page scrolls it. */
const EDGE = 48;

export interface WordDrag {
  /** The blank it was lifted out of, or undefined from the list of words. */
  from?: string;
  /** Let go over this blank, or over none of them. Not called if it's put back where it was. */
  drop: (to: string | undefined) => void;
}

/**
 * Lets the words in `root` be dragged into its blanks (`[data-blank]`), with a
 * finger or a mouse. Taps still arrive as clicks. Returns the function that
 * makes one word draggable.
 */
export function wordDragging(root: HTMLElement, stage: HTMLElement): (el: HTMLElement, word: WordDrag) => void {
  let busy = false;
  let dragged = false;

  // The click that ends a drag isn't a tap, and nothing else can be tapped during one.
  root.addEventListener('click', (e) => {
    const typed = e.detail === 0;
    if (busy || (dragged && !typed)) e.stopPropagation();
    dragged = false;
  }, true);

  const blankAt = (x: number, y: number): HTMLElement | undefined => {
    const reach = NEAR * Number(stage.dataset.scale || 1);
    let best: HTMLElement | undefined;
    let bestAway = reach;
    for (const el of root.querySelectorAll<HTMLElement>('[data-blank]')) {
      const r = el.getBoundingClientRect();
      const away = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (away < bestAway) [best, bestAway] = [el, away];
    }
    return best;
  };

  return (el, word) => {
    el.addEventListener('pointerdown', (down) => {
      if (busy || down.button !== 0) return;
      busy = true;
      dragged = false;
      const page = root.closest<HTMLElement>('.nb-body');
      const swipes = down.pointerType === 'touch' && word.from === undefined && !!page && page.scrollHeight > page.clientHeight + 1;
      const start = toStagePoint(stage, down.clientX, down.clientY);
      const box = el.getBoundingClientRect();
      const middle = toStagePoint(stage, box.left + box.width / 2, box.top + box.height / 2);
      let at: [number, number] = [down.clientX, down.clientY];
      let ghost: HTMLElement | undefined;
      let over: HTMLElement | undefined;
      let frame = 0;

      const follow = () => {
        if (!ghost) return;
        const [x, y] = toStagePoint(stage, ...at);
        ghost.style.translate = `calc(${middle[0] + x - start[0]}px - 50%) calc(${middle[1] + y - start[1]}px - 50%)`;
        const now = blankAt(...at);
        if (now === over) return;
        over?.classList.remove('over');
        over = now;
        over?.classList.add('over');
      };
      const scroll = () => {
        if (page && dragged) {
          const r = page.getBoundingClientRect();
          const y = toStagePoint(stage, ...at)[1];
          const ends = [toStagePoint(stage, r.left, r.top)[1], toStagePoint(stage, r.right, r.bottom)[1]];
          const [top, bottom] = [Math.min(...ends), Math.max(...ends)];
          const was = page.scrollTop;
          if (y < top + EDGE) page.scrollTop -= 9;
          else if (y > bottom - EDGE) page.scrollTop += 9;
          if (page.scrollTop !== was) follow();
        }
        frame = requestAnimationFrame(scroll);
      };
      const lift = () => {
        ghost = h('div', { class: `${el.className.replace(/\b(blank|filled|selected)\b/g, '')} chip word-ghost`, 'aria-hidden': 'true' }, el.textContent);
        (root.closest('.notebook') ?? stage).append(ghost);
        el.classList.add('lifted');
        follow();
        frame = requestAnimationFrame(scroll);
      };
      const hold = swipes ? window.setTimeout(lift, HOLD_MS) : 0;

      const move = (e: PointerEvent) => {
        if (e.pointerId !== down.pointerId) return;
        at = [e.clientX, e.clientY];
        const [x, y] = toStagePoint(stage, ...at);
        if (!dragged && Math.hypot(x - start[0], y - start[1]) >= LIFT) {
          if (!ghost && swipes) return end(); // a swipe: leave it to scroll
          if (!ghost) lift();
          dragged = true;
        }
        follow();
      };
      // Once a word is in hand the page mustn't scroll away under it.
      const still = (e: TouchEvent) => {
        if ((ghost || !swipes) && e.cancelable) e.preventDefault();
      };
      const end = () => {
        clearTimeout(hold);
        cancelAnimationFrame(frame);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        el.removeEventListener('touchmove', still);
        ghost?.remove();
        over?.classList.remove('over');
        el.classList.remove('lifted');
        busy = false;
      };
      const up = (e: PointerEvent) => {
        if (e.pointerId !== down.pointerId) return;
        const to = blankAt(e.clientX, e.clientY)?.dataset.blank;
        end();
        if (dragged && root.isConnected && (to === undefined || to !== word.from)) word.drop(to);
      };
      const cancel = (e: PointerEvent) => {
        if (e.pointerId === down.pointerId) end();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      el.addEventListener('touchmove', still, { passive: false });
      // Keeps a mouse that leaves the window from leaving the word hanging.
      el.setPointerCapture(down.pointerId);
    });
  };
}
