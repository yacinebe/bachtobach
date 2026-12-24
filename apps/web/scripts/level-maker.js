// Turns "a song name" into a level. This file holds what does not depend on who
// calls Claude: the question, the shape of the answer, and the checks on it.
// Used by apps/api/src/song-engine.mjs and by scripts/songs.js.

import { MAX_WHITE_KEYS } from "./edit.js";
import { isBlack, keyRange, parsePiece, toMidi, toPitch } from "./engine.js";

export const MAX_TITLE = 100;
const MIN_NOTES = 12;
const MAX_NOTES = 90;
const MAX_PHRASE = 20;

export const INSTRUCTIONS = `You turn a song into a level for a piano learning game. The player types a song name, and plays its melody one note at a time.

Find the melody:
- Work out which song is meant. Correct typos. If several songs share the name, take the most famous one.
- Search the web for the notes (letter notes, sheet music, tabs) and compare them with what you remember. Prefer notes that two sources agree on.
- If you cannot establish the real melody, answer with found: false and say why in reason. Never invent a tune: a wrong melody is worse than none.

Write the melody:
- Choose the part people would hum: the chorus, the hook or the main theme. 20 to 60 notes, ending where it sounds finished.
- Melody only: one note at a time, no chords, no bass.
- phrases is a list of phrases, as a singer would breathe. Each phrase is a list of bars, each bar a string of notes separated by spaces.
- A note is a pitch and a length in quarter-note beats: "C4" is one beat, "C4:.5" half a beat, "C4:1.5" a beat and a half, "r:2" a two-beat rest. C4 is middle C. Write black keys as sharps only (A#4, never Bb4). For triplets use .333 .333 .334.
- beatsPerBar is counted in quarter notes: 4 for 4/4, 3 for 3/4 and for 6/8. Every bar must add up to it exactly. Only the first bar (a pickup) and the last one may be shorter. A phrase may start in the middle of a bar: split that bar, and the two parts must add up together.
- Before answering, sing it through in your head against the words, one note per syllable, and check the lengths. Do not write any lyrics in the answer.

Also give:
- bpm: the tempo in quarter notes per minute.
- confidence: "high" if you are sure of every note, "medium" if some may be off, "low" if the outline is right but the details are doubtful.
- story: one or two short sentences for the player about the song, only facts you are sure of. success: one short cheerful line that fits the song. Both in plain English, with no lyrics.
- source: the web address that helped most, or an empty string.
- When found is false, leave the other texts empty, the numbers at 0 and phrases empty.`;

const text = { type: "string" };
export const ANSWER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["found", "reason", "title", "composer", "bpm", "beatsPerBar", "confidence", "story", "success", "source", "phrases"],
  properties: {
    found: { type: "boolean" },
    reason: { ...text, description: "Why the melody could not be found, else empty" },
    title: text,
    composer: { ...text, description: "Composer, or the artist it is known by" },
    bpm: { type: "number" },
    beatsPerBar: { type: "number" },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
    story: text,
    success: text,
    source: text,
    phrases: { type: "array", items: { type: "array", items: text } },
  },
};

export function question(title, previous) {
  const again = previous
    ? `\n\nThe player said the last version sounded wrong. It is below. Find what is wrong with it, using other sources, rather than repeating it.\n${previous}`
    : "";
  return `Make a level from this song name: ${JSON.stringify(title)}${again}`;
}

/** The song exists but its melody could not be established, or it is not a song. */
export class SongNotFound extends Error {}
/** The answer breaks a rule. The message is written for Claude, so it can fix it. */
export class BadMelody extends Error {}

