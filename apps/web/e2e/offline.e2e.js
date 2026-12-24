import assert from "node:assert/strict";
import test from "node:test";
import { game, open, press, site, start } from "./helpers.js";

test("after one visit the game is played with no connection", async (t) => {
  const page = await open(t, { serviceWorkers: "allow" });
  await page.goto(`${site}apps/web/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().setOffline(true);
  await page.goto(game("brother-john"));
  await page.waitForLoadState("networkidle");
  await start(page, { listen: true });
  await page.waitForFunction(() => document.getElementById("message").textContent === "Listen..."); // the piano has loaded
  await press(page, [60, 62, 64, 60, 60, 62, 64, 60, 64, 65, 67]);
  await page.waitForSelector("#result[open]");
  await page.click("#result >> text=Levels");
  await page.waitForSelector("a.card");
  await page.goto(`${site}apps/web/`);
  assert.equal(await page.innerText("h1"), "BACH TO BACH");
});

test("with a connection, a new version of the code is used at once", async (t) => {
  const page = await open(t, { serviceWorkers: "allow" });
  await page.goto(`${site}apps/web/levels.html`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().route("**/css/levels.css", (route) => route.fulfill({ contentType: "text/css", body: "h1 { color: rgb(1, 2, 3); }" }));
  await page.reload();
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("h1")).color), "rgb(1, 2, 3)");
});
