// Rebuilds apps/web/vendor: the two libraries the game needs, as plain files,
// so GitHub Pages can serve them without a build. Run: npm run vendor
import { copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

await copyFile(path("../node_modules/tone/build/Tone.min.js"), path("../apps/web/vendor/tone.min.js"));
await build({
  stdin: {
    contents: `export { default as Anthropic } from "@anthropic-ai/sdk";
               export { betaTool } from "@anthropic-ai/sdk/helpers/beta/json-schema";`,
    resolveDir: path("../apps/api"),
  },
  bundle: true,
  format: "esm",
  minify: true,
  platform: "browser",
  target: "es2022",
  legalComments: "eof",
  banner: { js: "/* @anthropic-ai/sdk, MIT License, Copyright Anthropic, PBC. Built by scripts/vendor.mjs */" },
  outfile: path("../apps/web/vendor/anthropic.js"),
});
