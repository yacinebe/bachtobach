import test from "node:test";
import assert from "node:assert/strict";
import { createRun, keyRange, isBlack, press, starsFor } from "../scripts/engine.js";
import { bothHands } from "../scripts/hands.js";
import { levels } from "../scripts/levels.js";
import { drawMelody } from "../scripts/stave.js";

const level = (id) => bothHands(levels.find((l) => l.id === id));
const left = (id) => level(id).notes.filter((note) => note.hand === "left");

test("the bass follows the harmony", () => {
  assert.equal(left("prelude-in-c").map((n) => n.pitch).join(" "), "C3 D3 G3 C3");
  assert.equal(left("ode-to-joy").map((n) => n.pitch).join(" ").slice(0, 11), "C3 C3 C3 G3");
  assert.equal(left("greensleeves").at(-1).pitch, "A3");
});

test("each left hand fits: under the melody, with a note to its right, on a playable keyboard", () => {
  let count = 0;
  for (const original of levels) {
    const both = bothHands(original);
    if (!both) continue;
    count++;
    const melody = both.notes.filter((note) => !note.hand);
    assert.deepEqual(melody, original.notes, original.id);
    for (const bass of both.notes.filter((note) => note.hand)) {
      assert.ok(bass.beats > 0 && melody.every((note) => note.midi > bass.midi), original.id);
      assert.ok(melody.some((note) => note.start === bass.start && note.phrase === bass.phrase), original.id);
    }
    assert.ok(both.notes.every((note, i) => !i || note.start >= both.notes[i - 1].start), original.id);
    const { low, high } = keyRange(both.notes);
    let white = 0;
    for (let midi = low; midi <= high; midi++) if (!isBlack(midi)) white++;
    assert.ok(white <= 19, original.id);
    const drawn = drawMelody(both);
    assert.doesNotMatch(drawn.svg, /NaN|undefined/, original.id);
    assert.equal(drawn.svg.match(/data-note/g).length, both.notes.length);
    assert.equal(drawn.xs.length, both.notes.length);
  }
  assert.ok(count >= 19, `${count}`);
});

test("a level without bars keeps one hand", () => {
  assert.equal(level("toccata-in-d-minor"), null);
});

test("two notes together can be played in any order, and count as one step", () => {
  const run = createRun(level("ode-to-joy"), "normal"); // C3 + E4, then E4
  assert.equal(press(run, "E4").type, "hit");
  assert.equal(run.index, 0);
  assert.equal(press(run, "E4").type, "hit", "the same key again costs nothing");
  assert.equal(run.combo, 1);
  press(run, "C3");
  assert.equal(run.index, 2);
  assert.equal(run.score, 20);
});

test("a wrong note asks for both notes again, and gives no points twice", () => {
  const run = createRun(level("ode-to-joy"), "normal");
  press(run, "C3");
  assert.deepEqual(press(run, "D4"), { type: "miss", direction: "low", lost: 0 });
  assert.deepEqual(run.held, []);
  for (const note of run.level.notes) press(run, note.pitch);
  assert.equal(run.status, "finished");
  assert.equal(run.furthest, run.level.notes.length);
  assert.equal(starsFor(run), 2);
});
