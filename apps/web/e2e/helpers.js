// The game in a real browser, served as plain files like on GitHub Pages.

import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".mp3": "audio/mpeg", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json" };

let server;
let browser;
export let site;

before(async () => {
  server = createServer((req, res) => {
    let file = join(ROOT, normalize(decodeURIComponent(req.url.split("?")[0])));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (req.method !== "GET" || !existsSync(file)) return res.writeHead(req.method === "GET" ? 404 : 405, { "content-type": "text/html" }).end("<h1>No</h1>");
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, resolve));
  site = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
});

after(async () => {
  await browser?.close();
  server?.close();
  server?.closeAllConnections();
});

/** A page in a fresh browser profile. The test fails if the page throws or misses a file. */
export async function open(t, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block", ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (r) => r.status() >= 400 && r.request().method() === "GET" && errors.push(`${r.status()} ${r.url()}`));
  t.after(async () => {
    await context.close();
    if (errors.length) throw new Error(errors.join("\n"));
  });
  return page;
}

export const game = (level, extra = "") => `${site}apps/web/game.html?level=${level}${extra}`;

/** Save settings without going through the level page. Says if anything changed. */
export const choose = (page, settings) =>
  page.evaluate((wanted) => {
    let changed = false;
    for (const [name, value] of Object.entries(wanted)) {
      const before = localStorage.getItem(`bachtobach.${name}`) ?? { mode: "normal" }[name];
      localStorage.setItem(`bachtobach.${name}`, value);
      changed ||= before !== value;
    }
    return changed;
  }, settings);

export async function start(page, { mode = "normal", listen = false } = {}) {
  // As if chosen on the level page. A challenge link brings its own mode.
  if (await choose(page, { mode })) {
    await page.reload();
    await page.waitForLoadState("networkidle");
  }
  await page.click(`#intro button[value="${listen ? "listen" : "play"}"]`);
  // The game starts when the dialog's close event has run.
  await page.waitForFunction(() => document.getElementById("message").textContent !== "");
}

/** Press and release piano keys, given as MIDI numbers. */
export const press = (page, midis) =>
  page.evaluate((all) => {
    for (const midi of all) {
      const key = document.querySelector(`[data-midi="${midi}"]`);
      key.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, button: 0 }));
      window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1 }));
    }
  }, [midis].flat());

/** A player who presses each key when its note reaches the keyboard. */
export const playByEye = (page) =>
  page.evaluate(() => {
    const lane = document.getElementById("lane");
    const played = new Set();
    const look = () => {
      requestAnimationFrame(look);
      if (!document.getElementById("game").classList.contains("moving")) return played.clear();
      const bottom = lane.getBoundingClientRect().bottom - 8;
      document.querySelectorAll(".note").forEach((note, i) => {
        const box = note.getBoundingClientRect();
        if (box.bottom < bottom) return played.delete(i);
        if (played.has(i) || note.matches(".done, .missed")) return;
        played.add(i);
        const key = [...document.querySelectorAll(".key")].find((k) => Math.abs(k.getBoundingClientRect().left + 2 - box.left) < 2);
        key.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, button: 0 }));
        window.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1 }));
      });
    };
    look();
  });

/** What Claude would answer for a small song. */
export const ANSWER = {
  found: true, reason: "", title: "<b>Test</b> Song", composer: "A & B", bpm: 100, beatsPerBar: 4, confidence: "medium",
  story: "A story.", success: "Yes!", source: "", phrases: [["C4 D4 E4 C4", "C4 D4 E4 C4"], ["E4 F4 G4:2", "E4 F4 G4:2"]],
};

/** Stand in for the Claude API. `reply` gets the request body and returns the save_level input, or a status code. */
export async function fakeClaude(page, reply = () => ANSWER) {
  const requests = [];
  await page.context().route("https://api.anthropic.com/**", async (route) => {
    const request = route.request();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 200, headers });
    requests.push(request);
    const input = reply(request.postDataJSON());
    if (typeof input === "number") return route.fulfill({ status: input, headers, json: { type: "error", error: { type: "error", message: "no" } } });
    return route.fulfill({
      headers,
      json: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "tool_use", id: "toolu_1", name: "save_level", input }] },
    });
  });
  return requests;
}

/** Put a song in "My songs" without going through the engine. */
export const giveSong = (page, song = {}) =>
  page.addInitScript((value) => {
    if (!localStorage.getItem("bachtobach.songs.v1")) localStorage.setItem("bachtobach.songs.v1", JSON.stringify([value]));
  }, { id: "my-test", title: "Test", composer: "Me", bpm: 120, story: "", success: "Yes!", confidence: "medium", source: "", asked: "test", piece: "C4 D4 E4 C4 | E4 F4 G4:2 | C4 D4 E4 C4 | E4 F4 G4:2", ...song });
