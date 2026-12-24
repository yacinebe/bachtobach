import test from "node:test";
import assert from "node:assert/strict";
import { createRun, isBlack, keyRange, parsePiece, press, starsFor, tick, timeLimit, toMidi, toPitch } from "../scripts/engine.js";

const level = { bpm: 120, ...parsePiece("C4 D4 E4 | F4 G4:2 | r A4 B4 C5 D5 E5 F5 G5") };
const playAll = (run) => {
  while (run.status === "playing") press(run, level.notes[run.index].pitch);
};

test("pitches convert both ways", () => {
  assert.equal(toMidi("C4"), 60);
  assert.equal(toMidi("A4"), 69);
  assert.equal(toPitch(61), "C#4");
  assert.throws(() => toMidi("E#4"));
  assert.throws(() => toMidi("H4"));
});

test("a melody is read with lengths, rests and phrases", () => {
  const { notes, beats } = parsePiece("C4 r:.5 D#4:2 | E4");
  assert.deepEqual(notes.map((n) => [n.pitch, n.start, n.beats, n.phrase]), [["C4", 0, 1, 0], ["D#4", 1.5, 2, 0], ["E4", 3.5, 1, 1]]);
  assert.equal(beats, 4.5);
  assert.throws(() => parsePiece("C4:x"));
});

test("a run with no mistakes earns three stars and doubles the score", () => {
  const run = createRun(level, "normal");
  playAll(run);
  assert.equal(run.status, "finished");
  assert.equal(starsFor(run), 3);
  // 12 notes: 4 at x1, 5 at x2, 3 at x3, all doubled
  assert.equal(run.score, (40 + 100 + 90) * 2);
});

test("a wrong note costs what the mode says", () => {
  const indexAfterMiss = (mode) => {
    const run = createRun(level, mode);
    for (const p of ["C4", "D4", "E4", "F4"]) press(run, p);
    const event = press(run, "C5");
    assert.equal(event.type, "miss");
    assert.equal(event.direction, "high");
    assert.equal(run.combo, 0);
    return run.index;
  };
  assert.equal(indexAfterMiss("practice"), 4);
  assert.equal(indexAfterMiss("normal"), 3);
  assert.equal(indexAfterMiss("virtuoso"), 0);
});

test("replaying a phrase does not farm points", () => {
  const run = createRun(level, "normal");
  press(run, "C4");
  press(run, "D4");
  press(run, "C3");
  const score = run.score;
  press(run, "C4");
  press(run, "D4");
  assert.equal(run.score, score);
  press(run, "E4");
  assert.ok(run.score > score);
});

test("stars go down with mistakes, and practice gives one", () => {
  const finish = (mode, mistakes) => {
    const run = createRun(level, mode);
    for (let i = 0; i < mistakes; i++) press(run, "C3");
    playAll(run);
    return starsFor(run);
  };
  assert.equal(finish("normal", 1), 2);
  assert.equal(finish("normal", 2), 1);
  assert.equal(finish("practice", 0), 1);
});

test("the clock ends the run", () => {
  assert.equal(timeLimit(level, "practice"), null);
  const run = createRun(level, "virtuoso");
  for (let i = timeLimit(level, "virtuoso"); i > 0; i--) tick(run);
  assert.equal(run.status, "timeout");
  assert.equal(press(run, "C4").type, "ignored");
  assert.equal(starsFor(run), 0);
});

test("the keyboard starts and ends on white keys and covers the melody", () => {
  const { low, high } = keyRange(parsePiece("C#4 A#4").notes, 10);
  assert.ok(!isBlack(low) && !isBlack(high));
  assert.ok(low <= toMidi("C#4") && high >= toMidi("A#4"));
});
