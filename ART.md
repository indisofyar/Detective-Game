# Swapping the art

The art is generated in the **rough grain** direction chosen from the Tabby
design exploration: dark teal shadows, warm sodium-orange light, red neon
accents, heavy grain and rough ink lines. Keep new pictures in that palette
(see the variables in [`src/style/theme.css`](src/style/theme.css)). Every
picture can be replaced without touching game code.

## The short version

1. Find the picture's key with `?debug`, which outlines every hotspot,
   character and the walkable floor band.
2. Look up the key in [`src/content/art.ts`](src/content/art.ts) to get its file.
3. Drop your new file in `public/art/` with the same name, **or** point the key
   at a new file (PNG, JPG, WebP or SVG all work).

If a new background is framed differently, nudge positions in
[`src/content/scenes.ts`](src/content/scenes.ts). They are world pixels on a
room 720 px tall: hotspots are `rect: [x, y, w, h]`, characters stand with
their feet at `at: [x, y]`, and `floor: { top, bottom }` is the band Tabby can
walk in. `stand` is where Tabby walks to before using a hotspot.

## Sizes

| Kind | Keys | Size | Notes |
| --- | --- | --- | --- |
| Room backgrounds | `bg.*` | 1584×672 or wider, about 2.36:1 | Scaled to 720 px tall (1697 px wide), the camera scrolls across. |
| Walking sprites | `sprite.*` | transparent PNG, about 720 px tall | Feet at the bottom edge. Tabby has a front (idle) pose, and 8 side-view walk pictures cut from `tools/tabby-walk.jpeg` (painted in Gemini) by `python3 tools/tabby-walk.py`, which `src/ui/walk-rig.ts` bends a little so no two steps match; `spriteFaces` says which way the art faces. |
| Dialogue portraits | `portrait.<who>.<mood>` | transparent PNG, 600 px tall (Tabby 540) | Head and shoulders, for the round pictures in captions. Every character needs `neutral`. Where the eyes are is in `src/ui/portrait.ts`: add a line there for a new one. |
| Conversation figures | `figure.<who>.<mood>` | transparent WebP, 700 to 1200 px tall | From the waist up, cut straight across at the bottom, never straight on: turned to one side, with an arm or a prop reaching toward the box. With a cream outline 6 px wide on the stage, drawn into the picture. One for every mood of anyone who has a conversation. Eyes, reach and direction go in `FIGURES` in `src/ui/portrait.ts`. |
| Flash photos | `photo.*` | JPG up to 800 px | Shown inside the instant-photo frame. The dinner photos are meant to be blurry. |
| Props | `prop.*` | SVG or PNG | Small things laid on the background (the bill, the phone). |

Moods used: Tabby `neutral`, `worried`, `smug`; Gerald `neutral`, `sleepy`,
`nervous`.

## Cutting out generated art

Image models draw characters on a flat green background. Cut them out with:

```sh
python3 tools/key-green.py source.png public/art/characters/out.png 720
```

The third argument is the height to scale to (720 for sprites, 600 for
portraits). Add `sig` as a fourth argument to clear a signature in the bottom
corner.

## The Mona Lizard

The painting itself is `tools/mona-lizard.jpeg` (made in Gemini). It is seen in
three pictures: the newspaper, the mended case and the open galleon. To change it,
swap that file and run `python3 tools/mona-lizard.py tools/mona-lizard.jpeg`.

## The look that isn't in the pictures

Grain, vignette, halation glow, the neon glow at the end, colours and fonts live
in [`src/style/theme.css`](src/style/theme.css) and
[`src/style/game.css`](src/style/game.css).

`npm run art:placeholders` redraws only the prop SVGs and the Gerald cheek
photo from [`tools/make-placeholders.mjs`](tools/make-placeholders.mjs).

Rooms seen in daylight stand on sunset peach paper (`--paper` in `theme.css`). A new
painting on cream paper is changed over with `tools/paper-colour.py`. Rooms only seen
by night keep their cream paper: the lights darken it to blue-grey.
