import test from "node:test";
import assert from "node:assert/strict";
import { isBlack, parsePiece } from "../scripts/engine.js";
import { BadMelody, buildLevel, slug, SongNotFound } from "../scripts/level-maker.js";
import { deleteSong, fromCatalogue, loadSongs, saveSong } from "../scripts/songs.js";

const answer = (changes = {}) => ({
  found: true, reason: "", title: "Frère Jacques", composer: "Traditional", bpm: 120, beatsPerBar: 4, confidence: "high",
  story: "A round.", success: "Ding dang dong!", source: "https://example.com/notes",
  phrases: [["C4 D4 E4 C4", "C4 D4 E4 C4"], ["E4 F4 G4:2", "E4 F4 G4:2"], ["C4 G3 C4:2"]],
  ...changes,
});
const pitches = (level) => parsePiece(level.piece).notes.map((n) => n.midi);

test("a correct answer becomes a level", () => {
  const level = buildLevel(answer());
  assert.equal(level.id, "my-frere-jacques");
  assert.equal(level.piece, "C4 D4 E4 C4 C4 D4 E4 C4 | E4 F4 G4:2 E4 F4 G4:2 | C4 G3 C4:2");
});

test("bars that do not add up are sent back with their place", () => {
  assert.throws(() => buildLevel(answer({ phrases: [["C4 D4 E4 C4", "C4 D4 E4", "C4 D4 E4 C4"], ["C4 D4 E4 C4"]] })),
    (error) => error instanceof BadMelody && /phrase 1, bar 2 .* lasts 3 beats instead of 4/.test(error.message));
  assert.throws(() => buildLevel(answer({ phrases: [["Bb4 D4 E4 C4"]] })), /Unknown pitch "Bb4"/);
});

test("pickups and bars shared by two phrases are accepted", () => {
  const level = buildLevel(answer({ phrases: [["G4", "C5 D5 E5 C5", "C5 D5 E5"], ["C5", "C5 D5 E5 C5", "C5:3"]] }));
  assert.equal(parsePiece(level.piece).beats, 16);
  assert.deepEqual([level.bar, level.pickup], [4, 1]);
});

test("the melody moves to easy keys near the middle, and keeps its shape", () => {
  const original = "C#6 D#6 F6 C#6";
  const level = buildLevel(answer({ phrases: [[original, original], [original, original]] }));
  const moved = pitches(level);
  assert.ok(moved.every((m) => !isBlack(m) && m >= 55 && m <= 79));
  assert.deepEqual(moved.slice(1, 4).map((m, i) => m - moved[i]), [2, 2, -4]);
});

test("long phrases are cut at a bar line", () => {
  const bar = "C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 F4:.5 E4:.5 D4:.5";
  const { notes } = parsePiece(buildLevel(answer({ phrases: [[bar, bar, bar, bar]] })).piece);
  assert.equal(notes.at(-1).phrase, 1);
  assert.equal(notes.filter((n) => n.phrase === 0).length, 16);
});

test("unknown songs and impossible melodies are refused", () => {
  assert.throws(() => buildLevel(answer({ found: false, reason: "No such song." })), (e) => e instanceof SongNotFound && e.message === "No such song.");
  assert.throws(() => buildLevel(answer({ phrases: [["C4 D4 E4 C4"]] })), /4 notes/);
  assert.throws(() => buildLevel(answer({ phrases: [["C2 D4 E6 C4", "C4 D4 E4 C4", "C4 D4 E4 C4"]] })), /wrong octave/);
  for (const broken of [null, "text", answer({ phrases: "C4" }), answer({ phrases: [[4]] }), answer({ bpm: "fast" })]) {
    assert.throws(() => buildLevel(broken), BadMelody);
  }
});

test("an unsafe link is dropped", () => {
  assert.equal(buildLevel(answer({ source: "javascript:alert(1)" })).source, "");
});

test("my songs are saved once, reloaded and deleted", () => {
  const data = {};
  const storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  saveSong(storage, buildLevel(answer()));
  saveSong(storage, buildLevel(answer()));
  assert.equal(loadSongs(storage).length, 1);
  assert.equal(loadSongs(storage)[0].notes.length, 17);
  assert.equal(loadSongs(storage)[0].bar, 4);
  assert.throws(() => saveSong(storage, { id: "my-x", piece: "nonsense" }));
  deleteSong(storage, "my-frere-jacques");
  assert.deepEqual(loadSongs(storage), []);
});

test("songs already in the game are found by name", () => {
  assert.equal(fromCatalogue("fur elise!").id, "my-fur-elise");
  assert.equal(fromCatalogue("Au Clair de la Lune").id, "my-au-clair-de-la-lune");
  assert.equal(fromCatalogue("Imagine"), null);
  assert.equal(slug("上を向いて歩こう"), "上を向いて歩こう");
});
