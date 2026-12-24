// Changes to a melody, one note at a time. No DOM in here.

import { isBlack, keyRange, parsePiece, toMidi, toPitch } from "./engine.js";

export const MAX_WHITE_KEYS = 19; // what the computer keyboard can reach
const LENGTHS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];

/** A melody as a list of steps: { midi, beats, ends }. A rest has midi null. `ends` marks the end of a phrase. */
export function readSteps(piece) {
  const steps = [];
  for (const token of piece.trim().split(/\s+/)) {
    if (token === "|") {
      if (steps.length) steps.at(-1).ends = true;
      continue;
    }
    const [pitch, beats = "1"] = token.split(":");
    steps.push({ midi: pitch === "r" ? null : toMidi(pitch), beats: Number(beats), ends: false });
  }
  return steps;
}

export const writeSteps = (steps) =>
  steps
    .map(({ midi, beats, ends }, i) => {
      const length = beats === 1 ? "" : `:${Number(beats.toFixed(3))}`;
      return `${midi === null ? "r" : toPitch(midi)}${length}${ends && i < steps.length - 1 ? " |" : ""}`;
    })
    .join(" ");

/** Why the game could not play these steps, or an empty string. */
export function problem(steps) {
  const { notes } = steps.length ? parsePiece(writeSteps(steps)) : { notes: [] };
  if (notes.length < 2) return "A song needs at least two notes.";
  const { low, high } = keyRange(notes);
  let white = 0;
  for (let midi = low; midi <= high; midi++) if (!isBlack(midi)) white++;
  if (white > MAX_WHITE_KEYS || low < 24 || high > 96) return "That note is too far from the others for the keyboard.";
  return "";
}

/* Each change returns new steps, and leaves the old ones as they were. */

const change = (steps, index, values) => steps.map((step, i) => (i === index ? { ...step, ...values } : step));

/** Move a note by semitones. */
export const move = (steps, index, by) => (steps[index].midi === null ? steps : change(steps, index, { midi: steps[index].midi + by }));

/** The next longer (1) or shorter (-1) length. */
export function stretch(steps, index, direction) {
  const { beats } = steps[index];
  const next = direction > 0 ? LENGTHS.find((l) => l > beats + 0.01) : LENGTHS.findLast((l) => l < beats - 0.01);
  return next ? change(steps, index, { beats: next }) : steps;
}

export const addAfter = (steps, index) =>
  [...change(steps, index, { ends: false }).slice(0, index + 1), { ...steps[index] }, ...steps.slice(index + 1)];

export function remove(steps, index) {
  const left = steps.filter((_, i) => i !== index);
  // The phrase still ends where it did.
  return steps[index].ends && index > 0 ? change(left, index - 1, { ends: true }) : left;
}

/** Turn a note into silence, or silence into a note like the one before it. */
export function toggleRest(steps, index) {
  if (steps[index].midi !== null) return change(steps, index, { midi: null });
  const near = steps.slice(0, index).findLast((s) => s.midi !== null) ?? steps.find((s) => s.midi !== null);
  return change(steps, index, { midi: near?.midi ?? 60 });
}
