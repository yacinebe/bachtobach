import assert from "node:assert/strict";
import test from "node:test";
import { levels } from "../scripts/levels.js";
import { ANSWER, fakeClaude, game, open, press, site, start } from "./helpers.js";

const melody = (id) => levels.find((level) => level.id === id).notes.map((note) => note.midi);

test("from the front page to a perfect first level, with the computer keyboard", async (t) => {
  const page = await open(t);
  await page.goto(site);
  await page.waitForURL("**/apps/web/");
  await page.click("text=Play now");
  await page.waitForSelector("a.card");
  assert.equal(await page.locator("a.card").count(), 1);
  await page.click("a.card");
  await start(page);
  const codes = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".key")].map((k) => [k.dataset.midi, k.dataset.code])));
  for (const midi of melody("brother-john")) await page.keyboard.press(codes[midi]);
  await page.waitForSelector("#result[open]");
  assert.match(await page.innerText("#result"), /Perfect/);
  await page.click("text=Next level");
  await page.waitForURL("**mary**");
});

test("a locked level sends the player back to the map", async (t) => {
  const page = await open(t);
  await page.goto(game("zelda"));
  await page.waitForURL("**/levels.html");
});

test("a wrong note goes back to the start of the phrase", async (t) => {
  const page = await open(t);
  await page.goto(game("greensleeves", "&unlock=all"));
  await start(page);
  const notes = melody("greensleeves");
  await press(page, [...notes.slice(0, 9), notes[9] + 1]);
  assert.match(await page.innerText("#message"), /Too high! Back to the start of the phrase/);
});

test("the clock ends a run", async (t) => {
  const page = await open(t);
  await page.clock.install();
  await page.goto(game("brother-john"));
  await start(page, { mode: "virtuoso" });
  assert.equal(await page.locator(".hint").count(), 0);
  await press(page, 60);
  await page.clock.runFor(31_000);
  assert.match(await page.innerText("#result"), /Time's up/);
});

test("Listen plays to the end, and playing a key stops it", async (t) => {
  const page = await open(t);
  await page.goto(game("toccata-in-d-minor", "&unlock=all"));
  await page.waitForLoadState("networkidle");
  await start(page, { listen: true });
  for (let i = 0; i < 15; i++) await page.click("#plus");
  assert.equal(await page.innerText("#tempo"), "220 bpm");
  await page.waitForFunction(() => document.getElementById("piece_button").textContent === "Listen");
  await page.click("#piece_button");
  await press(page, melody("toccata-in-d-minor")[0]);
  assert.equal(await page.innerText("#piece_button"), "Listen");
  assert.equal(await page.innerText("#score"), "10 pts");
});

test("on a phone, by touch, nothing is wider than the screen", async (t) => {
  const page = await open(t, { viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true });
  await page.goto(`${site}apps/web/levels.html`);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.ok(await fits());
  await page.goto(game("brother-john"));
  await start(page);
  await page.tap('[data-midi="60"]');
  assert.equal(await page.innerText("#score"), "10 pts");
  assert.ok(await fits());
});

test("a song name becomes a level, with the player's own key", async (t) => {
  const page = await open(t);
  let working = false;
  const requests = await fakeClaude(page, () => (working ? ANSWER : 401));
  await page.goto(`${site}apps/web/levels.html`);
  await page.waitForSelector("#maker button:enabled");
  await page.fill("#song", "test song");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#key_dialog[open]");
  await page.fill("#key", "wrong");
  await page.click('#key_dialog button[value="save"]');
  await page.waitForFunction(() => /did not accept/.test(document.getElementById("key_reason").textContent));
  working = true;
  await page.fill("#key", "right");
  await page.click('#key_dialog button[value="save"]');
  await page.waitForURL("**/game.html?level=my-**");
  assert.equal(requests.at(-1).headers().authorization, "Bearer right");
  assert.ok(await page.isVisible("#intro_doubt"));

  await page.goto(`${site}apps/web/levels.html`);
  assert.equal(await page.locator("#mine h3").innerText(), "<b>Test</b> Song");
  await page.click("#key_forget");
  assert.equal(await page.evaluate(() => sessionStorage.length), 0);
  const remove = page.locator("#mine [data-do=delete]");
  await remove.click();
  await remove.click();
  assert.equal(await page.isVisible("#mine"), false);
});

test("a song that is already in the game needs no key", async (t) => {
  const page = await open(t);
  await page.goto(`${site}apps/web/levels.html`);
  await page.waitForSelector("#maker button:enabled");
  await page.fill("#song", "fur elise");
  await page.keyboard.press("Enter");
  await page.waitForURL("**my-fur-elise");
});
