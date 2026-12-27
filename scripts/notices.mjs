import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const read = (file) => readFileSync(file, "utf8");
const lock = JSON.parse(read("package-lock.json"));
const sections = [];
for (const [path, info] of Object.entries(lock.packages)) {
  if (!path || info.dev || info.link) continue;
  const { name, version } = JSON.parse(read(join(path, "package.json")));
  if (version !== info.version) throw new Error("Unexpected version of " + name);
  const notices = readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^(licen[cs]e|copying|notice)([.-]|$)/i.test(entry.name))
    .map((entry) => read(join(path, entry.name)));
  if (!notices.length && name === "@pixi/colord" && version === "2.9.6") {
    notices.push(read("third-party/colord/LICENSE.md"), read("third-party/colord/README.md"));
  }
  if (!notices.length || notices.some((text) => !text.trim()))
    throw new Error("Missing notice for " + name);
  sections.push(`## ${name}@${version}\n\n${notices.join("\n\n")}`);
}
writeFileSync("dist/THIRD-PARTY-NOTICES.txt", sections.sort().join("\n\n") + "\n");
