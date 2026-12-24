// How close is one melody to another? The key and the octave do not matter, because the engine moves songs to easy keys.

import { parsePiece } from "../../web/scripts/engine.js";

const sameLength = (a, b) => Math.abs(a - b) < 0.06;

/** Time from each note to the next one, so a short note with a rest is the same as a long one. */
const steps = (notes) => notes.map((note, i) => (notes[i + 1] ? notes[i + 1].start - note.start : note.beats));

/** The most notes that can be matched in order, with `shift` semitones between the two. */
function matched(expected, actual, shift, same) {
  let row = new Array(actual.length + 1).fill(0);
  for (let i = 0; i < expected.length; i++) {
    const next = [0];
    for (let j = 0; j < actual.length; j++) {
      const hit = (((actual[j].midi - expected[i].midi - shift) % 12) + 12) % 12 === 0 && same(i, j);
      next.push(hit ? row[j] + 1 : Math.max(row[j + 1], next[j]));
    }
    row = next;
  }
  return row.at(-1);
}

/**
 * Compare two pieces written as text. One may hold more of the song than the other: the part that matches best counts.
 * Both results go from 0 to 1:
 *   notes   how many notes are the same, in order, against wrong and extra ones
 *   rhythm  the same, counting only notes that also last as long
 * `speed` allows for the same tune written twice as fast or twice as slow.
 */
export function compare(onePiece, otherPiece) {
  const [short, long] = [onePiece, otherPiece].map((piece) => parsePiece(piece).notes).sort((a, b) => a.length - b.length);
  const shortSteps = steps(short);
  const longSteps = steps(long);

  let best = { notes: 0, rhythm: 0 };
  for (let from = 0; from + short.length <= long.length; from++) {
    const part = long.slice(from, from + short.length);
    for (let shift = 0; shift < 12; shift++) {
      const notes = matched(short, part, shift, () => true) / short.length;
      if (notes < best.notes) continue;
      const rhythm = Math.max(...[0.5, 1, 2].map((speed) =>
        matched(short, part, shift, (i, j) => sameLength(shortSteps[i], longSteps[from + j] * speed)) / short.length));
      if (notes > best.notes || rhythm > best.rhythm) best = { notes, rhythm };
    }
  }
  return best;
}

/** Would a listener call it the right tune? */
export const isRight = ({ notes, rhythm }) => notes >= 0.9 && rhythm >= 0.75;
