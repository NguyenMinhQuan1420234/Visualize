import assert from "node:assert/strict";
import { test } from "node:test";
import { DOMAINS, SKILLS, TASKS } from "./syllabus.mjs";
import { LABS, labOf, settled } from "./labs.mjs";
import { SOURCES } from "./sources.mjs";

const end = (id, set) => { const lab = labOf(id); return settled(lab, { ...lab.defaults, ...set }); };

test("the syllabus holds every numbered skill in the DVA-C03 guide", () => {
  const counts = { "1.1": 10, "1.2": 4, "1.3": 4, "2.1": 7, "2.2": 7, "2.3": 5, "3.1": 5, "3.2": 5, "3.3": 9, "4.1": 5, "4.2": 5, "4.3": 6 };
  const expected = Object.entries(counts).flatMap(([t, n]) => Array.from({ length: n }, (_, i) => `${t}.${i + 1}`));
  assert.deepEqual(Object.keys(SKILLS), expected); assert.equal(expected.length, 72);
  assert.deepEqual(DOMAINS.map(d => d.weight), [30, 26, 22, 22]);
  assert.deepEqual(LABS.map(l => l.id), Object.keys(TASKS));
});

test("every page named exists in the source list, and every listed page is used", () => {
  const named = [...Object.values(SKILLS).map(s => s[2]), ...LABS.flatMap(l => l.facts.map(f => f[1])), "guide"];
  for (const id of named) assert.ok(SOURCES[id], id);
  for (const id of Object.keys(SOURCES)) assert.ok(named.includes(id), "unused: " + id);
});

for (const lab of LABS) test(`${lab.id} is complete, repeatable and solvable`, () => {
  const ids = new Set(lab.controls.map(c => c.id));
  assert.deepEqual([...ids].sort(), Object.keys(lab.defaults).sort());
  const lines = lab.code.text.split("\n").length;
  for (const s of lab.steps) {
    for (const [k, v] of Object.entries(s.set)) {
      const c = lab.controls.find(c => c.id === k); assert.ok(c, k);
      if (c.kind === "range") assert.ok(v >= c.min && v <= c.max, `${k}=${v}`); if (c.kind === "choice") assert.ok(c.options.some(o => o[0] === v), v);
    }
    assert.ok(s.hl[0] >= 1 && s.hl[1] <= lines && s.hl[0] <= s.hl[1], "highlight"); assert.ok((s.from ?? 0) < (s.to ?? lab.loop));
  }
  for (const q of lab.quiz) { assert.equal(q.a.length, 4); assert.equal(q.a.filter(a => a[1]).length, 1); assert.ok(q.a.every(a => a[2])); }
  // Try the corners and the middle of every control: no NaN anywhere, and at least one setting solves the challenge.
  const values = c => c.kind === "toggle" ? [false, true] : c.kind === "choice" ? c.options.map(o => o[0]) : [...new Set([c.min, c.max, lab.defaults[c.id], c.min + Math.round((c.max - c.min) / 2 / c.step) * c.step, ...lab.steps.map(s => s.set[c.id]).filter(v => v !== undefined)])];
  let all = [{}]; for (const c of lab.controls) all = all.flatMap(p => values(c).map(v => ({ ...p, [c.id]: v })));
  assert.ok(all.some(p => lab.challenge.check(p, settled(lab, p))), "nothing solves the challenge");
  assert.ok(!lab.challenge.check(lab.defaults, settled(lab, lab.defaults)), "already solved at the start");
  for (const p of all) for (const t of [0, lab.loop / 3, lab.loop]) { const m = lab.model(p, t); assert.deepEqual(m, lab.model(p, t)); assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(lab.read(m, p)))); }
});

test("1.1: no order is created or destroyed", () => {
  for (const queue of [true, false]) for (const rate of [10, 50, 100]) for (const t of [0, 2, 5, 9, 18]) { const m = labOf("1.1").model({ rate, workers: 20, queue }, t); assert.ok(Math.abs(m.arrived - m.done - m.waiting - m.lost) < 1e-9); }
  assert.equal(end("1.1", {}).lost, 400); assert.equal(end("1.1", { queue: true }).longest, 20);
});
test("1.2: partial responses save the good orders, and the queue alone does not", () => {
  assert.equal(end("1.2", { partial: true, dlq: true }).repeats, 0); assert.equal(end("1.2", { dlq: true, maxReceive: 3 }).goodInDlq, 4); assert.equal(end("1.2", { dlq: true, maxReceive: 3 }).repeats, 8);
});
test("1.3: capacity follows AWS's arithmetic", () => {
  assert.equal(end("1.3", { key: "date" }).served[0], 1000); assert.equal(end("1.3", { key: "customer", size: 1.5, writes: 2000 }).units, 4000); assert.equal(end("1.3", { key: "customer", size: 1.5, writes: 2000 }).refused, 0);
});
test("2.1: an explicit deny wins over any allow, and an hour ends the session", () => {
  assert.equal(end("2.1", {}).allowed, true); assert.equal(end("2.1", { deny: true }).reason, "explicit deny"); assert.equal(end("2.1", { minutes: 59 }).allowed, true); assert.equal(end("2.1", { minutes: 60 }).allowed, false);
});
test("2.2: 4 KB fits in one Encrypt call and 5 KB does not", () => { assert.equal(end("2.2", { size: 4 }).ok, true); assert.equal(end("2.2", { size: 5 }).ok, false); assert.equal(end("2.2", { size: 1000, mode: "envelope" }).sentToKms, 0); });
test("2.3: a blocked prompt never reaches the model, and the log keeps a masked card", () => { const m = end("2.3", { guard: true }); assert.equal(m.modelCalled, false); assert.equal(m.refund, "none"); const c = end("2.3", { prompt: "card", guard: true }); assert.ok(c.masked && c.rawInLog); });
test("3.2: false failures follow 1 - (1 - f)^n", () => { assert.ok(Math.abs(end("3.2", {}).flaky - 0.2626) < 1e-3); assert.equal(end("3.2", { mock: true }).red, 0); });
test("3.3: failed requests match a sum by hand", () => {
  assert.equal(end("3.3", {}).failed, 6000); assert.equal(end("3.3", { strategy: "canary", rollback: true }).failed, 120); assert.equal(end("3.3", { strategy: "linear", rollback: true }).failed, 240); assert.equal(end("3.3", { strategy: "canary", rollback: true, detect: 7 }).failed, 1000);
});
test("4.2: two of three ignores the spike and still catches the incident", () => { assert.equal(end("4.2", {}).falseMinutes, 1); const m = end("4.2", { m: 2, n: 3 }); assert.deepEqual([m.falseMinutes, m.delay], [0, 2]); assert.equal(end("4.2", { threshold: 9 }).delay, null); });
test("4.3: concurrency is requests a second times seconds each", () => { assert.ok(Math.abs(end("4.3", {}).need - 69.1) < 0.1); assert.ok(Math.abs(end("4.3", { mem: 1769 }).need - 20) < 1e-9); assert.ok(Math.abs(end("4.3", {}).gbs - end("4.3", { mem: 1769 }).gbs) < 1e-6); });
