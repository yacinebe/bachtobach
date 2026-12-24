import assert from "node:assert/strict";
import test from "node:test";
import { giveSong, open, site } from "./helpers.js";

test("a file takes songs and stars to another browser", async (t) => {
  const phone = await open(t, { acceptDownloads: true });
  await giveSong(phone);
  await phone.goto(`${site}apps/web/levels.html`);
  await phone.evaluate(() => localStorage.setItem("bachtobach.progress.v1", JSON.stringify({ "brother-john": { stars: 3, score: 100, virtuoso: false } })));
  const [download] = await Promise.all([phone.waitForEvent("download"), phone.click("#backup_save")]);
  assert.equal(download.suggestedFilename(), "bach-to-bach.json");

  const laptop = await open(t);
  await laptop.goto(`${site}apps/web/levels.html`);
  await laptop.setInputFiles("#backup_file", await download.path());
  await laptop.waitForFunction(() => /1 song added/.test(document.getElementById("backup_status").textContent));
  assert.match(await laptop.innerText("#mine"), /Test/);
  assert.match(await laptop.innerText("#total"), /3 of 66/);
});
