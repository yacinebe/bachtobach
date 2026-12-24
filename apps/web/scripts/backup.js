// Songs, stars and choices in one file, to take them to another device. The Claude API key is never in it.

import { levels } from "./levels.js";
import { mergeProgress, loadProgress } from "./progress.js";
import { readSetting, saveSetting, SETTINGS } from "./settings.js";
import { loadSongs, saveSong } from "./songs.js";

const APP = "bach-to-bach";
export const MAX_SIZE = 2_000_000;

const SONG_FIELDS = ["id", "title", "composer", "story", "success", "confidence", "source", "piece", "asked", "bpm", "bar", "pickup"];

export function writeBackup(storage) {
  return JSON.stringify({
    app: APP,
    version: 1,
    songs: loadSongs(storage).map((song) => Object.fromEntries(SONG_FIELDS.map((name) => [name, song[name]]))),
    progress: loadProgress(storage),
    settings: Object.fromEntries(Object.keys(SETTINGS).map((name) => [name, readSetting(storage, name)])),
  });
}

/**
 * Add a file to what is here. Nothing is lost: songs already here stay as they are, and the best stars win.
 * Returns how many songs were added. Throws an error with a message for the player.
 */
export function readBackup(storage, text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (data?.app !== APP || !Array.isArray(data.songs)) throw new Error("This is not a file from Bach to Bach.");

  const here = new Set(loadSongs(storage).map((song) => song.id));
  let added = 0;
  // The newest song is first in the list, and each one saved goes to the top.
  for (const song of data.songs.slice(0, 500).reverse()) {
    if (!song || here.has(song.id)) continue;
    try {
      saveSong(storage, song, song.asked);
      added++;
    } catch (error) {
      if (error?.name === "QuotaExceededError") throw new Error("This browser has no room left for more songs.");
      // Not a playable song: leave it out.
    }
  }
  const known = new Set([...levels, ...loadSongs(storage)].map((level) => level.id));
  mergeProgress(storage, data.progress, known);
  for (const name of Object.keys(SETTINGS)) {
    const value = data.settings?.[name];
    if (typeof value === "string" && Object.hasOwn(SETTINGS[name].values, value)) saveSetting(storage, name, value);
  }
  return added;
}
