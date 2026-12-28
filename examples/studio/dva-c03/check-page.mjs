#!/usr/bin/env node
// Opens the built course in Chrome and walks every step: errors, labels that spill or collide, and the controls a learner uses.
//   node examples/studio/dva-c03/check-page.mjs [page.html | https://...]
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { LABS } from "./labs.mjs";

const { chromium } = createRequire(import.meta.url)("playwright"), target = process.argv[2] ?? "dist/dva-c03.html", url = /^https?:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const problems = [], browser = await chromium.launch(), views = [[1440, 900], [1280, 720], [390, 844]];

/** Runs in the page. Compares what is drawn, not what the code meant to draw. */
const measure = () => {
  const out = [], box = e => e.getBoundingClientRect(), stage = box(document.querySelector("#stage"));
  for (const g of document.querySelectorAll(".ec-stage-node")) { if (g.style.display === "none") continue; const r = box(g.querySelector("rect")); for (const t of g.querySelectorAll("text")) if (t.textContent && box(t).width > r.width - 4) out.push("spills: " + t.textContent); }
  const texts = [...document.querySelectorAll(".ec-world > g:last-child > text, .ec-stage-node text")].filter(t => t.textContent.trim() && box(t).width > 0).map(t => [t.textContent, box(t)]);
  texts.forEach(([a, p], i) => { if (p.left < stage.left - 1 || p.right > stage.right + 1 || p.bottom > stage.bottom + 1 || p.top < stage.top - 1) out.push("cut off: " + a); for (const [b, q] of texts.slice(i + 1)) if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4) out.push(`collide: ${a} | ${b}`); });
  if (texts.length < 5) out.push("almost nothing to measure");
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push("page scrolls sideways");
  return out;
};

async function walk(lab, [width, height]) {
  const page = await browser.newPage({ viewport: { width, height } }), at = `${lab.id} ${width}`; page.on("pageerror", e => problems.push(`${at}: ${e.message}`));
  await page.goto(`${url}#${lab.id}`); await page.waitForTimeout(300);
  for (let i = 0; i < lab.steps.length; i++) {
    await page.evaluate(i => __course.goStep(i), i);
    for (const t of [lab.steps[i].from ?? 0, lab.steps[i].to ?? lab.loop]) { await page.evaluate(t => { __course.state.to = 99; __course.state.t = t; __course.seek(t); }, t); await page.waitForTimeout(450); for (const p of await page.evaluate(measure)) problems.push(`${at} step ${i + 1} t=${t}: ${p}`); }
  }
  await page.close();
}
const queue = LABS.flatMap(l => views.map(v => [l, v])); await Promise.all([1, 2, 3, 4].map(async () => { for (let job; (job = queue.shift());) await walk(...job); }));

// One learner's visit, by hand: start, play, change a control, solve the challenge, answer, come back later.
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), expect = (ok, what) => { if (!ok) problems.push("visit: " + what); };
page.on("pageerror", e => problems.push("visit: " + e.message)); page.on("console", m => m.type() === "error" && problems.push("visit console: " + m.text()));
await page.goto(url); await page.click("#start"); await page.waitForFunction(() => location.hash.startsWith("#1.1"));
await page.click("#play"); await page.waitForFunction(() => __course.state.step === 1, null, { timeout: 30000 }).catch(() => expect(false, "Play did not reach the second step")); await page.click("#play");
await page.locator('[data-id="queue"]').check(); for (const [id, v] of [["rate", 80], ["workers", 40]]) await page.locator(`[data-id="${id}"]`).fill(String(v));
expect(await page.locator("#challenge").evaluate(e => e.classList.contains("won")), "challenge not solved by a correct answer"); expect(await page.locator("#mine").isVisible(), "no way back to the step");
const quiz = LABS[0].quiz; await page.locator('[data-q="0"] [data-k]').nth(quiz[0].a.findIndex(a => !a[1])).click(); expect(/Not this one/.test(await page.locator('[data-q="0"] p').textContent()), "wrong answer not explained");
for (const [i, q] of quiz.entries()) await page.locator(`[data-q="${i}"] [data-k]`).nth(q.a.findIndex(a => a[1])).click();
expect((await page.textContent("#progress")).startsWith("1 of"), "progress not counted"); await page.reload(); expect((await page.textContent("#progress")).startsWith("1 of"), "progress lost on reload");
// Voice and subtitles: every Listen button starts its section, the subtitle shows its words, and both switches work and are remembered.
for (const at of ["#1.1", "#map"]) {
  await page.goto(url + at); await page.waitForTimeout(200);
  for (const key of await page.locator("[data-read]:visible").evaluateAll(b => b.map(e => e.dataset.read))) {
    await page.click(`[data-read="${key}"]`); await page.waitForTimeout(120);
    const now = await page.evaluate(() => ({ key: __course.voice.job?.key, subtitle: document.querySelector("#subtitle").textContent, marked: document.querySelectorAll(".speaking").length }));
    expect(now.key === key && now.subtitle && now.marked, `Listen did not read ${at} ${key}: ${JSON.stringify(now)}`);
    await page.click("#hush"); expect(await page.locator("#bar").isHidden(), "Stop left the subtitles open");
  }
}
await page.goto(`${url}#1.1`); await page.click("#settings"); await page.locator("#set-subtitles").uncheck(); expect(await page.locator("#say").isHidden(), "subtitles off still shows the words");
await page.click('[data-read="traps"]'); await page.waitForTimeout(150); expect(await page.locator("#bar").isVisible() && await page.locator("#subtitle").isHidden(), "subtitles off still shows them in a section");
await page.reload(); await page.click("#settings"); expect(!(await page.locator("#set-subtitles").isChecked()), "subtitles setting forgotten"); await page.locator("#set-voice").uncheck();
expect(await page.locator('[data-read="traps"]').isHidden(), "Listen offered with voice and subtitles off"); expect(await page.locator("#say").isVisible(), "nothing explains the step with both off");
await page.locator("#set-subtitles").check(); await page.locator("#set-voice").check(); await page.click("#settings");
await page.click("#next"); await page.waitForFunction(() => location.hash.startsWith("#1.2")).catch(() => expect(false, "Next did not open 1.2"));
await page.click('#rail a[href="#map"]'); await page.waitForTimeout(1500); await page.mouse.move(0, 0); for (const p of await page.evaluate(measure)) problems.push("map: " + p); await page.click('[data-hit="3.3"]'); await page.waitForTimeout(200); expect(await page.evaluate(() => location.hash.startsWith("#3.3")), "map stop did not open its lab");
await browser.close(); console.log(problems.length ? [...new Set(problems)].join("\n") : `${LABS.length} labs, ${LABS.reduce((n, l) => n + l.steps.length, 0)} steps, ${views.length} window sizes: no problems.`); process.exitCode = problems.length ? 1 : 0;
