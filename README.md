# Bach to Bach

Learn the piano by playing tunes you already know. 22 levels in 5 worlds, in the browser.

## Play it

GitHub Pages serves the `master` branch as it is, with no build step. The page at the root sends visitors to `apps/web`.

The 22 built-in levels need nothing else. To make a level from a song name, GitHub Pages has no server that could keep
a secret, so the player adds their own Claude API key. It stays in their browser and goes straight to Claude.

After the first visit it also runs with no connection, and can be installed on a phone or a computer. Only making a new
song needs the internet.

## What you can do

- **Four modes**: Practice, Normal, Virtuoso, and Rhythm, where the notes fall at the speed of the music.
- **Practise the hard bit**: after a run, the phrase you missed most comes back slowly, then faster.
- **Unlock all levels** with one button on the level page, or earn them with stars.
- **Chosen once**: mode, speed, easy version, note names and view are set on the level page and used for every song.
- **Falling notes or sheet music** with bars, key and time signatures, and with C D E, Do Ré Mi or no names.
- **Easy version** of any level with quick notes or black keys.
- **Both hands**: a bass note for each bar, worked out from the melody.
- **Challenge a friend** with a link that holds your score, and the song if it is one of yours.
- **Take your songs and stars** to another device with a file.
- **Fix a note** in a song the engine made.

## Run it

```sh
npm install
npm test                              # rules, levels and song engine
npm run e2e -w @bachtobach/web        # the game in a real browser
cd apps/web && python3 -m http.server 8000   # same as GitHub Pages
```

There is also a small server, for when the song engine should work without players having a key:

```sh
ant auth login                      # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm start -w @bachtobach/api        # then open http://localhost:3001
```

The libraries in `apps/web/vendor` are built from npm with `npm run vendor`.

## Any song, from its name

Type a name on the level page and the song engine makes a level:

1. A song that is already in the game opens straight away.
2. Otherwise Claude is asked. It searches the web for the notes and writes the melody bar by bar.
3. Code checks the answer: every bar must add up, and the range must fit the keyboard. Mistakes go back to Claude to fix.
4. The melody is moved to the keys with the fewest black notes, cut into phrases and saved in "My songs".

If Claude is not sure of the melody, the game says so, and if it can't find it, no level is made.

New songs cost money. With the server, it keeps each one (`SONG_CACHE_FILE`) and limits new ones: `SONGS_PER_HOUR` for a
visitor (10) and `SONGS_PER_DAY` in total (200). Behind a load balancer, set `TRUST_PROXY=1`.

### How right are the melodies?

`npm run measure -w @bachtobach/api` asks the engine for songs that are already in the game, and compares its melodies with
ours, whatever the key. It says how many are right and keeps the misses in `apps/api/.cache/measure.json`. It asks for five
songs, or as many as you say: `npm run measure -w @bachtobach/api -- 22`. Every song is a paid request to Claude.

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
| `engine.js`, `rhythm.js` | Rules: notes, scoring, modes, stars, clock, timing |
| `easy.js` | The easy version of a melody |
| `hands.js` | The left hand |
| `score.js`, `stave.js` | Sheet music: key, bars and spelling, and the drawing |
| `edit.js`, `editor.js` | Changing a melody, and the page for it |
| `challenge.js` | Links with a score to beat |
| `progress.js` | Saved stars and unlocking |
| `level-maker.js` | What Claude is asked, and the checks on its answer |
| `songs.js` | "My songs", and the call to the song engine |
| `game.js`, `audio.js` | The game screen and the sound |
| `backup.js` | The file that takes songs and stars to another device |
| `map.js` | The level map |
| `offline.js`, `../sw.js` | Install and offline play. A new file must be added to the list in `sw.js`: a test checks it |

The server is `apps/api/src/song-engine.mjs`.

See [architecture.md](architecture.md) for the planned backend and mobile apps.

## Pictures

The five original level pictures came with the first version of the game, and their rights have not been checked. The other seventeen are public domain works from
[The Metropolitan Museum of Art's Open Access collection](https://www.metmuseum.org/hubs/open-access), named in `levels.js`
and on each level's start screen.
