#!/usr/bin/env node
// Builds the DVA-C03 course as one offline HTML file.
//   node examples/studio/dva-c03/build.mjs [--out <page.html>] [--no-voice]
//   node examples/studio/dva-c03/build.mjs --voice     records new or changed sentences first (needs setup.mjs --voice)
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LABS } from "./labs.mjs";

const { buildSync } = createRequire(new URL("../../../package.json", import.meta.url))("esbuild");
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, "../../.."), read = f => readFileSync(join(HERE, f), "utf8"), font = f => readFileSync(join(ROOT, "gallery/fonts", f)).toString("base64");
const args = process.argv, at = args.indexOf("--out"), out = resolve(at > 0 ? args[at + 1] : join(ROOT, "dist/dva-c03.html")), voicePath = join(HERE, "voice.json");
const lines = [...new Set(LABS.flatMap(l => l.steps.map(s => s.say)))], kept = existsSync(voicePath) ? JSON.parse(read("voice.json")) : {};

if (args.includes("--voice")) {
  const { createNarrator } = await import("../../../scripts/studio-voice.mjs"), fresh = lines.filter(l => !kept[l]);
  if (fresh.length) { const say = await createNarrator(); for (const [i, l] of fresh.entries()) { kept[l] = await say(l); if (i % 10 === 9) console.log(`${i + 1} of ${fresh.length}`); } }
  writeFileSync(voicePath, JSON.stringify(Object.fromEntries(lines.map(l => [l, kept[l]]))).replaceAll('},"', '},\n"') + "\n");
}
const voice = args.includes("--no-voice") ? {} : Object.fromEntries(lines.filter(l => kept[l]).map(l => [l, kept[l]]));
const app = buildSync({ entryPoints: [join(HERE, "app.mjs")], bundle: true, write: false, format: "iife", platform: "browser", target: ["es2022"], minify: true }).outputFiles[0].text;
// Replacements are functions so that "$" in the code is never read as a pattern.
const html = read("page.html")
  .replace("/*CSS*/", () => read("page.css").replace("__SANS__", () => font("manrope-latin.woff2")).replace("__MONO__", () => font("ibm-plex-mono-latin-500.woff2")))
  .replace("/*VOICE*/", () => JSON.stringify(voice).replaceAll("<", "\\u003c"))
  .replace("/*APP*/", () => app.replaceAll("</script", "<\\/script"));
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, html);
console.log(`${out}: ${(html.length / 1024).toFixed(0)} KB, ${Object.keys(voice).length} of ${lines.length} lines voiced`);
