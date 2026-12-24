import test from "node:test";
import assert from "node:assert/strict";
import { MODES } from "../scripts/engine.js";
import { readSetting, saveSetting, SETTINGS } from "../scripts/settings.js";
import { NAMES } from "../scripts/view.js";

const storage = () => {
  const saved = new Map();
  return { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, String(value)) };
};

test("every setting has a valid default and keeps a valid choice", () => {
  const store = storage();
  for (const [name, { values }] of Object.entries(SETTINGS)) {
    assert.ok(Object.hasOwn(values, readSetting(store, name)), name);
    for (const value of Object.keys(values)) {
      saveSetting(store, name, value);
      assert.equal(readSetting(store, name), value);
    }
  }
  assert.deepEqual(Object.keys(SETTINGS.mode.values).sort(), Object.keys(MODES).sort());
  assert.deepEqual(Object.keys(SETTINGS.names.values), Object.keys(NAMES));
});

test("a value the game does not know, or no storage, gives the default", () => {
  const store = storage();
  saveSetting(store, "mode", "constructor");
  assert.equal(readSetting(store, "mode"), "normal");
  assert.equal(readSetting(undefined, "speed"), "100");
  saveSetting(undefined, "speed", "80");
});
