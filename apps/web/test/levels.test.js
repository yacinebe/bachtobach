import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { isBlack, keyRange, timeLimit } from "../scripts/engine.js";
import { levels, worlds } from "../scripts/levels.js";
import { isOpen, loadProgress, recordResult, totalStars } from "../scripts/progress.js";

const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};

test("every level is complete and playable", () => {
  assert.equal(new Set(levels.map((l) => l.id)).size, levels.length);
  for (const level of levels) {
    for (const field of ["title", "composer", "story", "success"]) assert.ok(level[field], `${level.id} has no ${field}`);
    assert.ok(level.notes.length >= 10, `${level.id} is too short`);
    if (level.picture) assert.ok(existsSync(new URL(`../${level.picture}`, import.meta.url)), `${level.id} picture is missing`);

    // 19 white keys is what the computer keyboard can reach.
    const { low, high } = keyRange(level.notes);
    let white = 0;
    for (let m = low; m <= high; m++) if (!isBlack(m)) white++;
    assert.ok(white <= 19, `${level.id} needs ${white} white keys`);

    const seconds = (level.beats * 60) / level.bpm;
    assert.ok(timeLimit(level, "virtuoso") > seconds, `${level.id} cannot be played in time`);
  }
});

test("a new player can only open the first level", () => {
  assert.deepEqual(levels.filter((l) => isOpen({}, worlds, l.id)).map((l) => l.id), [levels[0].id]);
});

test("one star per level is always enough to reach the end", () => {
  const storage = memory();
  for (const level of levels) {
    assert.ok(isOpen(loadProgress(storage), worlds, level.id), `${level.id} is still locked`);
    recordResult(storage, level.id, { stars: 1, score: 10, mode: "practice" });
  }
  assert.equal(totalStars(loadProgress(storage), levels), levels.length);
});

test("a worse run never lowers a saved result", () => {
  const storage = memory();
  recordResult(storage, "x", { stars: 3, score: 500, mode: "virtuoso" });
  const { progress, newBest } = recordResult(storage, "x", { stars: 1, score: 100, mode: "practice" });
  assert.deepEqual(progress.x, { stars: 3, score: 500, virtuoso: true });
  assert.equal(newBest, false);
});

test("broken or blocked storage starts from zero", () => {
  assert.deepEqual(loadProgress(memory({ "bachtobach.progress.v1": "{oops" })), {});
  assert.deepEqual(loadProgress({ getItem() { throw new Error("blocked"); } }), {});
});
