// Rules of Rhythm mode: the notes come at the speed of the music, and each one is
// judged on how close to its time it was played. No DOM and no audio in here.

import { countMistake, createRun, multiplier, toMidi } from "./engine.js";

/** Seconds around a note. */
export const PERFECT = 0.07;
export const GOOD = 0.16;
export const COUNT_IN = 4; // beats

/** With a `phrase`, only its notes count. */
export function createRhythmRun(level, phrase = null) {
  const judged = level.notes.map((note) => (phrase === null || note.phrase === phrase ? null : "skipped"));
  return {
    ...createRun(level, "rhythm"),
    judged, // "perfect" | "good" | "miss" | "skipped"
    index: judged.indexOf(null),
    total: judged.filter((verdict) => verdict === null).length,
    perfect: 0,
    good: 0,
    missed: 0,
    strays: 0, // keys that matched no note
    slowed: false, // played below the level's own tempo at some point
  };
}

function judge(run, index, verdict) {
  run.judged[index] = verdict;
  while (run.index < run.judged.length && run.judged[run.index]) run.index++;
  if (run.index === run.judged.length) run.status = "finished";
}

/** A key goes down at `beat`. */
export function strike(run, pitch, beat, bpm) {
  if (run.status !== "playing") return { type: "ignored" };
  const { notes } = run.level;
  const midi = toMidi(pitch);
  const offset = (note) => ((beat - note.start) * 60) / bpm; // seconds, late is positive
  const index = notes.findIndex((note, i) => !run.judged[i] && note.midi === midi && Math.abs(offset(note)) <= GOOD);

  if (index < 0) {
    run.strays++;
    countMistake(run, notes[run.index].phrase);
    run.combo = 0;
    return { type: "stray" };
  }
  const late = offset(notes[index]);
  const type = Math.abs(late) <= PERFECT ? "perfect" : "good";
  run[type]++;
  run.combo++;
  run.bestCombo = Math.max(run.bestCombo, run.combo);
  run.score += (type === "perfect" ? 10 : 6) * multiplier(run.combo);
  judge(run, index, type);
  return { type, index, late: late > 0 };
}

/** The music has reached `beat`. Returns the notes that can no longer be played. */
export function pass(run, beat, bpm) {
  if (run.status !== "playing") return [];
  if (bpm < run.level.bpm) run.slowed = true;
  const lost = [];
  run.level.notes.forEach((note, i) => {
    if (run.judged[i] || ((beat - note.start) * 60) / bpm <= GOOD) return;
    run.missed++;
    countMistake(run, note.phrase);
    run.combo = 0;
    judge(run, i, "miss");
    lost.push(i);
  });
  return lost;
}

/** From 0 to 1. A good hit is worth two thirds of a perfect one, and a wrong key takes back a third. */
export const accuracy = (run) => Math.max(0, (run.perfect + (run.good * 2) / 3 - run.strays / 3) / run.total);

export function rhythmStars(run) {
  if (run.status !== "finished") return 0;
  const reached = accuracy(run);
  const stars = reached >= 0.85 ? 3 : reached >= 0.65 ? 2 : reached >= 0.4 ? 1 : 0;
  return run.slowed ? Math.min(2, stars) : stars;
}

/* The hard bit: one phrase in a loop, slowly first. */

export const DRILL_SPEEDS = [0.6, 0.8, 1];

/** After one time through the phrase: the next speed to play it at, as an index. Past the end, the phrase is learned. */
export const nextDrillStep = (step, run) => (accuracy(run) >= 0.65 ? step + 1 : accuracy(run) < 0.3 ? Math.max(0, step - 1) : step);
