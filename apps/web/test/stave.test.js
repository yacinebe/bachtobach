import test from "node:test";
import assert from "node:assert/strict";
import { parsePiece, toMidi } from "../scripts/engine.js";
import { levels } from "../scripts/levels.js";
import { keyOf, meterOf, splitAtBars, writtenPitch } from "../scripts/score.js";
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
  for (const level of levels) {
    const { id, notes } = level;
    const drawn = drawMelody(level);
    assert.doesNotMatch(drawn.svg, /NaN|undefined/, id);
    assert.ok(drawn.xs.every((x, i) => i === 0 || x > drawn.xs[i - 1]), id);
    notes.forEach((note, i) => assert.ok(Math.abs(xAt(notes, drawn, note.start) - drawn.xs[i]) < 1e-6, id));
  }
});

test("between two notes the music is part of the way", () => {
  const { notes } = parsePiece("C4 r D4");
  const drawn = drawMelody({ notes });
  assert.equal(xAt(notes, drawn, 1), drawn.xs[1] / 2);
  assert.ok(xAt(notes, drawn, -2) < 0);
});

const level = (id) => levels.find((l) => l.id === id);
const barLines = (drawn) => drawn.svg.match(/class="bar"/g).length - 1; // without the double bar at the end

test("the key signature is the one a printed score would have", () => {
  const keys = { "ode-to-joy": 0, "fur-elise": 0, "minuet-in-g": 1, "jesu-joy": 1, "here-comes-the-sun": 3, "fifth-symphony": -3, "bohemian-rhapsody": -2 };
  for (const [id, fifths] of Object.entries(keys)) assert.equal(keyOf(level(id).notes), fifths, id);
});

test("black keys are flats in a key with flats", () => {
  assert.equal(writtenPitch(toMidi("D#4"), -3), "E♭4");
  assert.equal(writtenPitch(toMidi("D#4"), 0), "D#4");
  assert.equal(noteY(toMidi("D#4"), -3), noteY(toMidi("E4")));
  assert.equal(writtenPitch(toMidi("B3"), -3), "B3");
});

test("bar lines fall where the music says, also after a pickup", () => {
  assert.equal(barLines(drawMelody(level("ode-to-joy"))), 7);
  assert.equal(barLines(drawMelody(level("greensleeves"))), 16);
  assert.equal(barLines(drawMelody({ notes: parsePiece("C4 D4").notes })), 0);
  assert.deepEqual(meterOf(1.5), [3, 8]);
  assert.deepEqual(meterOf(3), [3, 4]);
});

test("a note held over a bar line is cut in two and tied", () => {
  assert.deepEqual(splitAtBars(6, 4, 2), [2, 2]);
  assert.deepEqual(splitAtBars(1, 5, 3, 1), [3, 2]);
  assert.deepEqual(splitAtBars(3, 1, 4), [1]);
  const { notes } = parsePiece("C4:3 D4:3 E4:2");
  assert.equal(drawMelody({ notes, bar: 4 }).svg.match(/<ellipse/g).length, 4);
});

test("the bars of every level add up", () => {
  // A melody may stop before the end of a bar, but its phrases must not drift away from the bar lines.
  for (const { id, notes, bar, pickup } of levels.filter((l) => l.bar)) {
    const cut = notes.filter((note) => splitAtBars(note.start, note.beats, bar, pickup).length > 1);
    assert.ok(cut.length <= 1, id);
  }
});

test("a sign lasts until the bar line, and a natural takes it back", () => {
  const signs = (piece) => drawMelody({ ...parsePiece(piece), bar: 4 }).svg.match(/l10-3M|l6-2/g)?.length ?? 0;
  assert.equal(signs("C4 F4 F#4 F#4 F4 F4 C4 C4"), 1);
  assert.equal(signs("F4 F#4 F4 F4 C4 C4 C4 C4"), 2);
});
