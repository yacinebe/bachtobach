import assert from "node:assert/strict";
import test from "node:test";
import { levels } from "../../web/scripts/levels.js";
import { compare, isRight } from "../src/compare.mjs";

const TUNE = "C4 C4 G4 G4 A4 A4 G4:2 | F4 F4 E4 E4 D4 D4 C4:2";

test("the same tune is right, in any key, octave or note value", () => {
  assert.deepEqual(compare(TUNE, TUNE), { notes: 1, rhythm: 1 });
  assert.deepEqual(compare(TUNE, "D5 D5 A5 A5 B5 B5 A5:2 G5 G5 F#5 F#5 E5 E5 D5:2"), { notes: 1, rhythm: 1 });
  assert.deepEqual(compare(TUNE, "C4:.5 C4:.5 G4:.5 G4:.5 A4:.5 A4:.5 G4 F4:.5 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 C4"), { notes: 1, rhythm: 1 });
  assert.equal(compare("C4 r D4", "C4:2 D4").rhythm, 1);
});

test("a longer part of the same song is right", () => {
  assert.deepEqual(compare(TUNE, `G4 G4 F4 F4 E4 E4 D4:2 ${TUNE} G4 G4 F4 F4`), { notes: 1, rhythm: 1 });
});

test("one wrong note is forgiven, a different tune is not", () => {
  assert.ok(isRight(compare(TUNE, TUNE.replace("A4", "B4"))));
  assert.ok(!isRight(compare(TUNE, "E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2")));
});

test("the right notes with the wrong rhythm are not right", () => {
  const { notes, rhythm } = compare(TUNE, "C4:3 C4:.5 G4:3 G4:.5 A4:3 A4:.5 G4:3 F4:.5 F4:3 E4:.5 E4:3 D4:.5 D4:3 C4:.5");
  assert.equal(notes, 1);
  assert.ok(rhythm < 0.75, `${rhythm}`);
});

test("no two levels are taken for the same tune", () => {
  for (const a of levels) {
    for (const b of levels) if (a !== b) assert.ok(!isRight(compare(a.piece, b.piece)), `${a.id} ${b.id}`);
  }
});
