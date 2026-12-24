import assert from "node:assert/strict";
import test from "node:test";
import { levels } from "../scripts/levels.js";
import { game, open, press, site, start } from "./helpers.js";

const loaded = (page, selector) => page.locator(selector).evaluateAll((all) => all.filter((img) => img.naturalWidth > 0).length);

test("pictures show on the map, while playing, and at the end", async (t) => {
  const page = await open(t);
  await page.goto(`${site}apps/web/levels.html?unlock=all`);
  await page.waitForLoadState("networkidle");
  assert.equal(await loaded(page, ".card .photo"), levels.filter((level) => level.picture).length);
  const level = levels.find((l) => l.id === "zelda");
  await page.goto(game("zelda"));
  await page.waitForLoadState("networkidle");
  await start(page);
  assert.ok(await page.isVisible("#backdrop"));
  assert.equal(await loaded(page, "#backdrop .photo"), 2);
  await press(page, level.notes.map((n) => n.midi));
  await page.waitForSelector("#result[open] #result_art .photo");
});
