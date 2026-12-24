import test from "node:test";
import assert from "node:assert/strict";
import { readBackup, writeBackup } from "../scripts/backup.js";
import { loadProgress, recordResult } from "../scripts/progress.js";
import { readSetting, saveSetting } from "../scripts/settings.js";
import { loadSongs, saveSong } from "../scripts/songs.js";

const device = () => {
  const data = {};
  return { data, getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = String(value); } };
};
const song = (id, piece = "C4 D4 E4:2") => ({ id, title: id, composer: "Me", bpm: 90, bar: 4, pickup: 0, piece });

test("songs, stars and choices reach the other device, and the key does not", () => {
  const phone = device();
  phone.setItem("bachtobach.claude-key", "sk-ant-secret");
  saveSong(phone, song("my-one"));
  saveSong(phone, song("my-two"));
  recordResult(phone, "ode-to-joy", { stars: 3, score: 500, mode: "virtuoso" });
  recordResult(phone, "my-one", { stars: 2, score: 90, mode: "normal" });
  saveSetting(phone, "names", "solfege");
  const file = writeBackup(phone);
  assert.doesNotMatch(file, /sk-ant/);

  const laptop = device();
  assert.equal(readBackup(laptop, file), 2);
  assert.deepEqual(loadSongs(laptop), loadSongs(phone));
  assert.deepEqual(loadProgress(laptop), loadProgress(phone));
  assert.equal(readSetting(laptop, "names"), "solfege");
});

test("opening a file loses nothing", () => {
  const phone = device();
  saveSong(phone, song("my-one", "C4 C4 C4"));
  recordResult(phone, "ode-to-joy", { stars: 1, score: 10, mode: "normal" });
  const laptop = device();
  saveSong(laptop, song("my-one", "E4 E4 E4"));
  recordResult(laptop, "ode-to-joy", { stars: 3, score: 5, mode: "normal" });
  assert.equal(readBackup(laptop, writeBackup(phone)), 0);
  assert.equal(loadSongs(laptop)[0].piece, "E4 E4 E4");
  assert.deepEqual(loadProgress(laptop)["ode-to-joy"], { stars: 3, score: 10, virtuoso: false });
});

test("a wrong or hostile file changes nothing it should not", () => {
  for (const text of ["", "[]", "null", '{"app":"other","songs":[]}', '{"app":"bach-to-bach"}']) {
    assert.throws(() => readBackup(device(), text), /not a file from Bach to Bach/);
  }
  const laptop = device();
  const added = readBackup(laptop, JSON.stringify({
    app: "bach-to-bach",
    songs: [null, 4, { id: "ode-to-joy", piece: "C4", bpm: 90 }, { id: "my-x", piece: "X9", bpm: 90 }, song("my-good")],
    progress: { "ode-to-joy": { stars: 99, score: 1 }, constructor: { stars: 3, score: 1 }, "my-good": { stars: 2, score: 1e999 } },
    settings: { mode: "constructor", names: 4 },
  }));
  assert.equal(added, 1);
  assert.deepEqual(loadProgress(laptop), {});
  assert.equal(readSetting(laptop, "mode"), "normal");
});
