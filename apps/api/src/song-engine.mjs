// POST /api/songs { title, previous? } -> { level }
// Asks Claude for the melody of a song and checks it before anyone plays it.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { betaTool } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { parsePiece } from "../../web/scripts/engine.js";
import { askClaude, BadMelody, MAX_TITLE, slug, SongNotFound } from "../../web/scripts/level-maker.js";

const CACHE_FILE = process.env.SONG_CACHE_FILE ?? fileURLToPath(new URL("../.cache/songs.json", import.meta.url));

async function readCache() {
  try {
    return new Map(Object.entries(JSON.parse(await readFile(CACHE_FILE, "utf8"))));
  } catch {
    return new Map();
  }
}

function isMelody(text) {
  try {
    return typeof text === "string" && text.length < 2000 && parsePiece(text).notes.length > 0;
  } catch {
    return false;
  }
}

/** Every new song costs money, so songs are kept, and new ones are counted per visitor and per day. */
export function createSongEngine({ ask, cache = new Map(), save = async () => {}, perHour = 10, perDay = 200, now = Date.now }) {
  const running = new Map();
  const recent = []; // { ip, at }

  function allow(ip) {
    const time = now();
    while (recent.length && time - recent[0].at > 24 * 3600_000) recent.shift();
    if (recent.length >= perDay) return false;
    if (recent.filter((r) => r.ip === ip && time - r.at < 3600_000).length >= perHour) return false;
    recent.push({ ip, at: time });
    return true;
  }

  return async function makeSong({ title, previous, ip }) {
    if (typeof title !== "string" || !slug(title) || title.length > MAX_TITLE) return { status: 400, error: "Type the name of a song." };
    // `previous` is the melody the player was not happy with. It goes into the prompt, so it must be one.
    if (previous !== undefined && !isMelody(previous)) return { status: 400, error: "That is not a melody." };
    const key = slug(title);
    if (cache.has(key) && previous === undefined) return { status: 200, level: cache.get(key) };

    if (!running.has(key)) {
      if (!allow(ip)) return { status: 429, error: "That is a lot of new songs. Try again in an hour." };
      const job = (async () => {
        const level = await ask(title.trim(), previous);
        cache.set(key, level);
        await save(cache).catch((error) => console.error("Could not save the song cache:", error.message));
        return level;
      })();
      running.set(key, job);
      job.catch(() => {}).finally(() => running.delete(key));
    }

    try {
      return { status: 200, level: await running.get(key) };
    } catch (error) {
      if (error instanceof SongNotFound) return { status: 404, error: error.message };
      if (error instanceof BadMelody) return { status: 422, error: "The engine could not get this melody right. Try adding the artist's name." };
      if (error instanceof Anthropic.RateLimitError) return { status: 503, error: "The song engine is busy. Try again in a minute." };
      console.error("Song engine:", error);
      return { status: 502, error: "The song engine is not answering. Try again later." };
    }
  };
}

export async function songRoutes(app) {
  let client = null;
  const makeSong = createSongEngine({
    ask: (title, previous) => askClaude({ client: (client ??= new Anthropic()), betaTool, model: process.env.SONG_MODEL }, title, previous),
    cache: await readCache(),
    save: async (cache) => {
      await mkdir(dirname(CACHE_FILE), { recursive: true });
      await writeFile(CACHE_FILE, JSON.stringify(Object.fromEntries(cache)));
    },
    perHour: Number(process.env.SONGS_PER_HOUR ?? 10),
    perDay: Number(process.env.SONGS_PER_DAY ?? 200),
  });

  app.post("/api/songs", { bodyLimit: 4096 }, async (request, reply) => {
    const { status, ...body } = await makeSong({ title: request.body?.title, previous: request.body?.previous, ip: request.ip });
    return reply.code(status).send(body);
  });
}
