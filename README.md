# Bach to Bach

Learn the piano by playing tunes you already know. 22 levels in 5 worlds, in the browser.

## Run it

The web game has no build step. Serve the folder and open it:

```sh
cd apps/web
python3 -m http.server 8000   # then open http://localhost:8000
node --test                   # rules and level tests
```

Open `levels.html?unlock=all` to try every level without earning stars, and `?unlock=off` to go back.

## Add a level

Add an entry to a world in `apps/web/scripts/levels.js`:

```js
{
  id: "my-tune",
  title: "My Tune",
  composer: "Somebody",
  bpm: 120,
  story: "One or two sentences shown before playing.",
  success: "Shown when the level is passed.",
  piece: "C4 D4 E4:2 | r:.5 F#4:.5 G4:3",
}
```

`C4` lasts one beat, `E4:2` two beats, `r` is a rest, and `|` ends a phrase. The map, the clock, the keyboard
size and the picture are worked out from the melody. The tests check that the level can be played.

## Where things are

| File in `apps/web/scripts` | What it does |
|---|---|
| `levels.js` | The level catalogue |
| `engine.js` | Rules: notes, scoring, modes, stars, clock |
| `progress.js` | Saved stars and unlocking |
| `game.js`, `audio.js` | The game screen and the sound |
| `map.js` | The level map |

See [architecture.md](architecture.md) for the planned backend and mobile apps.
