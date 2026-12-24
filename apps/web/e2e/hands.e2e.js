import assert from "node:assert/strict";
import test from "node:test";
import { bothHands } from "../scripts/hands.js";
import { levels } from "../scripts/levels.js";
import { choose, game, open, playByEye, press, site, start } from "./helpers.js";

const both = bothHands(levels.find((level) => level.id === "ode-to-joy"));

test("both hands: two keys are asked for together, and the level can be won", async (t) => {
  const page = await open(t);
  await page.goto(`${site}apps/web/levels.html?unlock=all`);
  await page.selectOption("select[name=version]", "both");
  await page.goto(game("ode-to-joy"));
  await start(page);
  assert.match(await page.innerText("#level_text"), /both hands/);
  assert.equal(await page.locator(".key.hint").count(), 2);
  await press(page, both.notes[1].midi);
  assert.equal(await page.locator(".key.hint").count(), 1);
  await press(page, [both.notes[0].midi, ...both.notes.slice(2).map((note) => note.midi)]);
  await page.waitForSelector("#result[open]");
  assert.equal(await page.innerText("#result_title"), "Perfect!");
});

test("both hands in Rhythm mode", async (t) => {
  const page = await open(t);
  await page.goto(game("brother-john"));
  await choose(page, { version: "both", view: "falling" });
  await start(page, { mode: "rhythm" });
  await playByEye(page);
  await page.waitForSelector("#result[open]", { timeout: 20000 });
  assert.match(await page.innerText("#result_numbers"), /Missed\s*0/);
});
