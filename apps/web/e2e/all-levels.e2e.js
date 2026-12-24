import assert from "node:assert/strict";
import test from "node:test";
import { levels } from "../scripts/levels.js";
import { game, open, press, site, start } from "./helpers.js";

const melody = (id) => levels.find((level) => level.id === id).notes.map((note) => note.midi);

test("every level can be finished, in order, from an empty profile", async (t) => {
  const page = await open(t);
  for (const level of levels) {
    await page.goto(game(level.id));
    await start(page);
    await press(page, melody(level.id));
    await page.waitForSelector("#result[open]");
    assert.match(await page.innerText("#result"), /Perfect/, level.id);
  }
  await page.goto(`${site}apps/web/levels.html`);
  await page.waitForFunction(() => document.getElementById("total").textContent.includes("66 of 66"));
});
