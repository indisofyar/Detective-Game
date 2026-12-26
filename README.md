# Locked in at Closing

A cosy detective game. Tabitha "Tabby" Moretti, a cat, wakes up under a table in
a dark Italian restaurant inside Starlight Mall. Everyone has gone and the mall
is locked until 9 am.

This is the **first playable slice**: about five minutes, two rooms, in the
"rough grain" style picked from the Tabby design exploration. You walk Tabby
around each room (keys or tap-to-walk) and interact with what's in reach, in
the spirit of Duck Detective, rather than pointing and clicking.

| Room | What it tests |
| --- | --- |
| Cold open | Dinner with Bea, a dropped earring, a bump on the head |
| La Dolce Notte (the trattoria) | Walking, looking, choices (push the glass?), photos of the clues, the case page "The Clue of the Missing Earring" |
| Starlight Mall main entrance | Meeting Gerald, the night guard who only cares about his Wordwheel, and leaving to explore the mall |

The story follows the Script tab of the "Locked in at Closing" doc, scenes 1 and
2. The restaurant's painting is `bg.trattoria-round`; where its windows, doors
and furniture are is in `src/ui/restaurant.ts`.

Two later rooms are built but **contained**: no other room leads to them,
and playing them never touches the save. Open them from the Chapters screen
(under "Other rooms"), or by address:
`?scene=dead-cute` (Zoe's emo store) and `?scene=sports-store` (Freya). Their
text is in `src/content/stores.ts` and their rooms in `src/ui/stores3d.ts`. To
replace a picture, `python3 tools/fit-art.py new.png public/art/<file>` fits the
new one to the old one's size.

Controls: arrow keys or WASD to walk, Space/Enter/E to interact with the
nearest thing, N for the notebook, M to mute sound. On a phone, tap the floor
to walk and tap a thing to walk up to it and use it.

## Play it

```sh
npm install
npm run dev        # http://localhost:5173, also on your phone via the Network URL
```

Handy URL options: `?debug` outlines hotspots and the walkable floor,
`?scene=mall-entrance` jumps to a room, and `?scene=mall-entrance&words=all` gives you every notebook word.

To test, build and publish `main` to GitHub Pages, run the workflow by hand:
Actions > Build and deploy > Run workflow (after the one-time setting in
Settings > Pages > Source: GitHub Actions). Pushes don't start it.

## Play it as an iOS app

`ios/` is an Xcode project that wraps the built game (Capacitor 8). It needs a
Mac with Xcode 26 or newer, and Node 22 or newer. It runs on iOS 16.4 and up.

```sh
npm install
npm run ios        # builds the game, copies it into the app, opens Xcode
```

In Xcode, pick a simulator or your iPhone at the top and press Run. For a real
iPhone, first choose your team once under App > Signing & Capabilities. If Xcode
says the bundle identifier is taken, change it there and in
`capacitor.config.json`.

Releasing it is covered in `RELEASE-IOS.md`.

After changing the game, run `npm run ios:sync` and press Run again. The app is
landscape only. Its icon and launch image are in `ios/App/App/Assets.xcassets`.

## How it's built

TypeScript and Vite. Each room is an illustrated isometric diorama drawn with
three.js (`src/ui/room3d.ts`): a painted room plate, cut-out furniture and
paper standees sorted by depth. Positions on the floor are (u, v) from 0 to 1,
furniture has a footprint Tabby walks around (tap-to-walk finds a path), and
each thing you can use has a tap area and a spot Tabby walks to. The UI
(captions, talk cards, notebook) is plain HTML and CSS on top. Phones always
play in landscape: the game turns itself sideways if the phone is upright. The
room is drawn past the 1280 x 720 stage to the edges of the screen (`src/ui/view.ts`).
What lights each room is in `src/ui/room-lights.ts`, and `src/ui/lighting.ts` turns it
into light and shadows.

```
src/
  content/        everything the player reads and sees, as data
    scenes.ts         rooms (floor band, spawn, hotspots, characters, exits), cold open
    conversations.ts  card conversations, one block per character
    deductions.ts     case pages with blanks
    photos.ts         photos Tabby takes of clues, each with a sentence to build
    words.ts          every notebook word chip
    sounds.ts         sound effect manifest: key -> file in public/sfx
    characters.ts     names, colours, portraits per mood
    art.ts            the art manifest: key -> file
  engine/         game state, conditions, deduction checking (no DOM)
  ui/             the scene, caption box, photos, talk view, notebook
  style/          theme.css (Night film tokens) and game.css
public/art/       generated art in the rough-grain style (see ART.md to swap it)
ios/              the iOS app project (Capacitor), landscape and full screen
tools/            key-green.py (cuts out green-screen art), the prop SVG generator
tests/            content checks (vitest) and a browser playthrough
```

### Writing content

Story changes rarely need code. A conversation card looks like this:

```ts
{
  id: 'doors',
  label: 'The jammed doors',
  lines: [
    { who: 'gerald', text: 'They’re old clankers, from the 80s.' },
    { who: 'tabby', mood: 'worried', text: 'What am I supposed to do till then?' },
  ],
  then: [{ give: ['lockdown'] }],
}
```

When Tabby looks at something worth keeping, she says “I better document this”
and a photo goes into her notebook. To add one, put `{ photo: 'my-photo' }` in a
hotspot's `look` and describe it in `photos.ts`: the picture, and a sentence with
gaps for the player to fill with word chips. She only takes each photo once.

`npm test` checks that every word, art key, scene and speaker referenced in the
content exists, and that every case page can be solved.

## Tests

```sh
npm test                                   # content and logic checks
npm run build && npx vite preview --port 4173 &
node tests/e2e/playthrough.mjs http://localhost:4173/   # plays start to finish, saves screenshots
node tests/e2e/stores.mjs http://localhost:4173/        # plays the two contained stores
```

## Not in this slice yet

The rest of the mall (Dead Cute, the sports store, the golden fountain), more
than one save slot, and anything after Tabby leaves the main entrance.
