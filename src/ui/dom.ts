type Attrs = Record<string, string | number | boolean | ((e: Event) => void) | undefined>;
type Child = Node | string | null | undefined | false;

/** Tiny element builder: h('button', { class: 'card', onclick: fn }, 'Label') */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style' && typeof v === 'string') el.setAttribute('style', v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Resolves on the next click/tap on `el` (or Enter/Space anywhere). */
export function nextTap(el: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    // Ignore the very click that caused this wait (it may still be bubbling).
    const since = performance.now();
    const done = () => {
      el.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      resolve();
    };
    const onClick = (e: Event) => {
      if (e.timeStamp < since) return;
      e.stopPropagation();
      done();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < since) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        done();
      }
    };
    el.addEventListener('click', onClick);
    window.addEventListener('keydown', onKey);
  });
}

/**
 * A screen point (clientX, clientY) in 1280x720 stage pixels. Works when the
 * stage is scaled, and when it's turned 90° on a phone held upright.
 */
export function toStagePoint(stage: HTMLElement, clientX: number, clientY: number): [number, number] {
  const r = stage.getBoundingClientRect();
  const s = Number(stage.dataset.scale) || r.width / 1280;
  const dx = clientX - (r.left + r.width / 2);
  const dy = clientY - (r.top + r.height / 2);
  return stage.dataset.turned === 'true' ? [640 + dy / s, 360 - dx / s] : [640 + dx / s, 360 + dy / s];
}
