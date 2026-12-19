# Locked in at Closing

A cosy detective game. Tabitha "Tabby" Moretti, a cat, wakes up under a table in
a dark Italian restaurant inside Starlight Mall. Her friends are gone and the
mall is locked until 9 am.

This is the **first playable slice**: the first five scenes, about 10 to 15
minutes, in the **Night film** art style with placeholder art.

| # | Scene | What it tests |
| --- | --- | --- |
| 1 | Wake up at La Dolce Notte | Looking, flash photos, the first small case page |
| 2 | The locked doors | Card conversations (Gerald, the night guard) |
| 3 | Food court | Flash photo on a character (Mortimer, the janitor) |
| 4 | "Why are the doors locked?" | The deduction page |
| 5 | The cliffhanger | Showing a clue to a character, then the lights go out |

## Play it

```sh
npm install
npm run dev        # http://localhost:5173, also on your phone via the Network URL
```

Handy URL options: `?debug` outlines hotspots, `?scene=food-court` jumps to a
scene, and `?scene=mall-entrance&words=all` gives you every notebook word.

Every push to `main` builds and publishes to GitHub Pages (after the one-time
setting in Settings > Pages > Source: GitHub Actions).

## How it's built

TypeScript and Vite, with plain HTML and CSS for both the scenes and the UI.
A scene here is a background, some tap targets and a caption box, which DOM
handles well and keeps the art easy to swap. If later scenes need lots of
animation, a canvas engine like Phaser can render the scene layer without
changing the content files.

```
src/
  content/        everything the player reads and sees, as data
    scenes.ts         places, hotspots, photos, exits, the cold open and cliffhanger
    conversations.ts  card conversations, one block per character
    deductions.ts     case pages with blanks
    words.ts          every notebook word chip
    characters.ts     names, colours, portraits per mood
    art.ts            the art manifest: key -> file
  engine/         game state, conditions, deduction checking (no DOM)
  ui/             the scene, caption box, camera, talk view, notebook
  style/          theme.css (Night film tokens) and game.css
public/art/       placeholder art (see ART.md to swap it)
tools/            the placeholder art generator
tests/            content checks (vitest) and a browser playthrough
```

### Writing content

Story changes rarely need code. A conversation card looks like this:

```ts
{
  id: 'doors',
  label: 'The locked doors',
  lines: [
    { who: 'gerald', text: 'New security system. Installed Monday.' },
    { who: 'tabby', mood: 'worried', text: "And tonight it didn't match." },
  ],
  then: [{ give: ['headcount', 'one-short'] }],
}
```

`npm test` checks that every word, art key, scene and speaker referenced in the
content exists, and that every case page can be solved.

## Tests

```sh
npm test                                   # content and logic checks
npm run build && npx vite preview --port 4173 &
node tests/e2e/playthrough.mjs http://localhost:4173/   # plays start to finish, saves screenshots
```

## Not in this slice yet

Sound, the iOS wrapper (Capacitor plus a TestFlight action), Tabby's full-body
art, saving more than one slot, and anything after the cliffhanger.
