// What sheet music needs besides the notes: the key, how black keys are spelled, and the bars. No DOM in here.

const LETTERS = "CCDDEFFGGAAB";
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = [6, 1, 8, 3, 10]; // F# C# G# D# A#
const FLATS = [10, 3, 8, 1, 6]; // Bb Eb Ab Db Gb

/** The keys of the scale: sharps are positive, flats negative. */
function scale(fifths) {
  const altered = fifths > 0 ? SHARPS.slice(0, fifths) : FLATS.slice(0, -fifths);
  const lost = altered.map((pc) => (pc + (fifths > 0 ? 11 : 1)) % 12); // the white key each one replaces
  return new Set([...WHITE.filter((pc) => !lost.includes(pc)), ...altered]);
}

/** The key signature that needs the fewest signs in front of notes, with a preference for simple keys: from -5 (five flats) to 5 (five sharps). */
export function keyOf(notes) {
  let best = { fifths: 0, cost: Infinity };
  for (const fifths of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
    const inKey = scale(fifths);
    const cost = notes.filter((note) => !inKey.has(note.midi % 12)).length + Math.abs(fifths) / 2;
    if (cost < best.cost) best = { fifths, cost };
  }
  return best.fifths;
}

/** A note as it is written: its letter, "#", "b" or nothing, and its height counted in letters from C0. */
export function spell(midi, fifths) {
  const pc = midi % 12;
  const black = !WHITE.includes(pc);
  const sign = black ? (fifths < 0 ? "b" : "#") : "";
  const white = midi - (sign === "#" ? 1 : 0) + (sign === "b" ? 1 : 0);
  const letter = LETTERS[white % 12];
  return { letter, sign, step: (Math.floor(white / 12) - 1) * 7 + "CDEFGAB".indexOf(letter) };
}

/** "D#4", or "E♭4" in a key with flats. */
export function writtenPitch(midi, fifths) {
  const { letter, sign, step } = spell(midi, fifths);
  return `${letter}${sign.replace("b", "♭")}${Math.floor(step / 7)}`;
}

/** The letters changed by a key signature, in the order they are written. */
export const signature = (fifths) => (fifths > 0 ? [..."FCGDA"].slice(0, fifths) : [..."BEADG"].slice(0, -fifths));

/** "3/4" for three beats in a bar. */
export function meterOf(bar) {
  return Number.isInteger(bar) ? [bar, 4] : [bar * 2, 8];
}

const CLOSE = 0.03; // triplets are written as .33

/** Cut a length at the bar lines. `pickup` is how long the music lasts before the first one. */
export function splitAtBars(start, beats, bar, pickup = 0) {
  if (!bar) return [beats];
  const parts = [];
  while (beats > CLOSE) {
    const passed = Math.floor((start - pickup + CLOSE) / bar);
    const part = Math.min(beats, pickup + (passed + 1) * bar - start);
    parts.push(beats - part < CLOSE ? beats : part);
    if (beats - part < CLOSE) break;
    start += part;
    beats -= part;
  }
  return parts;
}

/** Does a bar line stand at this beat? */
export function isBarLine(beat, bar, pickup = 0) {
  if (!bar || beat < CLOSE) return false;
  const bars = (beat - pickup) / bar;
  return bars > -CLOSE && Math.abs(bars - Math.round(bars)) * bar < CLOSE;
}
