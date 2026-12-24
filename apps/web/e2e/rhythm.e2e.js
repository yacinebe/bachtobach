import assert from "node:assert/strict";
import test from "node:test";
import { game, open, playByEye, press, start } from "./helpers.js";

test("Rhythm: the notes fall in time, and playing on time earns three stars", async (t) => {
  const page = await open(t);
  await page.goto(game("brother-john"));
  await playByEye(page);
  await start(page, { mode: "rhythm" });
  await page.waitForSelector("#result[open]", { timeout: 20_000 });
  assert.match(await page.innerText("#result"), /Right on the beat!/);
});

test("Rhythm: doing nothing gives no star, and Listen starts it again", async (t) => {
  const page = await open(t);
  await page.goto(game("brother-john"));
  await start(page, { mode: "rhythm" });
  for (let i = 0; i < 10; i++) await page.click("#plus");
  await page.waitForSelector("#result[open]", { timeout: 20_000 });
  assert.match(await page.innerText("#result"), /Not yet[^]*0% in time/);
  assert.equal(await page.evaluate(() => localStorage.getItem("bachtobach.progress.v1")), null);

  await page.click("#again");
  await page.waitForLoadState("networkidle");
  await start(page, { mode: "rhythm", listen: true });
  await page.waitForFunction(() => document.getElementById("message").textContent === "Listen...");
  await page.click("#piece_button");
  await page.waitForFunction(() => document.getElementById("message").textContent === "Play!");
});

test("the hard bit: the worst phrase comes back slowly, then faster", async (t) => {
  const page = await open(t);
  await page.goto(game("brother-john"));
  await start(page);
  // One mistake in the last phrase, E F G.
  await press(page, [60, 62, 64, 60, 60, 62, 64, 60, 64, 60, 64, 65, 67]);
  await page.waitForSelector("#result[open]");
  await playByEye(page);
  await page.click("#drill");
  assert.equal(await page.innerText("#tempo"), "72 bpm");
  assert.equal(await page.locator(".note:not(.done)").count(), 3);
  await page.waitForFunction(() => document.getElementById("tempo").textContent === "96 bpm", null, { timeout: 20_000 });
  await page.waitForSelector("#result[open]", { timeout: 25_000 });
  assert.match(await page.innerText("#result"), /You've got it!/);
  await page.click("#again");
  await page.waitForSelector("#intro[open]");
  assert.equal(await page.innerText("#tempo"), "120 bpm");
});
