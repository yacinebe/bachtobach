// A left hand for any level with bars: one bass note a bar, worked out from the melody.

import { MAX_WHITE_KEYS } from "./edit.js";
import { isBlack, toPitch } from "./engine.js";
import { keyOf } from "./score.js";

const MAJOR = [0, 4, 7];
const MINOR = [0, 3, 7];
// Chords as semitones above the home note, the most usual first.
const CHORDS = {
  major: [[0, MAJOR], [7, MAJOR], [5, MAJOR], [9, MINOR], [2, MINOR]],
  minor: [[0, MINOR], [7, MAJOR], [5, MINOR], [8, MAJOR], [3, MAJOR], [10, MAJOR]],
};

/** The note the melody comes home to, from the key signature and the first and last notes. */
function home(notes) {
  const tonic = (((keyOf(notes) * 7) % 12) + 12) % 12;
  const relative = (tonic + 9) % 12; // the minor key with the same signature
  const first = notes[0].midi % 12;
  const last = notes.at(-1).midi % 12;
  if (last === tonic) return { tonic, chords: CHORDS.major };
  if (last === relative || first === relative) return { tonic: relative, chords: CHORDS.minor };
  // Old tunes such as Greensleeves start and end on the second note of the scale.
  if (first === last && last === (tonic + 2) % 12) return { tonic: last, chords: CHORDS.minor };
  return { tonic, chords: CHORDS.major };
}

/** The root of the chord that fits these notes best. Long notes and the first one count most. */
function rootFor(notes, { tonic, chords }) {
  let best = { score: -Infinity };
  chords.forEach(([root, shape], rank) => {
    const tones = shape.map((step) => (tonic + root + step) % 12);
    const score = notes.reduce((sum, { midi, beats }, i) => sum + (tones.includes(midi % 12) ? 1 : -1) * beats * (i ? 1 : 1.4), 0) - rank * 0.2;
    if (score > best.score) best = { root: (tonic + root) % 12, score };
  });
  return best.root;
}

const isHome = (note, { tonic, chords }) => chords[0][1].includes((note.midi - tonic + 12) % 12);

/** The level with a left hand, or null when it has no bars or would not fit on the keyboard. */
export function bothHands(level) {
  const { notes, bar, pickup = 0, beats } = level;
  if (!bar) return null;

  const key = home(notes);
  const bars = new Map();
  for (const note of notes) {
    const number = Math.floor((note.start - pickup + 0.03) / bar);
    if (number >= 0) bars.set(number, [...(bars.get(number) ?? []), note]); // a pickup is for the right hand alone
  }
  const lowest = Math.min(...notes.map((note) => note.midi));
  const numbers = [...bars.keys()];

  const left = numbers.map((number) => {
    const inBar = bars.get(number);
    const [first] = inBar;
    const ending = number === numbers.at(-1) && isHome(inBar.at(-1), key);
    const root = ending ? key.tonic : rootFor(inBar, key);
    const midi = lowest - 1 - ((lowest - 1 - root) % 12);
    const end = Math.min(beats, pickup + (number + 1) * bar);
    return { midi, start: first.start, beats: end - first.start, phrase: first.phrase, hand: "left" };
  });

  const bass = Math.min(...left.map((note) => note.midi));
  const highest = Math.max(...notes.map((note) => note.midi));
  let white = 0;
  for (let midi = isBlack(bass) ? bass - 1 : bass; midi <= highest + (isBlack(highest) ? 1 : 0); midi++) if (!isBlack(midi)) white++;
  if (white > MAX_WHITE_KEYS || bass < 36) return null;

  // At the same moment, the left hand comes first in the list.
  const all = notes.flatMap((note) => [...left.filter((l) => l.start === note.start), note]);
  return { ...level, notes: all.map((note) => ({ ...note, pitch: note.pitch ?? toPitch(note.midi) })) };
}
