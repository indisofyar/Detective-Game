# Swapping the art

All art in this slice is placeholder, drawn in the **Night film** direction
(teal shadows, sodium-orange light, red halation, grain, rough hand-drawn lines).
It is built so you can replace any picture without touching game code.

## The short version

1. Find the picture's key with `?debug` (e.g. `http://localhost:5173/?debug`),
   which outlines every hotspot and character on screen.
2. Look up the key in [`src/content/art.ts`](src/content/art.ts) to get its file.
3. Drop your new file in `public/art/` with the same name, **or** point the key
   at a new file (PNG, JPG, WebP or SVG all work).

That's it. If the new picture is framed differently, nudge the hotspot boxes
in [`src/content/scenes.ts`](src/content/scenes.ts) (they are percentages of the
screen: `[left, top, width, height]`) and check with `?debug` again.

## Sizes

| Kind | Keys | Size | Notes |
| --- | --- | --- | --- |
| Backgrounds | `bg.*` | 1280×720 (16:9) | Drawn to fill the screen. Export at 2560×1440 for crisp phones. |
| Standing characters | `sprite.*` | about 420×640, transparent | Feet at the bottom edge. Scaled to fit their box in the scene. |
| Dialogue portraits | `portrait.<who>.<mood>` | square, 400×400 or larger | One per mood. Every character needs `neutral`. |
| Flash photos | `photo.*` | 480×400 (6:5) | Shown inside the instant-photo frame. The dinner photos are meant to be blurry. |

Moods currently used: Tabby `neutral`, `worried`, `smug`; Gerald `neutral`,
`sleepy`, `nervous`; Mortimer `neutral`, `nervous`, `proud`. Add a mood by adding
a key here and in [`src/content/characters.ts`](src/content/characters.ts).

## The look that isn't in the pictures

Grain, vignette, halation glow, colours and fonts live in
[`src/style/theme.css`](src/style/theme.css) as variables. A different art
direction (for example the lighter "02B Night film, light" board) is a new
copy of that file, not a rewrite.

## Regenerating the placeholders

`npm run art:placeholders` redraws every placeholder from
[`tools/make-placeholders.mjs`](tools/make-placeholders.mjs). It **overwrites**
`public/art/**/*.svg`, so don't run it after you've dropped real art in with the
same names (or delete those entries from the script first).
