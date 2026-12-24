import assert from "node:assert/strict";
import test from "node:test";
import { fakeClaude, giveSong, open, site, start, press } from "./helpers.js";

const piece = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("bachtobach.songs.v1"))[0].piece);

test("one wrong note is fixed in two taps, saved, and played", async (t) => {
  const page = await open(t);
  await giveSong(page);
  await page.goto(`${site}apps/web/levels.html`);
  await page.click("text=Fix a note");
  await page.click("#step3");
  await page.click("[data-do=up]");
  assert.match(await page.innerText("#current"), /C#4, 1 beat/);
  await page.click("[data-do=longer]");
  await page.click("#undo");
  await page.click("#save");
  await page.waitForURL("**/game.html?level=my-test");
  assert.equal(await piece(page), "C4 D4 E4 C#4 | E4 F4 G4:2 | C4 D4 E4 C4 | E4 F4 G4:2");
  assert.equal(await page.isVisible("#intro_doubt"), false);
  await start(page);
  await press(page, [60, 62, 64, 61, 64, 65, 67, 60, 62, 64, 60, 64, 65, 67]);
  await page.waitForSelector("#result[open]");
});

test("the keyboard edits too, and Listen shows the note being played", async (t) => {
  const page = await open(t);
  await giveSong(page);
  await page.goto(`${site}apps/web/edit.html?song=my-test`);
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  assert.match(await page.innerText("#current"), /Note 2 of 14: C#4/);
  await page.keyboard.press("Space");
  await page.waitForSelector("#step3.playing");
  await page.click("#step3");
  assert.equal(await page.innerText("#listen"), "Listen from here");
  await page.keyboard.press("Delete");
  assert.match(await page.innerText("#current"), /of 13/);
  for (let i = 0; i < 40; i++) await page.keyboard.press("ArrowUp");
  assert.match(await page.innerText("#current"), /too far/);
});

test("making a fixed song again asks first", async (t) => {
  const page = await open(t);
  const requests = await fakeClaude(page);
  await giveSong(page, { confidence: "edited" });
  await page.goto(`${site}apps/web/levels.html`);
  await page.click("[data-do=again]");
  assert.equal(await page.innerText("[data-do=again]"), "Lose your fixes?");
  assert.equal(requests.length, 0);
});

test("a song that does not exist goes back to the map", async (t) => {
  const page = await open(t);
  await page.goto(`${site}apps/web/edit.html?song=my-nothing`);
  await page.waitForURL("**/levels.html");
});
