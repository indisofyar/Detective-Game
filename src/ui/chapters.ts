import { chapters, rooms, type Chapter, type Room } from '../content/chapters';
import { h } from './dom';

/** The chapter screen's two halves, shared by the title screen and the pause menu. */
export function chapterColumns(onChapter: (c: Chapter) => void, onRoom: (r: Room) => void): HTMLElement {
  return h('div', { class: 'chapter-cols' },
    h('div', { class: 'chapter-col' },
      h('h3', { class: 'chapter-col-head' }, 'The story'),
      h('div', { class: 'story-grid', style: `grid-template-rows: repeat(${Math.ceil(chapters.length / 2)}, auto)` },
        ...chapters.map((c, i) =>
          h('button', { class: 'chapter-btn', onclick: () => onChapter(c) },
            h('span', { class: 'chapter-num' }, String(i + 1)),
            h('span', { class: 'chapter-text' }, h('b', {}, c.title), h('small', {}, c.sub)),
          ),
        ),
      ),
    ),
    h('div', { class: 'chapter-col' },
      h('h3', { class: 'chapter-col-head' }, 'Other rooms'),
      h('div', { class: 'room-grid' },
        ...rooms.map((r) =>
          h('button', { class: 'chapter-btn room-btn', onclick: () => onRoom(r) },
            h('span', { class: 'chapter-text' }, h('b', {}, r.title), h('small', {}, r.sub)),
          ),
        ),
      ),
    ),
  );
}
