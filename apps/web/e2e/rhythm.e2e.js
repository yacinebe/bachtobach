import assert from "node:assert/strict";
import test from "node:test";
import { game, open, start } from "./helpers.js";

test("Rhythm: the notes fall in time, and playing on time earns three stars", async (t) => {
  const page = await open(t);
  await page.goto(game("brother-john"));
  // A player who presses each key when its note reaches the keyboard.
  await page.evaluate(() => {
    const lane = document.getElementById("lane");
    const played = new Set();
    const look = () => {
      requestAnimationFrame(look);
      if (!document.getElementById("game").classList.contains("moving")) return;
      const bottom = lane.getBoundingClientRect().bottom - 8;
      document.querySelectorAll(".note").forEach((note, i) => {
        const box = note.getBoundingClientRect();
        if (played.has(i) || box.bottom < bottom) return;
        played.add(i);
        const key = [...document.querySelectorAll(".key")].find((k) => Math.abs(k.getBoundingClientRect().left + 2 - box.left) < 2);
        key.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, button: 0 }));
        window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1 }));
      });
    };
    look();
  });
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
