import assert from "node:assert/strict";
import test from "node:test";
import { challengeHash } from "../scripts/challenge.js";
import { easyVersion } from "../scripts/easy.js";
import { levels } from "../scripts/levels.js";
import { game, open, press, site, start } from "./helpers.js";

const level = levels.find((l) => l.id === "ode-to-joy");
const midis = (notes) => notes.map((n) => n.midi);
const progress = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("bachtobach.progress.v1")));

test("the easy version has fewer notes and earns two stars", async (t) => {
  const page = await open(t);
  await page.goto(`${site}apps/web/levels.html?unlock=all`);
  await page.selectOption("select[name=version]", "easy");
  await page.goto(game("ode-to-joy"));
  const easy = easyVersion(level);
  assert.equal(await page.locator(".note").count(), easy.notes.length);
  await start(page);
  await press(page, midis(easy.notes));
  await page.waitForSelector("#result[open]");
  assert.match(await page.innerText("#result"), /try it with all the notes/);
  assert.equal((await progress(page))["ode-to-joy"].stars, 2);
});

test("a challenge link goes from one player to another", async (t) => {
  const first = await open(t, { permissions: ["clipboard-read", "clipboard-write"] });
  await first.goto(game("brother-john"));
  await start(first);
  await press(first, midis(levels[0].notes));
  await first.click("#share");
  await first.waitForFunction(() => /Link copied/.test(document.getElementById("result_challenge").textContent));
  const link = (await first.evaluate(() => navigator.clipboard.readText())).match(/http\S+/)[0];

  const second = await open(t);
  await second.goto(link);
  assert.match(await second.innerText("#intro_challenge"), /A friend scored \d+ in Normal mode/);
  await start(second);
  await press(second, [61, ...midis(levels[0].notes)]);
  await second.waitForSelector("#result[open]");
  assert.match(await second.innerText("#result_challenge"), /more points to catch your friend/);
});

test("a friend's own song can be played with no key, then kept", async (t) => {
  const page = await open(t);
  const song = { id: "my-x", title: "<i>Ours</i>", composer: "Us", bpm: 120, piece: "C4 D4 E4 | F4 G4" };
  await page.goto(`${site}apps/web/game.html${challengeHash({ level: song, score: 5, mode: "normal" })}`);
  assert.equal(await page.innerText("#title_text"), "<i>Ours</i>");
  await start(page);
  await press(page, [60, 62, 64, 65, 67]);
  await page.waitForSelector("#result[open]");
  assert.match(await page.innerText("#result_challenge"), /You beat your friend/);
  assert.equal(await progress(page), null);
  await page.click("#keep");
  await page.goto(`${site}apps/web/levels.html`);
  assert.equal(await page.innerText("#mine h3"), "<i>Ours</i>");
});
