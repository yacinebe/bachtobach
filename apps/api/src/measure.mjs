// How right are the melodies that the song engine makes? Asks it for songs whose melody is already in the game, and compares.
//
//   npm run measure -w @bachtobach/api             five songs
//   npm run measure -w @bachtobach/api -- 22       all of them
//   npm run measure -w @bachtobach/api -- zelda    one of them
//
// Every song is a paid request to Claude. The answers go to .cache/measure.json, to look at the misses.

import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { betaTool } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { askClaude, BadMelody, SongNotFound } from "../../web/scripts/level-maker.js";
import { levels } from "../../web/scripts/levels.js";
import { compare, isRight } from "./compare.mjs";

const AT_ONCE = 3;
const wanted = process.argv[2] ?? "5";
const count = Number(wanted);
// Spread over the five worlds, rather than the first ones.
const songs = Number.isInteger(count) && count > 0
  ? levels.filter((_, i) => Math.floor((i * count) / levels.length) !== Math.floor(((i - 1) * count) / levels.length))
  : levels.filter((level) => level.id === wanted);
if (!songs.length) {
  console.error(`No level is called "${wanted}".`);
  process.exit(1);
}

const client = new Anthropic();
const model = process.env.SONG_MODEL;
const results = [];
const percent = (value) => `${Math.round(value * 100)}%`.padStart(4);

async function measure({ id, title, composer, piece }) {
  try {
    const made = await askClaude({ client, betaTool, model }, `${title}, ${composer}`);
    const closeness = compare(piece, made.piece);
    results.push({ id, right: isRight(closeness), ...closeness, confidence: made.confidence, source: made.source, expected: piece, made: made.piece });
    console.log(`${isRight(closeness) ? "right" : "WRONG"}  notes ${percent(closeness.notes)}  rhythm ${percent(closeness.rhythm)}  sure: ${made.confidence.padEnd(6)}  ${title}`);
  } catch (error) {
    // One song may fail. With no key, or a wrong one, they all would.
    const aboutThisSong = error instanceof BadMelody || error instanceof SongNotFound
      || (error instanceof Anthropic.APIError && !(error instanceof Anthropic.AuthenticationError));
    if (!aboutThisSong) throw error;
    results.push({ id, right: false, error: error.message });
    console.log(`none   ${title}: ${error.message.split("\n")[0]}`);
  }
}

const queue = [...songs];
try {
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (queue.length) await measure(queue.shift());
  }));
} catch (error) {
  console.error(`Stopped: ${error.message}`);
  process.exit(1);
}

const right = results.filter((result) => result.right).length;
console.log(`\n${right} of ${results.length} right.`);
const surprises = results.filter((result) => !result.right && result.confidence === "high").length;
if (surprises) console.log(`${surprises} wrong, although Claude said it was sure.`);

const file = fileURLToPath(new URL("../.cache/measure.json", import.meta.url));
await mkdir(fileURLToPath(new URL("../.cache", import.meta.url)), { recursive: true });
await writeFile(file, JSON.stringify(results, null, 2));
console.log(`Details in ${file}`);
