import test from "node:test";
import assert from "node:assert/strict";
import { addAfter, move, problem, readSteps, remove, stretch, toggleRest, writeSteps } from "../scripts/edit.js";
import { levels } from "../scripts/levels.js";
import { parsePiece } from "../scripts/engine.js";

const PIECE = "C4 D4:.5 r:.5 E4 | F4 G4:2";
const after = (fn, ...args) => writeSteps(fn(readSteps(PIECE), ...args));

test("reading and writing a melody keeps every note, length and phrase", () => {
  assert.equal(writeSteps(readSteps(PIECE)), "C4 D4:0.5 r:0.5 E4 | F4 G4:2");
  for (const level of levels) {
    const steps = readSteps(level.piece);
    assert.deepEqual(parsePiece(writeSteps(steps)).notes, parsePiece(level.piece).notes, level.id);
    assert.equal(problem(steps), "", level.id);
  }
});

test("a note can be moved, stretched, silenced, added and removed", () => {
  assert.equal(after(move, 0, 1), "C#4 D4:0.5 r:0.5 E4 | F4 G4:2");
  assert.equal(after(stretch, 0, 1), "C4:1.5 D4:0.5 r:0.5 E4 | F4 G4:2");
  assert.equal(after(stretch, 0, -1), "C4:0.75 D4:0.5 r:0.5 E4 | F4 G4:2");
  assert.equal(after(toggleRest, 0), "r D4:0.5 r:0.5 E4 | F4 G4:2");
  assert.equal(after(toggleRest, 2), "C4 D4:0.5 D4:0.5 E4 | F4 G4:2");
  assert.equal(after(remove, 1), "C4 r:0.5 E4 | F4 G4:2");
});

test("phrases keep their ends", () => {
  assert.equal(after(addAfter, 3), "C4 D4:0.5 r:0.5 E4 E4 | F4 G4:2");
  assert.equal(after(remove, 3), "C4 D4:0.5 r:0.5 | F4 G4:2");
  assert.equal(after(remove, 5), "C4 D4:0.5 r:0.5 E4 | F4");
});

test("a melody the keyboard can't show is refused", () => {
  assert.match(problem(move(readSteps(PIECE), 0, 40)), /too far/);
  assert.match(problem(readSteps("C4 r")), /two notes/);
});
