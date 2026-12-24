// A challenge is a link that carries a score to beat, and the song itself when it is one of the player's own.
// It sits after the "#", so no server ever sees it.

import { MODES } from "./engine.js";
import { problem, readSteps, writeSteps } from "./edit.js";
import { slug } from "./level-maker.js";
import { levels } from "./levels.js";
import { hydrate } from "./songs.js";

const MAX_LENGTH = 20_000;

const toBase64Url = (text) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const fromBase64Url = (code) =>
  new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)));

/** The part of the link after the page address. */
export function challengeHash({ level, score, mode, easy, hands }) {
  const own = level.id.startsWith("my-");
  const song = own ? { title: level.title, composer: level.composer, bpm: level.bpm, bar: level.bar, pickup: level.pickup, piece: level.piece } : undefined;
  return `#challenge=${toBase64Url(JSON.stringify({ level: own ? undefined : level.id, song, score, mode, easy: easy || undefined, hands: hands || undefined }))}`;
}

const line = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 80) : "");

function readSong({ title, composer, bpm, bar, pickup, piece }) {
  const steps = readSteps(piece);
  if (!line(title) || steps.length > 400 || problem(steps)) return null;
  return hydrate({
    id: `my-${slug(line(title)) || "song"}`, title: line(title), composer: line(composer), bpm: Math.min(200, Math.max(50, Number(bpm))), bar, pickup,
    story: "A song sent to you by a friend.", success: "Well played!", confidence: "edited", source: "", asked: line(title), piece: writeSteps(steps),
  });
}

/** Read a link. Anyone can write one, so everything in it is checked. Returns null when it is not a challenge. */
export function readChallenge(hash) {
  const code = /^#challenge=([\w-]+)$/.exec(hash)?.[1];
  if (!code || code.length > MAX_LENGTH) return null;
  try {
    const { level: id, song, score, mode, easy, hands } = JSON.parse(fromBase64Url(code));
    const level = song ? readSong(song) : levels.find((l) => l.id === id);
    if (!level || !Object.hasOwn(MODES, mode) || !Number.isInteger(score) || score < 0 || score > 1e6) return null;
    return { level, score, mode, easy: easy === true, hands: hands === true };
  } catch {
    return null;
  }
}