/** Check an answer and make it a level. Throws SongNotFound or BadMelody. */
export function buildLevel(answer) {
  if (!answer || typeof answer !== "object") throw new BadMelody("The answer is not an object.");
  if (!answer.found) throw new SongNotFound(clean(answer.reason, 300) || "The melody could not be found.");

  const phrases = answer.phrases;
  if (!Array.isArray(phrases) || !phrases.every((p) => Array.isArray(p) && p.every((bar) => typeof bar === "string"))) {
    throw new BadMelody("phrases must be a list of phrases, each one a list of bars written as strings.");
  }
  const bar = answer.beatsPerBar;
  checkBars(phrases, bar);
  const first = parsePiece(phrases.flat()[0] ?? "").beats;

  // Long phrases are cut in two at a bar line, so a mistake never costs too much.
  const pieces = phrases.filter((p) => p.length).flatMap(splitPhrase).map((bars) => bars.join(" "));
  const { notes } = parsePiece(pieces.join(" | "));
  if (notes.length < MIN_NOTES || notes.length > MAX_NOTES) {
    throw new BadMelody(`The melody has ${notes.length} notes. Give between ${MIN_NOTES} and ${MAX_NOTES}, ideally 20 to 60.`);
  }

  const shift = bestShift(notes);
  const piece = pieces.join(" | ").replace(/[A-G]#?\d/g, (pitch) => toPitch(toMidi(pitch) + shift));
  const { low, high } = keyRange(parsePiece(piece).notes);
  let white = 0;
  for (let m = low; m <= high; m++) if (!isBlack(m)) white++;
  if (white > MAX_WHITE_KEYS) {
    throw new BadMelody(`The melody spans ${white} white keys and the game can show ${MAX_WHITE_KEYS}. Check for notes in the wrong octave.`);
  }

  const title = clean(answer.title, 80);
  const bpm = Math.round(Number(answer.bpm));
  if (!title) throw new BadMelody("title is empty.");
  if (!(bpm >= 30 && bpm <= 260)) throw new BadMelody("bpm must be between 30 and 260.");
  return {
    id: `my-${slug(title) || "song"}`,
    title,
    composer: clean(answer.composer, 80),
    bpm: Math.min(200, Math.max(50, bpm)),
    story: clean(answer.story, 400),
    success: clean(answer.success, 160) || "Well played!",
    confidence: ["high", "medium", "low"].includes(answer.confidence) ? answer.confidence : "low",
    source: /^https:\/\/\S+$/.test(answer.source) ? answer.source.slice(0, 500) : "",
    piece,
    bar,
    pickup: first < bar - 0.06 ? first : 0,
  };
}

function checkBars(phrases, beatsPerBar) {
  if (!(beatsPerBar >= 1 && beatsPerBar <= 12)) throw new BadMelody("beatsPerBar must be between 1 and 12, in quarter notes.");
  const problems = [];
  const bars = phrases.flatMap((phrase, p) => phrase.map((bar, b) => ({ bar, name: `phrase ${p + 1}, bar ${b + 1}`, last: b === phrase.length - 1 })));
  const near = (a, b) => Math.abs(a - b) < 0.06;

  for (let i = 0; i < bars.length; i++) {
    try {
      bars[i].beats = parsePiece(bars[i].bar).beats;
      if (bars[i].bar.includes("|")) throw new Error('Do not use "|"');
    } catch (error) {
      problems.push(`${bars[i].name} ("${bars[i].bar.slice(0, 80)}"): ${error.message}`);
    }
  }
  if (!problems.length) {
    for (let i = 0; i < bars.length; i++) {
      const { beats, name, last } = bars[i];
      if (near(beats, beatsPerBar)) continue;
      if (beats < beatsPerBar) {
        if (i === 0 || i === bars.length - 1) continue;
        // One bar shared by the end of a phrase and the start of the next.
        if (last && near(beats + bars[i + 1].beats, beatsPerBar)) {
          i++;
          continue;
        }
      }
      problems.push(`${name} ("${bars[i].bar}") lasts ${+beats.toFixed(3)} beats instead of ${beatsPerBar}`);
    }
  }
  if (problems.length) throw new BadMelody(`Fix these and answer again:\n- ${problems.slice(0, 12).join("\n- ")}`);
}

function splitPhrase(bars) {
  const count = parsePiece(bars.join(" ")).notes.length;
  if (count <= MAX_PHRASE || bars.length < 2) return [bars];
  const middle = Math.ceil(bars.length / 2);
  return [...splitPhrase(bars.slice(0, middle)), ...splitPhrase(bars.slice(middle))];
}

/** Semitones to move the melody by: fewest black keys, then closest to the original key, around the middle of the piano. */
export function bestShift(notes) {
  const midis = notes.map((n) => n.midi);
  let best = { shift: 0, cost: Infinity };
  for (let shift = -6; shift <= 5; shift++) {
    const cost = midis.filter((m) => isBlack(m + shift + 12)).length * 100 + Math.abs(shift);
    if (cost < best.cost) best = { shift, cost };
  }
  const middle = (Math.min(...midis) + Math.max(...midis)) / 2 + best.shift;
  return best.shift + 12 * Math.round((66 - middle) / 12);
}

const clean = (value, max) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** "Für Élise!" and "fur elise" are the same song. */
export const slug = (title) =>
  title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

/**
 * Ask Claude through its SDK. A melody that fails the checks goes back with the reasons, a few times at most.
 * The SDK is passed in, because the server and the browser load it from different places.
 */
export async function askClaude({ client, betaTool, model = "claude-opus-5-6" }, title, previous) {
  let level = null;
  let notFound = null;

  const saveLevel = betaTool({
    name: "save_level",
    description: "Save the finished level. If the melody breaks a rule, the error says what to fix: correct it and call this again.",
    inputSchema: ANSWER_SCHEMA,
    run: (answer) => {
      try {
        level = buildLevel(answer);
        return "Saved. You are done.";
      } catch (error) {
        if (!(error instanceof SongNotFound)) throw error;
        notFound = error;
        return "Noted. You are done.";
      }
    },
  });

  const runner = client.beta.messages.toolRunner({
    model,
    max_tokens: 16000,
    max_iterations: 8,
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: `${INSTRUCTIONS}\n\nGive the answer by calling the save_level tool.`,
    tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 4 }, saveLevel],
    messages: [{ role: "user", content: question(title, previous) }],
  });
  for await (const message of runner) {
    if (message.stop_reason === "refusal") throw new SongNotFound("This song can't be made into a level.");
    // Run the check now, so a good level ends the loop without one more request.
    if (message.stop_reason === "tool_use") await runner.generateToolResponse();
    if (level || notFound) break;
  }

  if (level) return level;
  throw notFound ?? new BadMelody("No playable melody after several tries.");
}
