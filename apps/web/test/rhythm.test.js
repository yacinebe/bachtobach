import test from "node:test";
import assert from "node:assert/strict";
import { hardestPhrase, parsePiece } from "../scripts/engine.js";
import { accuracy, createRhythmRun, nextDrillStep, pass, rhythmStars, strike } from "../scripts/rhythm.js";

// At 60 bpm a beat is a second.
const level = { bpm: 60, ...parsePiece("C4 D4 E4 F4 | G4 A4 B4 C5 C5 C5") };
const playAll = (run, late = 0, bpm = 60) => {
  for (const note of level.notes) {
    pass(run, note.start + late, bpm);
    strike(run, note.pitch, note.start + late, bpm);
  }
  return run;
};

test("notes are judged on their time", () => {
  const run = createRhythmRun(level);
  assert.equal(strike(run, "C4", -0.05, 60).type, "perfect");
  assert.deepEqual(strike(run, "D4", 1.12, 60), { type: "good", index: 1, late: true });
  assert.equal(strike(run, "E4", 1.7, 60).type, "stray", "too early");
  assert.equal(run.combo, 0);
  assert.equal(strike(run, "E4", 2, 60).type, "perfect", "the same note can still be played on time");
});

test("the windows are in seconds, whatever the tempo", () => {
  assert.equal(strike(createRhythmRun(level), "C4", 0.12, 60).type, "good");
  assert.equal(strike(createRhythmRun(level), "C4", 0.12, 120).type, "perfect");
});

test("a note that goes by is missed, once", () => {
  const run = createRhythmRun(level);
  assert.deepEqual(pass(run, 0.1, 60), []);
  assert.deepEqual(pass(run, 1.1, 60), [0]);
  assert.deepEqual(pass(run, 1.1, 60), []);
  assert.equal(run.index, 1);
});

test("doing nothing ends the piece with no star", () => {
  const run = createRhythmRun(level);
  pass(run, 100, 60);
  assert.equal(run.status, "finished");
  assert.equal(rhythmStars(run), 0);
});

test("stars follow the timing, and three need the real tempo", () => {
  assert.equal(rhythmStars(playAll(createRhythmRun(level))), 3);
  assert.equal(rhythmStars(playAll(createRhythmRun(level), 0.12)), 2);
  assert.equal(rhythmStars(playAll(createRhythmRun(level), 0, 50)), 2);
});

test("hitting every key does not pay", () => {
  const run = createRhythmRun(level);
  for (const note of level.notes) for (const pitch of ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"]) strike(run, pitch, note.start, 60);
  assert.equal(accuracy(run), 0);
  assert.equal(rhythmStars(run), 0);
});

test("the hard bit is the phrase with the most mistakes", () => {
  const run = createRhythmRun(level);
  assert.equal(hardestPhrase(run), null);
  strike(run, "C5", 0, 60);
  pass(run, 100, 60);
  assert.equal(hardestPhrase(run), 1);
});

test("a drill counts one phrase, and moves with how it went", () => {
  const run = createRhythmRun(level, 1);
  assert.equal(run.index, 4);
  playAll(run);
  assert.equal(run.status, "finished");
  assert.equal(run.perfect, 6);
  assert.equal(nextDrillStep(0, createdWith(1)), 1);
  assert.equal(nextDrillStep(1, createdWith(0.5)), 1);
  assert.equal(nextDrillStep(1, createdWith(0)), 0);
  assert.equal(nextDrillStep(0, createdWith(0)), 0);
});

const createdWith = (share) => ({ ...createRhythmRun(level), perfect: level.notes.length * share });
