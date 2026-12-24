import assert from "node:assert/strict";
import test from "node:test";
import { levels } from "../scripts/levels.js";
import { game, open, press, start } from "./helpers.js";

test("a level can be played from sheet music, and the choice is remembered", async (t) => {
  const page = await open(t);
  await page.goto(game("fur-elise", "&unlock=all"));
  await start(page);
  await page.click("#view");
  assert.equal(await page.isVisible("#strip"), false);
  const notes = levels.find((level) => level.id === "fur-elise").notes.map((n) => n.midi);
  await press(page, notes.slice(0, 5));
  assert.equal(await page.locator("#stave g.done").count(), 5);
  // The next note is on the marker.
  await page.waitForTimeout(300);
  const [marker, note] = await page.evaluate(() =>
    [".playhead", "#stave g.current ellipse"].map((s) => {
      const box = document.querySelector(s).getBoundingClientRect();
      return box.left + box.width / 2;
    }));
  assert.ok(Math.abs(marker - note) < 3, `${marker} ${note}`);
  await page.reload();
  assert.equal(await page.isVisible("#stave"), true);
});
