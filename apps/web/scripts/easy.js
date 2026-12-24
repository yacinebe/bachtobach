// An easier version of any level, worked out from its melody: fewer notes, fewer black keys, slower.

import { isBlack, parsePiece } from "./engine.js";
import { readSteps, writeSteps } from "./edit.js";
import { bestShift } from "./level-maker.js";

const EASY_SPEED = 0.8;
export const EASY_STARS = 2; // the most an easy version can earn

/** Keep the notes that carry the melody: the first of each phrase, the long ones, and those on the `grid`. */
function thin(steps, grid) {
  const kept = [];
  let beat = 0;
  let first = true;
  for (const step of steps) {
    const onGrid = Math.abs(beat / grid - Math.round(beat / grid)) < 0.05;
    const before = kept.at(-1);
    if (first || step.midi === null || step.beats >= grid || onGrid || before.midi === null) kept.push({ ...step });
    else {
      // The note before rings on instead.
      before.beats += step.beats;
      before.ends = step.ends;
    }
    beat += step.beats;
    first = step.ends;
  }
  return kept;
}

/** The easy version, or null when the level is about as easy as it gets. */
export function easyVersion(level) {
  const shortest = Math.min(...level.notes.map((note) => note.beats));
  let steps = readSteps(level.piece);
  if (shortest < 0.9) steps = thin(steps, shortest < 0.45 ? 0.5 : 1);

  const shift = bestShift(steps.filter((step) => step.midi !== null));
  steps = steps.map((step) => (step.midi === null ? step : { ...step, midi: step.midi + shift }));
  const piece = writeSteps(steps);
  const melody = parsePiece(piece);
  const blackKeys = (notes) => notes.filter((note) => isBlack(note.midi)).length;
  if (melody.notes.length === level.notes.length && blackKeys(melody.notes) >= blackKeys(level.notes)) return null;
  return { ...level, ...melody, piece, bpm: Math.max(50, Math.round(level.bpm * EASY_SPEED)) };
}
