import test from "node:test";
import assert from "node:assert/strict";
import { isBlack, parsePiece, toMidi } from "../scripts/engine.js";
import { levels } from "../scripts/levels.js";
import { drawMelody, noteY, restsIn, valueOf, xAt } from "../scripts/stave.js";

test("notes sit on the right line of a treble stave", () => {
  const y = (pitch) => noteY(toMidi(pitch));
  assert.equal(y("F5"), 0, "top line");
  assert.equal(y("B4"), 20, "middle line");
  assert.equal(y("E4"), 40, "bottom line");
  assert.equal(y("C4"), 50, "first line below");
  assert.equal(y("C#4"), y("C4"));
});

test("lengths are written with the closest note", () => {
  assert.equal(valueOf(1).beats, 1);
  assert.equal(valueOf(1.5).dot, true);
  assert.equal(valueOf(0.33).triplet, true);
  assert.equal(valueOf(5).open, true);
  assert.deepEqual(restsIn(3.5), [2, 1, 0.5]);
  assert.deepEqual(restsIn(0), []);
});

test("every level can be drawn, left to right, and followed", () => {
  for (const { id, notes } of levels) {
    const drawn = drawMelody(notes, isBlack);
    assert.doesNotMatch(drawn.svg, /NaN|undefined/, id);
    assert.ok(drawn.xs.every((x, i) => i === 0 || x > drawn.xs[i - 1]), id);
    notes.forEach((note, i) => assert.ok(Math.abs(xAt(notes, drawn, note.start) - drawn.xs[i]) < 1e-6, id));
  }
});

test("between two notes the music is part of the way", () => {
  const { notes } = parsePiece("C4 r D4");
  const drawn = drawMelody(notes, isBlack);
  assert.equal(xAt(notes, drawn, 1), drawn.xs[1] / 2);
  assert.ok(xAt(notes, drawn, -2) < 0);
});
