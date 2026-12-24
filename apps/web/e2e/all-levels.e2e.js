import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { worlds } from "../scripts/levels.js";
import { game, open, press, site, start } from "./helpers.js";

// The worlds are played side by side to save time. Each starts with the stars of the worlds before it.
describe("every level can be finished, in order", { concurrency: true }, () => {
  worlds.forEach((world, w) =>
    test(world.title, async (t) => {
      const page = await open(t);
      const before = worlds.slice(0, w).flatMap((other) => other.levels);
      await page.addInitScript((progress) => {
        if (!localStorage.getItem("bachtobach.progress.v1")) localStorage.setItem("bachtobach.progress.v1", progress);
      }, JSON.stringify(Object.fromEntries(before.map((level) => [level.id, { stars: 3, score: 1, virtuoso: false }]))));

      for (const level of world.levels) {
        await page.goto(game(level.id));
        await start(page);
        await press(page, level.notes.map((note) => note.midi));
        await page.waitForSelector("#result[open]");
        assert.match(await page.innerText("#result"), /Perfect/, level.id);
      }
      await page.goto(`${site}apps/web/levels.html`);
      const stars = (before.length + world.levels.length) * 3;
      await page.waitForFunction((n) => document.getElementById("total").textContent.includes(`${n} of 66`), stars);
    })
  );
});
