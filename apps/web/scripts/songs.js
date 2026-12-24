// "My songs": levels made from a song name. They live in this browser.

import { parsePiece } from "./engine.js";
import { ANSWER_SCHEMA, askClaude, BadMelody, buildLevel, INSTRUCTIONS, question, slug, SongNotFound } from "./level-maker.js";
import { levels } from "./levels.js";

const KEY = "bachtobach.songs.v1";
const TEXTS = ["id", "title", "composer", "story", "success", "confidence", "source", "piece", "asked"];

function readRaw(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** The bars of a song, for the sheet music. Older songs have none, which is fine. */
function readBar({ bar, pickup }) {
  if (!Number.isInteger(bar * 2) || bar < 1 || bar > 12) return { bar: undefined, pickup: undefined };
  return { bar, pickup: pickup > 0 && pickup < bar ? pickup : 0 };
}

/** Fill in what the game needs. Returns null for anything that is not a playable level. */
export function hydrate(song) {
  try {
    if (!TEXTS.every((name) => typeof song[name] === "string") || !/^my-/.test(song.id)) return null;
    const { notes, beats } = parsePiece(song.piece);
    if (!notes.length || !(song.bpm > 0)) return null;
    return { ...song, ...readBar(song), notes, beats, color: "#ff9f5a" };
  } catch {
    return null;
  }
}

export const loadSongs = (storage) => readRaw(storage).map(hydrate).filter(Boolean);

/** `asked` is what the player typed, needed to make the same song again. */
export function saveSong(storage, level, asked = level.title) {
  const song = { bpm: Number(level.bpm), bar: level.bar, pickup: level.pickup };
  for (const name of TEXTS) song[name] = String((name === "asked" ? asked : level[name]) ?? "");
  if (!hydrate(song)) throw new Error("The song engine sent a level that can't be played.");
  storage.setItem(KEY, JSON.stringify([song, ...readRaw(storage).filter((s) => s.id !== song.id)]));
  return song;
}

export function deleteSong(storage, id) {
  storage.setItem(KEY, JSON.stringify(readRaw(storage).filter((s) => s.id !== id)));
}

/** A song that is already in the game needs no engine. */
export function fromCatalogue(title) {
  const wanted = slug(title);
  const found = levels.find((level) => slug(level.title) === wanted || level.id === wanted);
  return found ? { ...found, id: `my-${found.id}`, confidence: "high", source: "" } : null;
}

/* The player's own Claude API key, for sites with no server such as GitHub Pages. */

const KEY_NAME = "bachtobach.claude-key";
const stores = () => [window.sessionStorage, window.localStorage];

export function readKey() {
  try {
    return stores().map((store) => store.getItem(KEY_NAME)).find(Boolean) ?? "";
  } catch {
    return "";
  }
}

/** Kept until the tab closes, or in this browser when `remember` is true. An empty key forgets it. */
export function saveKey(key, remember) {
  for (const store of stores()) store.removeItem(KEY_NAME);
  if (key) (remember ? window.localStorage : window.sessionStorage).setItem(KEY_NAME, key);
}

/** There is no server here, and no key yet. */
export class KeyNeeded extends Error {}

/** Make a level from a song name. Errors carry a message for the player. */
export async function makeSong(title, previous) {
  const known = previous ? null : fromCatalogue(title);
  if (known) return known;

  // Inside a claude.ai artifact, the page can ask Claude itself.
  const sample = await window.claude?.use?.("sample");
  if (sample) return askInPage(sample, title, previous);
  const key = readKey();
  return key ? askWithKey(key, title, previous) : askServer(title, previous);
}

async function askServer(title, previous) {
  let response;
  try {
    response = await fetch("/api/songs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, previous }),
    });
  } catch {
    throw new Error("Can't reach the song engine. Check your connection.");
  }
  const body = await response.json().catch(() => null);
  if (body?.level) return body.level;
  // A plain web server such as GitHub Pages answers with its own error page.
  if (typeof body?.error !== "string" || body.message) throw new KeyNeeded("To make new songs here, add your Claude API key.");
  throw new Error(body.error);
}

const WRONG = "The engine could not get this melody right. Try adding the artist's name.";

async function askWithKey(apiKey, title, previous) {
  const { Anthropic, betaTool } = await import("../vendor/anthropic.js");
  // The key is the player's own and goes from their browser straight to Claude.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  try {
    return await askClaude({ client, betaTool }, title, previous);
  } catch (error) {
    if (error instanceof SongNotFound) throw error;
    if (error instanceof BadMelody) throw new Error(WRONG);
    if (error instanceof Anthropic.AuthenticationError) throw new KeyNeeded("Claude did not accept this API key. Check it and try again.");
    if (error instanceof Anthropic.PermissionDeniedError) throw new KeyNeeded("This API key is not allowed to do that. Try another one.");
    if (error instanceof Anthropic.RateLimitError) throw new Error("Claude is busy. Try again in a minute.");
    if (error instanceof Anthropic.BadRequestError) throw new Error(`Claude refused the request: ${error.error?.error?.message ?? "check your account's credit"}.`);
    if (error instanceof Anthropic.APIConnectionError) throw new Error("Can't reach Claude. Check your connection.");
    throw new Error("The song engine did not finish. Try again.");
  }
}

async function askInPage(sample, title, previous) {
  const webSearch = Boolean((await sample.limits()).webSearch);
  let prompt = `${INSTRUCTIONS}\n\nAnswer with one JSON object that follows this schema, and nothing else:\n${JSON.stringify(ANSWER_SCHEMA)}\n\n${question(title, previous)}`;
  for (let attempt = 1; ; attempt++) {
    const answer = await sample.json(prompt, { webSearch, modelTier: "complex", cache: false }).catch((error) => {
      if (error?.code === "not_granted") throw new Error("Allow this page to ask Claude, then try again.");
      if (error?.code === "rate_limited") throw new Error("Claude is busy. Try again in a minute.");
      throw new Error("The song engine did not finish. Try again.");
    });
    try {
      return buildLevel(answer);
    } catch (error) {
      if (error instanceof SongNotFound) throw error;
      if (!(error instanceof BadMelody) || attempt === 3) throw new Error(WRONG);
      prompt += `\n\nYour answer was:\n${JSON.stringify(answer)}\n\n${error.message}`;
    }
  }
}
