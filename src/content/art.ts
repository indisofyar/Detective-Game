// The art manifest: the only place the game learns where pictures live.
//
// To swap a picture, either overwrite the file at the path below with your new
// art (same name), or point the key at a new file. PNG, JPG, WebP and SVG all
// work. Paths are relative to public/.
//
// See ART.md for sizes, and run the game with ?debug to see each key on screen.

export const art = {
  // Backgrounds: one walkable room each, about 21:9 (drawn 720px tall in game)
  'bg.trattoria': 'art/backgrounds/trattoria.jpg',
  'bg.mall-entrance': 'art/backgrounds/mall-entrance.jpg',
  'bg.mall-entrance-dark': 'art/backgrounds/mall-entrance-dark.jpg',

  // Small things drawn on top of a background (so they can be tapped and swapped)
  'prop.bill': 'art/props/bill.svg',
  'prop.phone': 'art/props/phone.svg',

  // Characters in a room: transparent PNG, feet at the bottom edge
  'sprite.tabby': 'art/characters/tabby-front.png',
  'sprite.tabby.walk': 'art/characters/tabby-side.png',
  'sprite.gerald': 'art/characters/gerald.png',

  // Dialogue portraits: transparent PNG, head and shoulders, one per mood
  'portrait.tabby.neutral': 'art/characters/tabby-neutral.png',
  'portrait.tabby.worried': 'art/characters/tabby-worried.png',
  'portrait.tabby.smug': 'art/characters/tabby-smug.png',
  'portrait.gerald.neutral': 'art/characters/gerald-neutral.png',
  'portrait.gerald.sleepy': 'art/characters/gerald-sleepy.png',
  'portrait.gerald.nervous': 'art/characters/gerald-nervous.png',

  // Flash photos: 5:4, shown inside an instant-photo frame
  'photo.bill': 'art/photos/bill-b3.svg',
  'photo.phone': 'art/photos/phone.jpg',
  'photo.checklist': 'art/photos/checklist.jpg',
  'photo.tablecloth': 'art/photos/tablecloth.jpg',
  'photo.gerald-cheek': 'art/photos/gerald-cheek.svg',
  'photo.dinner-1': 'art/photos/dinner-1.jpg',
  'photo.dinner-2': 'art/photos/dinner-2.jpg',
  'photo.dinner-3': 'art/photos/dinner-3.jpg',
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
