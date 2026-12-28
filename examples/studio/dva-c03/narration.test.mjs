import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { LABS } from "./labs.mjs";
import { CODE_NOTES, packs, sectionsOf, spoken } from "./narration.mjs";
import { phraseAt, phrases } from "./voice.mjs";

const page = readFileSync(new URL("page.html", import.meta.url), "utf8"), PACKS = packs();
const recorded = id => { const f = new URL(`site/voice/${id}.js`, import.meta.url); assert.ok(existsSync(f), `no recordings for ${id}`); let got; new Function("__voice", readFileSync(f, "utf8"))((name, clips) => { assert.equal(name, id); got = clips; }); return got; };

test("every sentence on the page has a current recording", () => {
  for (const [id, lines] of Object.entries(PACKS)) { const clips = recorded(id); for (const l of lines) { assert.ok(clips[l]?.audio, `${id}: not recorded: ${l}`); assert.equal(clips[l].as, spoken(l) === l ? undefined : spoken(l), `${id}: recorded from other words: ${l}`); assert.ok(clips[l].duration > 0.4); } assert.equal(Object.keys(clips).length, lines.length, `${id}: has recordings nobody plays`); }
});
test("every section has a Listen button", () => {
  for (const key of Object.keys(sectionsOf(LABS[0])).filter(k => k !== "solved" && !k.startsWith("quiz"))) assert.ok(page.includes(`data-read="${key}"`), key);
});
test("code notes point at real, ordered lines", () => {
  for (const l of LABS) { const code = l.code.text.split("\n"); let last = 0; for (const [from, to] of CODE_NOTES[l.id]) { assert.ok(from > last && to >= from && to <= code.length, `${l.id}: ${from}-${to}`); assert.ok(code[from - 1].trim() && code[to - 1].trim(), `${l.id}: starts or ends on a blank line`); last = to; } }
});
test("subtitles keep every word, in pieces that fit", () => {
  for (const l of Object.values(PACKS).flat()) { const parts = phrases(l); assert.equal(parts.join(" "), l); for (const p of parts) assert.ok(p.length <= 125, `${p.length}: ${p}`); }
});
test("subtitles move forward through the line and end on the last piece", () => {
  const parts = phrases("One small shop. Every task on the exam."); assert.deepEqual([0, 0.3, 0.9, 1].map(s => phraseAt(parts, s)), [0, 0, 1, 1]);
});
