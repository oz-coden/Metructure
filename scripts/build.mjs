import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { awardIndex } from "../src/game/awards.ts";
import { notices } from "./notices.mjs";

// Play serves the game as a single, independently hosted runner.html.
const { output } = await build({ build: { write: false } });
const files = new Map(output.map((file) => [file.fileName, file]));
function take(path) {
  const file = files.get(path);
  if (!file) throw new Error("Missing build output: " + path);
  files.delete(path);
  return file.type === "chunk" ? file.code : Buffer.from(file.source).toString("utf8");
}

const html = take("index.html")
  .replace(
    /href="\.\/(assets\/[^"]+\.svg)"/,
    (_, path) =>
      'href="data:image/svg+xml;base64,' + Buffer.from(take(path)).toString("base64") + '"',
  )
  .replace(
    /<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/,
    (_, path) => "<style>" + take(path) + "</style>",
  )
  .replace(
    /<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/,
    (_, path) =>
      '<script type="module">' + take(path).replace(/<\/script/gi, "<\\/script") + "</script>",
  )
  .replace(
    "</body>",
    () =>
      '<script type="application/json" id="metructure-awards">' +
      JSON.stringify(awardIndex).replaceAll("<", "\\u003c") +
      "</script>\n" +
      '<pre hidden id="third-party-notices">' +
      notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</pre>\n</body>",
  );

if (
  files.size ||
  /(?:src|href)="\.\/assets\//.test(html) ||
  !html.includes('id="third-party-notices"')
)
  throw new Error("Incomplete standalone build. Unused files: " + [...files.keys()].join(", "));
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", html);
console.log("dist/index.html", Buffer.byteLength(html), "bytes");
