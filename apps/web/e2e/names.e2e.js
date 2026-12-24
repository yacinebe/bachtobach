import assert from "node:assert/strict";
import test from "node:test";
import { game, giveSong, open, site, start } from "./helpers.js";

test("Do Ré Mi Fa is chosen on the start screen and kept everywhere", async (t) => {
  const page = await open(t);
  await giveSong(page);
  await page.goto(game("brother-john"));
  await page.check('input[name="names"][value="solfege"]');
  await start(page);
  const named = () => page.locator('[data-midi="60"] span').innerText();
  assert.equal(await named(), "Do");
  assert.equal(await page.locator(".note").first().innerText(), "Do");
  await page.goto(game("mary-had-a-little-lamb", "&unlock=all"));
  assert.equal(await named(), "Do");
  await page.goto(`${site}apps/web/edit.html?song=my-test`);
  assert.match(await page.innerText("#current"), /Do4/);
});
