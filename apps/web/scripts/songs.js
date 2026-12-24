// "My songs": levels made from a song name. They live in this browser.

import { parsePiece } from "./engine.js";
import { ANSWER_SCHEMA, BadMelody, buildLevel, INSTRUCTIONS, question, slug, SongNotFound } from "./level-maker.js";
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

/** Fill in what the game needs. Returns null for anything that is not a playable level. */
function hydrate(song) {
  try {
    if (!TEXTS.every((name) => typeof song[name] === "string") || !/^my-/.test(song.id)) return null;
    const { notes, beats } = parsePiece(song.piece);
    if (!notes.length || !(song.bpm > 0)) return null;
    return { ...song, notes, beats, color: "#ff9f5a" };
  } catch {
    return null;
  }
}

export const loadSongs = (storage) => readRaw(storage).map(hydrate).filter(Boolean);

/** `asked` is what the player typed, needed to make the same song again. */
export function saveSong(storage, level, asked = level.title) {
  const song = { bpm: Number(level.bpm) };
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

/** Make a level from a song name. Errors carry a message for the player. */
export async function makeSong(title, previous) {
  const known = previous ? null : fromCatalogue(title);
  if (known) return known;

  // Inside a claude.ai artifact, the page can ask Claude itself. Everywhere else, our server does.
  const sample = await window.claude?.use?.("sample");
  return sample ? askInPage(sample, title, previous) : askServer(title, previous);
}

async function askServer(title, previous) {
  const offline = "The song engine is not running here. Start the game with its server, as the README explains.";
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
  // A plain web server answers with its own error page, or none.
  throw new Error(typeof body?.error === "string" && !body.message ? body.error : offline);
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
      if (!(error instanceof BadMelody) || attempt === 3) throw new Error("The engine could not get this melody right. Try adding the artist's name.");
      prompt += `\n\nYour answer was:\n${JSON.stringify(answer)}\n\n${error.message}`;
    }
  }
}
