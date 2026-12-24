import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { levels } from "../scripts/levels.js";

const web = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(web + path, "utf8");
const [code, media] = vm.runInNewContext(`${read("sw.js")}; [CODE, MEDIA]`, { self: { addEventListener() {} } });
const kept = new Set([...code, ...media]);

test("every file kept for offline play exists", () => {
  for (const path of kept) assert.ok(existsSync(web + path), path);
});

test("every file the game needs is kept", () => {
  const pages = readdirSync(web).filter((name) => name.endsWith(".html"));
  const needed = [
    ...pages,
    ...readdirSync(`${web}scripts`).map((name) => `scripts/${name}`),
    ...readdirSync(`${web}css`).map((name) => `css/${name}`),
    ...levels.flatMap((level) => (level.picture ? [level.picture.slice(2)] : [])),
    ...pages.flatMap((page) => [...read(page).matchAll(/(?:src|href)="\.\/([^"#?]+)"/g)].map((match) => match[1])),
    ...JSON.parse(read("manifest.webmanifest")).icons.map((icon) => icon.src.slice(2)),
    ...["base", "landing", "levels", "game", "edit"].flatMap((name) => [...read(`css/${name}.css`).matchAll(/url\("\.\.\/([^"]+)"\)/g)].map((match) => match[1])),
  ];
  assert.deepEqual([...new Set(needed)].filter((path) => !kept.has(path)), []);
});
