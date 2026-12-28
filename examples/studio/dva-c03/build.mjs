#!/usr/bin/env node
// Builds the DVA-C03 course.
//   node examples/studio/dva-c03/build.mjs [--out <page.html>] [--no-voice]   one offline file with every recording inside
//   node examples/studio/dva-c03/build.mjs --site                             site/index.html, which loads site/voice/<lab>.js as needed
//   node examples/studio/dva-c03/build.mjs --voice [--only 1.1,1.2]           records new or changed sentences (needs setup.mjs --voice)
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { packs, spoken } from "./narration.mjs";

const { buildSync } = createRequire(new URL("../../../package.json", import.meta.url))("esbuild");
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, "../../.."), read = f => readFileSync(join(HERE, f), "utf8"), font = f => readFileSync(join(ROOT, "gallery/fonts", f)).toString("base64");
const args = process.argv, value = name => (args.includes(name) ? args[args.indexOf(name) + 1] : null), site = args.includes("--site"), PACKS = packs();
const out = site ? join(HERE, "site/index.html") : resolve(value("--out") ?? join(ROOT, "dist/dva-c03.html"));

// A recording file is a script, so the page can load it from a folder as well as from a server.
const file = id => join(HERE, "site/voice", `${id}.js`), HEAD = id => `__voice(${JSON.stringify(id)}, `;
const load = id => (existsSync(file(id)) ? JSON.parse(readFileSync(file(id), "utf8").slice(HEAD(id).length, -3)) : {});
const store = (id, clips) => { mkdirSync(dirname(file(id)), { recursive: true }); writeFileSync(file(id), `${HEAD(id)}${JSON.stringify(clips).replaceAll('},"', '},\n"')});\n`); };

if (args.includes("--voice")) {
  const { createNarrator } = await import("../../../scripts/studio-voice.mjs"), only = value("--only")?.split(","); let say;
  for (const [id, lines] of Object.entries(PACKS)) {
    if (only && !only.includes(id)) continue;
    const kept = load(id), as = l => (spoken(l) === l ? undefined : spoken(l)), fresh = lines.filter(l => !kept[l] || kept[l].as !== as(l)), keep = () => store(id, Object.fromEntries(lines.filter(l => kept[l]).map(l => [l, kept[l]])));
    for (const [i, l] of fresh.entries()) { say ??= await createNarrator(); kept[l] = { ...(await say(spoken(l))), as: as(l) }; if (i % 10 === 9) keep(); }
    keep(); console.log(`${id}: ${lines.length} lines, ${fresh.length} recorded`);
  }
  if (only) process.exit(0);
}

const clips = Object.fromEntries(Object.entries(PACKS).map(([id, lines]) => { const kept = args.includes("--no-voice") ? {} : load(id); return [id, Object.fromEntries(lines.filter(l => kept[l]).map(l => [l, kept[l]]))]; }));
const voiced = Object.values(clips).reduce((n, c) => n + Object.keys(c).length, 0), total = Object.values(PACKS).reduce((n, l) => n + l.length, 0);
// The site names each file's hash, so a changed recording is never served from an old cache.
const voice = site ? { files: Object.fromEntries(Object.keys(PACKS).map(id => [id, createHash("sha256").update(readFileSync(file(id))).digest("hex").slice(0, 10)])) } : { clips };
const app = buildSync({ entryPoints: [join(HERE, "app.mjs")], bundle: true, write: false, format: "iife", platform: "browser", target: ["es2022"], minify: true }).outputFiles[0].text;
// Replacements are functions so that "$" in the code is never read as a pattern.
const html = read("page.html")
  .replace("/*CSS*/", () => read("page.css").replace("__SANS__", () => font("manrope-latin.woff2")).replace("__MONO__", () => font("ibm-plex-mono-latin-500.woff2")))
  .replace("/*VOICE*/", () => JSON.stringify(voice).replaceAll("<", "\\u003c"))
  .replace("/*APP*/", () => app.replaceAll("</script", "<\\/script"));
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, html);
console.log(`${out}: ${(html.length / 1024).toFixed(0)} KB, ${voiced} of ${total} lines voiced`);
