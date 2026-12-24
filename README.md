# Bach to Bach

Learn the piano by playing tunes you already know. 22 levels in 5 worlds, in the browser.

## Run it

```sh
npm install
ant auth login                      # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm start -w @bachtobach/api        # then open http://localhost:3001
```

The key is only needed to make levels from a song name. Without the server, the 22 built-in levels still work from
any static host: `cd apps/web && python3 -m http.server 8000`.

Tests: `npm test`.

Open `levels.html?unlock=all` to try every level without earning stars, and `?unlock=off` to go back.

## Any song, from its name

Type a name on the level page and the song engine makes a level:

1. A song that is already in the game opens straight away.
2. Otherwise the server asks Claude, which searches the web for the notes and writes the melody bar by bar.
3. Code checks the answer: every bar must add up, and the range must fit the keyboard. Mistakes go back to Claude to fix.
4. The melody is moved to the keys with the fewest black notes, cut into phrases and saved in "My songs".

If Claude is not sure of the melody, the game says so, and if it can't find it, no level is made.

New songs cost money, so the server keeps each one (`SONG_CACHE_FILE`) and limits new ones: `SONGS_PER_HOUR` for a
visitor (10) and `SONGS_PER_DAY` in total (200). Behind a load balancer, set `TRUST_PROXY=1`.

## Add a built-in level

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
| `level-maker.js` | What Claude is asked, and the checks on its answer |
| `songs.js` | "My songs", and the call to the song engine |
| `game.js`, `audio.js` | The game screen and the sound |
| `map.js` | The level map |

The server is `apps/api/src/song-engine.mjs`.

See [architecture.md](architecture.md) for the planned backend and mobile apps.
