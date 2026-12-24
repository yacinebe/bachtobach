import assert from "node:assert/strict";
import test from "node:test";
import { game, giveSong, open, site, start } from "./helpers.js";

test("how to play is chosen once on the level page, and every song uses it", async (t) => {
  const page = await open(t);
  await giveSong(page);
  await page.goto(`${site}apps/web/levels.html?unlock=all`);
  await page.selectOption("select[name=mode]", "practice");
  assert.match(await page.innerText("#choices_hint"), /No clock/);
  await page.selectOption("select[name=speed]", "60");
  await page.selectOption("select[name=names]", "solfege");
  await page.selectOption("select[name=view]", "stave");

  for (const [id, bpm] of [["brother-john", 72], ["ode-to-joy", 76], ["my-test", 72]]) {
    await page.goto(game(id));
    assert.match(await page.innerText("#intro_settings"), new RegExp(`Practice mode, ${bpm} bpm, Do Ré Mi Fa, Sheet music`), id);
    await start(page, { mode: "practice" });
    assert.equal(await page.innerText("#tempo"), `${bpm} bpm`);
    assert.equal(await page.innerText("#chrono"), "No clock");
    assert.equal(await page.locator('[data-midi="60"] span').innerText(), "Do");
    assert.ok(await page.isVisible("#stave"));
  }

  await page.goto(`${site}apps/web/edit.html?song=my-test`);
  assert.match(await page.innerText("#current"), /Do4/);
  await page.goto(`${site}apps/web/levels.html`);
  assert.equal(await page.inputValue("select[name=speed]"), "60");
});

test("one button opens every level, and closes them again", async (t) => {
  const page = await open(t);
  await page.goto(`${site}apps/web/levels.html`);
  await page.waitForSelector("a.card");
  assert.equal(await page.locator("a.card").count(), 1);
  await page.click("#unlock");
  assert.equal(await page.locator("a.card").count(), 22);
  await page.goto(game("bohemian-rhapsody"));
  assert.equal(await page.innerText("#intro_title"), "Bohemian Rhapsody");

  // The address does not win over the button.
  await page.goto(`${site}apps/web/levels.html?unlock=all`);
  await page.click("#unlock");
  await page.reload();
  await page.waitForSelector("a.card");
  assert.equal(await page.locator("a.card").count(), 1);
});
