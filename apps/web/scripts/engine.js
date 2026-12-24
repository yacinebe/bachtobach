// Game rules. No DOM and no audio in here, so Node can test it.

const PITCH_CLASSES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function toMidi(pitch) {
  const match = /^([A-G]#?)(\d)$/.exec(pitch);
  if (!match || !PITCH_CLASSES.includes(match[1])) throw new Error(`Unknown pitch "${pitch}"`);
  return (Number(match[2]) + 1) * 12 + PITCH_CLASSES.indexOf(match[1]);
}

export function toPitch(midi) {
  return PITCH_CLASSES[midi % 12] + (Math.floor(midi / 12) - 1);
}

export const isBlack = (midi) => PITCH_CLASSES[midi % 12].includes("#");

/**
 * Read a melody written as text.
 *   "C4"     one beat          "C4:.5"  half a beat
 *   "r:2"    two beats of rest "|"      end of a phrase
 */
export function parsePiece(text) {
  const notes = [];
  let beat = 0;
  let phrase = 0;

  for (const token of text.trim().split(/\s+/)) {
    if (token === "|") {
      phrase++;
      continue;
    }
    const [pitch, length = "1"] = token.split(":");
    const beats = Number(length);
    if (!(beats > 0)) throw new Error(`Bad length in "${token}"`);
    if (pitch !== "r") notes.push({ pitch, midi: toMidi(pitch), start: beat, beats, phrase });
    beat += beats;
  }
  return { notes, beats: beat };
}

export const MODES = {
  practice: { name: "Practice", rule: "No clock, and a wrong note costs nothing. Earns one star." },
  normal: { name: "Normal", rule: "A wrong note sends you back to the start of the phrase." },
  virtuoso: { name: "Virtuoso", rule: "No hints, a short clock, and a wrong note restarts the piece." },
  rhythm: { name: "Rhythm", rule: "The notes fall at the speed of the music. Play each one as it lands." },
};

/** Seconds allowed for a level, or null when the mode has no clock. */
export function timeLimit(level, mode) {
  const seconds = (level.beats * 60) / level.bpm;
  if (mode === "practice" || mode === "rhythm") return null;
  if (mode === "virtuoso") return Math.round(Math.max(30, seconds * 2.5));
  return Math.round(Math.max(60, seconds * 5));
}

export function createRun(level, mode) {
  return {
    level,
    mode,
    index: 0, // the note expected next
    held: [], // notes already played of the chord at `index`
    furthest: 0, // notes already paid for, so replaying a phrase earns nothing
    score: 0,
    combo: 0,
    bestCombo: 0,
    mistakes: 0,
    trouble: {}, // phrase -> mistakes made in it
    timeLeft: timeLimit(level, mode),
    status: "playing", // playing | finished | timeout
  };
}

const NOTE_POINTS = 10;
const MISS_POINTS = 5;

export const multiplier = (combo) => Math.min(4, 1 + Math.floor(combo / 5));

/** The notes to play together at `index`: one, or two with both hands. */
export function chordAt(notes, index) {
  const chord = [];
  for (let i = index; i < notes.length && notes[i].start === notes[index].start; i++) chord.push(i);
  return chord;
}

/** Play one key. Changes the run and says what happened. Notes of a chord may come in any order. */
export function press(run, pitch) {
  if (run.status !== "playing") return { type: "ignored" };

  const { notes } = run.level;
  const chord = chordAt(notes, run.index);
  const waiting = chord.filter((i) => !run.held.includes(i));
  const played = toMidi(pitch);
  const hit = waiting.find((i) => notes[i].midi === played);

  if (hit !== undefined) {
    run.combo++;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    if (waiting.length > 1) {
      run.held.push(hit);
      return { type: "hit" };
    }
    if (run.index === run.furthest) {
      run.score += NOTE_POINTS * chord.length * multiplier(run.combo);
      run.furthest += chord.length;
    }
    run.index += chord.length;
    run.held = [];
    if (run.index === notes.length) {
      run.status = "finished";
      if (run.mistakes === 0) run.score *= 2;
      return { type: "finished" };
    }
    return { type: "hit" };
  }
  if (run.held.some((i) => notes[i].midi === played)) return { type: "hit" }; // the same key again

  const distance = (i) => Math.abs(notes[i].midi - played);
  const expected = notes[waiting.reduce((a, b) => (distance(b) < distance(a) ? b : a))];
  run.combo = 0;
  run.held = [];
  countMistake(run, expected.phrase);
  run.score = Math.max(0, run.score - MISS_POINTS);
  const from = run.index;
  if (run.mode === "virtuoso") run.index = 0;
  else if (run.mode === "normal") run.index = notes.findIndex((n) => n.phrase === expected.phrase);
  return { type: "miss", direction: played > expected.midi ? "high" : "low", lost: from - run.index };
}

export function countMistake(run, phrase) {
  run.mistakes++;
  run.trouble[phrase] = (run.trouble[phrase] ?? 0) + 1;
}

/** The phrase with the most mistakes, or null after a clean run. */
export function hardestPhrase(run) {
  const [worst] = Object.entries(run.trouble).sort((a, b) => b[1] - a[1]);
  return worst ? Number(worst[0]) : null;
}

/** One second of the clock. */
export function tick(run) {
  if (run.status !== "playing" || run.timeLeft === null) return;
  run.timeLeft--;
  if (run.timeLeft <= 0) run.status = "timeout";
}

/** Mistakes allowed for two stars: one for every ten notes. */
export const twoStarMistakes = (level) => Math.max(1, Math.floor(level.notes.length / 10));

export function starsFor(run) {
  if (run.status !== "finished") return 0;
  if (run.mode === "practice") return 1;
  if (run.mistakes === 0) return 3;
  return run.mistakes <= twoStarMistakes(run.level) ? 2 : 1;
}

/** Lowest and highest key to draw: the melody, widened to at least `minWhite` white keys. */
export function keyRange(notes, minWhite = 10) {
  let low = Math.min(...notes.map((n) => n.midi));
  let high = Math.max(...notes.map((n) => n.midi));
  if (isBlack(low)) low--;
  if (isBlack(high)) high++;

  const countWhite = () => {
    let count = 0;
    for (let m = low; m <= high; m++) if (!isBlack(m)) count++;
    return count;
  };
  const stepOut = (midi, step) => midi + (isBlack(midi + step) ? 2 * step : step);
  for (let up = true; countWhite() < minWhite; up = !up) {
    if (up) high = stepOut(high, 1);
    else low = stepOut(low, -1);
  }
  return { low, high };
}
