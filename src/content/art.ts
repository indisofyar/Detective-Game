// The art manifest: the only place the game learns where pictures live.
// Every entry is preloaded and decoded upfront before the game starts.

export const art = {
  // The round restaurant (2500 x 1406, shown at 1920 x 1080; layout in src/ui/restaurant.ts)
  'bg.trattoria-round': 'art/backgrounds/trattoria-round.jpg',

  // Empty B3 torn-paper isometric diorama room plates (16:9, A/B hand-drawn boil frames)
  'bg.trattoria': 'art/backgrounds/trattoria.jpg',
  'bg.trattoria.b': 'art/backgrounds/trattoria-b.jpg',
  'bg.mall-entrance': 'art/backgrounds/mall-entrance.jpg',
  'bg.mall-entrance.b': 'art/backgrounds/mall-entrance-b.jpg',
  'bg.mall-entrance-dark': 'art/backgrounds/mall-entrance-dark.jpg',

  // The mall's main hall in two halves, and what stands in it (layout in src/ui/mall.ts)
  'bg.mall-left': 'art/backgrounds/mall-left.jpg',
  'bg.mall-right': 'art/backgrounds/mall-right.jpg',
  'prop.mall-hall-fountain': 'art/mall/fountain.png',
  'prop.mall-hall-painting': 'art/mall/painting-covered.png',
  'prop.mall-hall-palm': 'art/mall/palm.png',
  'prop.mall-hall-bench': 'art/mall/bench.png',
  'prop.mall-hall-directory': 'art/mall/directory.png',
  'prop.mall-hall-bin': 'art/mall/bin.png',

  // B3 depth-sorted isometric foreground prop cutouts (transparent PNG)
  'prop.table-clues': 'art/b3/table-clues.png',
  'prop.table-stir-1': 'art/b3/stir-1.png',
  'prop.table-stir-3': 'art/b3/stir-3.png',
  'prop.table-stir-3-front': 'art/b3/stir-3-front.png', // the same, with the gap under the cloth cut out
  'prop.table-candle': 'art/b3/table-candle.png',
  'prop.table-shakers': 'art/b3/table-shakers.png',
  'prop.table-meal': 'art/b3/table-meal.png',
  plaque: 'art/b3/plaque.png',
  'closeup.desk': 'art/b3/checklist-desk.jpg',
  'closeup.clipboard': 'art/b3/checklist-clipboard.png',
  'closeup.envelope': 'art/b3/checklist-envelope.png',
  'prop.dessert-trolley': 'art/b3/dessert-trolley.png',
  'prop.coat-stand': 'art/b3/coat-stand.png',
  'prop.wine-rack': 'art/b3/wine-rack.png',
  'wall.volcano': 'art/b3/wall-volcano.png',
  'wall.gondola': 'art/b3/wall-gondola.png',
  'wall.ottavio': 'art/b3/wall-ottavio.png',
  // Tabby and Bea's dinner in the cold open: the same table each time, so it can be swapped
  'prop.dinner-happy': 'art/b3/dinner-happy.png',
  'prop.dinner-waiting': 'art/b3/dinner-waiting.png',
  'prop.dinner-both': 'art/b3/dinner-both.png',
  'prop.dinner-tabby': 'art/b3/dinner-tabby.png',
  'prop.dinner-under-1': 'art/b3/under-1.png',
  'prop.dinner-under-2': 'art/b3/under-2.png',
  'prop.dinner-under-3': 'art/b3/under-3.png',
  // Her empty seat, and Tabby on her own, for when she slides under the table
  'prop.dinner-table': 'art/b3/dinner-table.png',
  'prop.dinner-seat': 'art/b3/dinner-seat.png',
  'prop.earring': 'art/b3/earring.png',
  'prop.mall-bench': 'art/b3/mall-bench.png',
  'prop.mall-palm': 'art/b3/mall-palm.png',
  'prop.water-glass': 'art/b3/glass-full.png',
  'prop.glass-empty': 'art/b3/glass-empty.png',
  'prop.glass-splash': 'art/b3/glass-splash.png',
  'prop.glass-puddle': 'art/b3/glass-puddle.png',
  'prop.staff-photo': 'art/b3/staff-photo.png',
  'prop.kitchen-door': 'art/b3/kitchen-door.png',
  'prop.security-desk': 'art/b3/security-desk.png',
  'ui.kitty-cover': 'art/ui/kitty-cover.png',

  // Legacy prop keys kept for content test compatibility
  'prop.bill': 'art/props/bill.svg',
  'prop.phone': 'art/props/phone.svg',

  // B3 paper-cutout character standees (transparent PNG with cream sticker border)
  'sprite.tabby': 'art/characters/tabby-front.png',
  'sprite.tabby.idle.blink': 'art/characters/tabby-idle-blink.png',
  'sprite.tabby.idle.tail': 'art/characters/tabby-idle-tail.png',
  'sprite.tabby.crawl-1': 'art/characters/tabby-crawl-1.png',
  'sprite.tabby.crawl-2': 'art/characters/tabby-crawl-2.png',
  'sprite.tabby.sit-dazed': 'art/characters/tabby-sit-dazed.png',
  'sprite.tabby.stretch-down': 'art/characters/tabby-stretch-down.png',
  'sprite.tabby.stretch-up': 'art/characters/tabby-stretch-up.png',
  'sprite.tabby.walk': 'art/characters/tabby-side.png',
  'sprite.tabby.walk.1': 'art/characters/tabby-walk-1.png',
  'sprite.tabby.walk.2': 'art/characters/tabby-walk-2.png',
  'sprite.tabby.walk.3': 'art/characters/tabby-walk-3.png',
  'sprite.tabby.walk.4': 'art/characters/tabby-walk-4.png',
  'sprite.tabby.walk.5': 'art/characters/tabby-walk-5.png',
  'sprite.tabby.walk.6': 'art/characters/tabby-walk-6.png',
  'sprite.tabby.walk.7': 'art/characters/tabby-walk-7.png',
  'sprite.tabby.walk.8': 'art/characters/tabby-walk-8.png',
  'sprite.tabby.walk.2.blink': 'art/characters/tabby-walk-2-blink.png',
  'sprite.tabby.walk.6.blink': 'art/characters/tabby-walk-6-blink.png',
  'sprite.gerald': 'art/characters/gerald.png',
  'sprite.bea': 'art/characters/bea-seated.png',
  'sprite.roz': 'art/characters/roz-seated.png',
  'sprite.dot': 'art/characters/dot-seated.png',

  // B3 dialogue portraits (transparent PNG, head and shoulders, one per mood)
  'portrait.tabby.neutral': 'art/characters/tabby-neutral.png',
  'portrait.tabby.happy': 'art/characters/tabby-happy.png',
  'portrait.tabby.worried': 'art/characters/tabby-worried.png',
  'portrait.tabby.smug': 'art/characters/tabby-smug.png',
  'portrait.gerald.neutral': 'art/characters/gerald-neutral.png',
  'portrait.gerald.sleepy': 'art/characters/gerald-sleepy.png',
  'portrait.gerald.nervous': 'art/characters/gerald-nervous.png',
  'portrait.bea.neutral': 'art/characters/bea-neutral.png',
  'portrait.roz.neutral': 'art/characters/roz-neutral.png',
  'portrait.dot.neutral': 'art/characters/dot-neutral.png',

  // B3 crayon & coloured-pencil Polaroid flash photos
  'photo.bill': 'art/photos/bill.jpg',
  'photo.phone': 'art/photos/phone.jpg',
  'photo.checklist': 'art/photos/checklist.jpg',
  'photo.tablecloth': 'art/photos/tablecloth.jpg',
  'photo.gerald-cheek': 'art/photos/gerald-cheek.jpg',
  'photo.paintings': 'art/photos/paintings.jpg',
  // Tabby's photo collection (src/content/photos.ts), 900 x 750
  'photo.clue-earring': 'art/photos/clue-earring.jpg',
  'photo.clue-checklist': 'art/photos/clue-checklist.jpg',
  'photo.clue-rent-notice': 'art/photos/clue-rent-notice.jpg',
  'photo.clue-ottavio': 'art/photos/clue-ottavio.jpg',
  'photo.clue-door-panel': 'art/photos/clue-door-panel.jpg',
  'photo.dinner-1': 'art/photos/dinner-1.jpg',
  'photo.dinner-2': 'art/photos/dinner-2.jpg',
  'photo.dinner-3': 'art/photos/dinner-3.jpg',

  // The contained stores (src/content/stores.ts).
  'bg.dead-cute': 'art/backgrounds/dead-cute.jpg',
  'prop.dj-deck': 'art/b3/dj-deck.png',
  'prop.dance-floor': 'art/b3/dance-floor.png',
  'prop.clothes-rack': 'art/b3/clothes-rack.png',
  'sprite.zoe': 'art/characters/zoe.png',
  'portrait.zoe.neutral': 'art/characters/zoe-neutral.png',
  'portrait.zoe.excited': 'art/characters/zoe-excited.png',
  'portrait.zoe.sheepish': 'art/characters/zoe-sheepish.png',
  'bg.sports-store': 'art/backgrounds/sports-store.jpg',
  'prop.shoe-pyramid': 'art/b3/shoe-pyramid.png',
  'prop.shoe-box': 'art/b3/shoe-box.png',
  'prop.store-ladder': 'art/b3/store-ladder.png',
  'prop.ball-baskets': 'art/b3/ball-baskets.png',
  'sprite.freya': 'art/characters/freya.png',
  'portrait.freya.neutral': 'art/characters/freya-neutral.png',
  'portrait.freya.startled': 'art/characters/freya-startled.png',
  'portrait.freya.distressed': 'art/characters/freya-distressed.png',
} as const satisfies Record<string, string>;

export type ArtKeyName = keyof typeof art;

export function artUrl(key: string): string {
  const path = (art as Record<string, string>)[key];
  if (!path) {
    console.warn(`[art] no entry for "${key}" in src/content/art.ts`);
    return '';
  }
  return import.meta.env.BASE_URL + path;
}
