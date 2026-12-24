import test from "node:test";
import assert from "node:assert/strict";
import { challengeHash, readChallenge } from "../scripts/challenge.js";
import { easyVersion } from "../scripts/easy.js";
import { problem, readSteps } from "../scripts/edit.js";
import { isBlack, parsePiece } from "../scripts/engine.js";
import { levels } from "../scripts/levels.js";

const make = (piece, bpm = 100) => ({ id: "x", bpm, piece, ...parsePiece(piece) });

test("the easy version drops quick notes and keeps the time", () => {
  const easy = easyVersion(make("C4 D4:.5 E4:.5 F4 r | G4:.5 A4:.5 B4 C5:2"));
  assert.equal(easy.piece, "C4 D4 F4 r | G4 B4 C5:2");
  assert.equal(easy.beats, 8);
  assert.equal(easy.bpm, 80);
});

test("the easy version moves to white keys", () => {
  const easy = easyVersion(make("F#4 G#4 A#4 B4 C#5"));
  assert.equal(easy.notes.filter((n) => isBlack(n.midi)).length, 0);
});

test("a level that is already easy has no easy version", () => {
  assert.equal(easyVersion(make("C4 D4 E4 C4 | E4 F4 G4:2")), null);
});

test("every easy version can be played, and is never harder", () => {
  let count = 0;
  for (const level of levels) {
    const easy = easyVersion(level);
    if (!easy) continue;
    count++;
    assert.equal(problem(readSteps(easy.piece)), "", level.id);
    assert.ok(easy.notes.length <= level.notes.length && easy.notes.length >= 5, `${level.id} ${easy.notes.length}`);
    assert.ok(Math.abs(easy.beats - level.beats) < 0.02, level.id);
    assert.equal(easy.notes.at(-1).phrase, level.notes.at(-1).phrase, level.id);
  }
  assert.ok(count >= 10, `${count}`);
});

const own = { id: "my-ete", title: "Été <b>", composer: "Moi", bpm: 90, piece: "C4 D4 E4 | F4 G4:2" };

test("a challenge survives the link, with and without a song of one's own", () => {
  const level = levels[3];
  assert.deepEqual(readChallenge(challengeHash({ level, score: 120, mode: "normal" })), { level, score: 120, mode: "normal", easy: false, hands: false });
  const read = readChallenge(challengeHash({ level: own, score: 80, mode: "rhythm", easy: true }));
  assert.equal(readChallenge(challengeHash({ level: own, score: 1, mode: "normal", hands: true })).hands, true);
  assert.equal(read.level.title, "Été <b>");
  assert.equal(read.level.piece, own.piece);
  assert.equal(read.level.notes.length, 5);
  assert.equal(read.easy, true);
});

test("a broken or hostile link is ignored", () => {
  const bad = (change) => {
    const [, code] = challengeHash({ level: own, score: 80, mode: "normal" }).split("=");
    const data = JSON.parse(Buffer.from(code, "base64url"));
    change(data);
    return readChallenge(`#challenge=${Buffer.from(JSON.stringify(data)).toString("base64url")}`);
  };
  assert.ok(bad(() => {}));
  assert.equal(bad((d) => (d.mode = "constructor")), null);
  assert.equal(bad((d) => (d.score = "1<img>")), null);
  assert.equal(bad((d) => (d.song.piece = "C4 X9")), null);
  assert.equal(bad((d) => (d.song.piece = "C2 C7")), null);
  assert.equal(bad((d) => (d.song.bpm = "fast")), null);
  assert.equal(bad((d) => (d.song.title = {})), null);
  assert.equal(bad((d) => { d.song = undefined; d.level = "nothing"; }), null);
  assert.equal(readChallenge("#challenge=%%%"), null);
  assert.equal(readChallenge(""), null);
});
