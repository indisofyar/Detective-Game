// The art manifest: the only place the game learns where pictures live.
//
// To swap a picture, either overwrite the file at the path below with your new
// art (same name), or point the key at a new file. PNG, JPG, WebP and SVG all
// work. Paths are relative to public/.
//
// See ART.md for sizes, and run the game with ?debug to see each key on screen.

export const art = {
  // Backgrounds: 1280x720 (or any 16:9; they are drawn to fill the stage)
  'bg.trattoria': 'art/backgrounds/trattoria.svg',
  'bg.mall-entrance': 'art/backgrounds/mall-entrance.svg',
  'bg.mall-entrance-dark': 'art/backgrounds/mall-entrance-dark.svg',
  'bg.food-court': 'art/backgrounds/food-court.svg',

  // Characters standing in a scene: transparent, about 420x640, feet at the bottom
  'sprite.gerald': 'art/characters/gerald.svg',
  'sprite.mortimer': 'art/characters/mortimer.svg',

  // Dialogue portraits: square, about 400x400, one per mood
  'portrait.tabby.neutral': 'art/characters/tabby-neutral.svg',
  'portrait.tabby.worried': 'art/characters/tabby-worried.svg',
  'portrait.tabby.smug': 'art/characters/tabby-smug.svg',
  'portrait.gerald.neutral': 'art/characters/gerald-neutral.svg',
  'portrait.gerald.sleepy': 'art/characters/gerald-sleepy.svg',
  'portrait.gerald.nervous': 'art/characters/gerald-nervous.svg',
  'portrait.mortimer.neutral': 'art/characters/mortimer-neutral.svg',
  'portrait.mortimer.nervous': 'art/characters/mortimer-nervous.svg',
  'portrait.mortimer.proud': 'art/characters/mortimer-proud.svg',

  // Flash photos: 480x400 (6:5), shown inside an instant-photo frame
  'photo.bill': 'art/photos/bill.svg',
  'photo.phone': 'art/photos/phone.svg',
  'photo.clock': 'art/photos/clock.svg',
  'photo.checklist': 'art/photos/checklist.svg',
  'photo.tablecloth': 'art/photos/tablecloth.svg',
  'photo.mortimer-apron': 'art/photos/mortimer-apron.svg',
  'photo.gerald-cheek': 'art/photos/gerald-cheek.svg',
  'photo.footprints': 'art/photos/footprints.svg',
  'photo.dinner-1': 'art/photos/dinner-1.svg',
  'photo.dinner-2': 'art/photos/dinner-2.svg',
  'photo.dinner-3': 'art/photos/dinner-3.svg',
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
