import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import test from "node:test";
import { open, site } from "./helpers.js";

/** Like GitHub Pages: browsers are told to keep every file for ten minutes. `change` edits a file on its way out. */
async function pagesLikeServer(t) {
  const state = { change: (path, body) => body };
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0].slice(1);
    const response = await fetch(site + path);
    let body = Buffer.from(await response.arrayBuffer());
    if (/\.(html|js|css)$/.test(path)) body = Buffer.from(state.change(path, body.toString()));
    const etag = `"${body.length}"`;
    const headers = { "content-type": response.headers.get("content-type"), "cache-control": "max-age=600", etag };
    if (req.headers["if-none-match"] === etag) return res.writeHead(304, headers).end();
    res.writeHead(response.status, headers).end(body);
  });
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return { state, url: `http://localhost:${server.address().port}/apps/web/levels.html` };
}

test("someone who was here before gets a new version at once, page and scripts together", async (t) => {
  const { state, url } = await pagesLikeServer(t);
  // The version before: no unlock button, and a script that knows nothing about it.
  const script = await readFile(new URL("../scripts/map.js", import.meta.url), "utf8");
  const withoutButton = script.replace(/^\s*\$\("unlock"\)\.(textContent|dataset).*$/gm, "").replace(/\$\("unlock"\)\.addEventListener[\s\S]*?\n\}\);\n/, "");
  assert.doesNotMatch(withoutButton, /"unlock"/);
  state.change = (path, body) =>
    path.endsWith("levels.html") ? body.replace(/.*id="unlock".*\n/, "") : path.endsWith("scripts/map.js") ? withoutButton : body;

  const page = await open(t, { serviceWorkers: "allow" });
  await page.goto(url);
  await page.waitForSelector("a.card");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.goto(url);
  await page.waitForSelector("a.card");
  assert.equal(await page.locator("#unlock").count(), 0);

  state.change = (path, body) => body; // the new version is out
  await page.goto("about:blank");
  await page.goto(url);
  await page.waitForSelector("a.card");
  await page.click("#unlock");
  assert.equal(await page.locator("a.card").count(), 22);
});
