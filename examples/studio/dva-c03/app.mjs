import { EXAM, DOMAINS, TASKS, SKILLS } from "./syllabus.mjs";
import { LABS, labOf, settled } from "./labs.mjs";
import { SOURCES, CHECKED } from "./sources.mjs";
import { createBoard, drawMap, MAP, SCENES } from "./scene.mjs";

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const VOICE = JSON.parse($("#voice").textContent || "{}"), CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const domainOf = id => DOMAINS.find(d => d.id === id[0]), skillsOf = id => Object.entries(SKILLS).filter(([k]) => k.startsWith(id + "."));
const link = id => `<a href="${SOURCES[id][1]}" target="_blank" rel="noopener">${esc(SOURCES[id][0])}</a>`;

// Progress stays in this browser. A private window without storage still works; it just forgets.
const KEY = "dva-c03-progress"; let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
const answers = id => saved[id]?.quiz ?? [], isDone = id => labOf(id).quiz.every((_, i) => answers(id)[i]), doneSet = () => new Set(LABS.filter(l => isDone(l.id)).map(l => l.id));

const state = { lab: null, step: 0, p: {}, t: 0, hold: 0, from: 0, to: 1, playing: false, own: false, muted: Boolean(saved.quiet), theme: saved.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"), hot: null };
const board = createBoard($("#canvas"), state.theme), audio = new Audio(); let timer = 0, rendered = "";

function setTheme(t) { state.theme = t; document.documentElement.dataset.theme = t; board.setTheme(t); $("#theme").textContent = t === "dark" ? "Light" : "Dark"; }
function setMuted(m) { state.muted = m; audio.muted = m; $("#mute").textContent = m ? "Turn sound on" : "Mute"; paintPlay(); }

function stop() { state.playing = false; clearTimeout(timer); audio.pause(); audio.onended = null; paintPlay(); }
function paintPlay() { $("#play").textContent = state.playing ? "Pause" : state.muted ? "Play without sound" : "Play with sound"; }
/** One object URL per clip: Safari is unreliable with audio in data URLs. */
const clipUrls = new Map();
function clipUrl(say, clip) {
  if (!clipUrls.has(say)) clipUrls.set(say, URL.createObjectURL(new Blob([Uint8Array.from(atob(clip.audio), c => c.charCodeAt(0))], { type: clip.type })));
  return clipUrls.get(say);
}
/** Say the current step. It moves on by itself only while the whole lesson is playing. */
function speak() {
  clearTimeout(timer); audio.pause(); audio.onended = null; $("#silent").hidden = true;
  const say = state.lab.steps[state.step].say, clip = VOICE[say], next = () => { timer = setTimeout(() => { if (!state.playing) return; if (state.step < state.lab.steps.length - 1) { goStep(state.step + 1); speak(); } else stop(); }, 900); };
  if (clip) { audio.src = clipUrl(say, clip); audio.muted = state.muted; audio.onended = next; audio.play().catch(e => { if (e.name === "AbortError") return; $("#silent").hidden = false; timer = setTimeout(next, clip.duration * 1000); }); }
  else timer = setTimeout(next, say.split(" ").length * 380);
}
function play() { if (state.playing) return stop(); if (state.own || state.step === state.lab.steps.length - 1) goStep(state.own ? state.step : 0); state.playing = true; paintPlay(); speak(); }

/** The reader chose a step: show it and say it. */
function visit(i) { goStep(Math.max(0, Math.min(state.lab.steps.length - 1, i))); speak(); }

function goStep(i) {
  const lab = state.lab, step = lab.steps[i]; state.step = i; state.own = false;
  state.p = { ...lab.defaults, ...step.set }; state.from = step.from ?? 0; state.to = step.to ?? lab.loop; state.t = CALM ? state.to : state.from; state.hold = 0;
  $("#say").textContent = step.say; $("#count").textContent = `Step ${i + 1} of ${lab.steps.length}`;
  document.querySelectorAll("#dots button").forEach((b, k) => b.setAttribute("aria-current", k === i ? "step" : "false"));
  document.querySelectorAll("#code li").forEach((li, k) => li.classList.toggle("hot", k + 1 >= step.hl[0] && k + 1 <= step.hl[1]));
  $("#mine").hidden = true; paintControls(); paintChallenge();
  history.replaceState(null, "", `#${lab.id}/${i + 1}`);
}
/** The reader moved a control: stop talking and run their version from the start. */
function change(id, value) {
  stop(); state.p[id] = value; state.own = true; state.from = 0; state.to = state.lab.loop; state.t = CALM ? state.to : 0; state.hold = 0;
  $("#mine").hidden = false; paintControls(); paintChallenge();
}

function buildControls() {
  $("#controls").innerHTML = state.lab.controls.map(c => c.kind === "range" ? `<label class="range"><span>${esc(c.label)}<output data-out="${c.id}"></output></span><input type="range" data-id="${c.id}" min="${c.min}" max="${c.max}" step="${c.step}"></label>`
    : c.kind === "toggle" ? `<label class="toggle"><input type="checkbox" role="switch" data-id="${c.id}"><span>${esc(c.label)}</span></label>`
    : `<fieldset class="choice"><legend>${esc(c.label)}</legend>${c.options.map(([v, l]) => `<label><input type="radio" name="${c.id}" data-id="${c.id}" value="${v}"><span>${esc(l)}</span></label>`).join("")}</fieldset>`).join("");
  $("#controls").querySelectorAll("input").forEach(el => el.addEventListener("input", () => change(el.dataset.id, el.type === "range" ? Number(el.value) : el.type === "checkbox" ? el.checked : el.value)));
}
function paintControls() {
  for (const c of state.lab.controls) document.querySelectorAll(`#controls [data-id="${c.id}"]`).forEach(el => {
    if (el.type === "range") { el.value = state.p[c.id]; $(`[data-out="${c.id}"]`).textContent = Number(state.p[c.id]).toLocaleString("en-US") + c.unit; el.style.setProperty("--fill", 100 * (state.p[c.id] - c.min) / (c.max - c.min) + "%"); }
    else if (el.type === "checkbox") el.checked = state.p[c.id]; else el.checked = el.value === state.p[c.id];
  });
}
function paintChallenge() {
  const { lab, p } = state, won = state.own && lab.challenge.check(p, settled(lab, p));
  if (won && !saved[lab.id]?.won) { saved[lab.id] = { ...saved[lab.id], won: true }; save(); }
  $("#challenge").classList.toggle("won", won); $("#challenge p").textContent = won ? lab.challenge.done : lab.challenge.prompt; $("#challenge h3").textContent = won ? "Solved" : "Your turn";
}

function buildLab(id) {
  const lab = labOf(id), d = domainOf(id); state.lab = lab; document.body.dataset.accent = d.accent; document.title = `${lab.title} · ${EXAM.code}`;
  $("#where").textContent = `Domain ${d.id}: ${d.name} (${d.weight}%) · Task ${id}`; $("#title").textContent = lab.title; $("#problem").textContent = lab.problem;
  $("#dots").innerHTML = lab.steps.map((_, i) => `<button type="button" aria-label="Step ${i + 1}"></button>`).join(""); $("#dots").querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => visit(i)));
  $("#idea").textContent = lab.idea; $("#assume").textContent = lab.assume; $("#file").textContent = lab.code.name;
  $("#code").innerHTML = lab.code.text.split("\n").map(l => `<li><code>${/^\s*(\/\/|#|--)/.test(l) ? `<i>${esc(l)}</i>` : esc(l).replace(/(\s(?:\/\/|#) .*)$/, "<i>$1</i>") || " "}</code></li>`).join("");
  $("#traps").innerHTML = lab.traps.map(t => `<li>${esc(t)}</li>`).join("");
  $("#facts").innerHTML = lab.facts.map(([claim, src, quote]) => `<li><b>${esc(claim)}</b><q>${esc(quote)}</q>${link(src)}</li>`).join("");
  $("#skills").innerHTML = skillsOf(id).map(([k, [name, note, src]]) => `<li><span>${k}</span><div><b>${esc(name)}</b><p>${esc(note)}</p>${link(src)}</div></li>`).join(""); $("#task").textContent = `Task ${id}: ${TASKS[id]}`;
  buildControls(); buildQuiz(); goStep(0);
  const at = LABS.indexOf(lab), after = LABS[at + 1]; $("#next").textContent = after ? `Next: ${after.title}` : "Back to the map"; $("#next").onclick = () => { location.hash = after ? after.id : "map"; };
}
function buildQuiz() {
  const { id, quiz } = state.lab;
  $("#quiz").innerHTML = quiz.map((q, i) => `<fieldset data-q="${i}"><legend>${esc(q.q)}</legend>${q.a.map(([a], k) => `<button type="button" data-k="${k}">${esc(a)}</button>`).join("")}<p role="status"></p></fieldset>`).join("");
  $("#quiz").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    const box = b.closest("fieldset"), i = Number(box.dataset.q), [, right, why] = quiz[i].a[b.dataset.k];
    box.querySelectorAll("button").forEach(x => x.classList.remove("right", "wrong")); b.classList.add(right ? "right" : "wrong"); box.querySelector("p").textContent = (right ? "Right. " : "Not this one. ") + why;
    if (right) { const list = [...answers(id)]; list[i] = true; saved[id] = { ...saved[id], quiz: list }; save(); paintRail(); }
  }));
}

function paintRail() {
  const done = doneSet(), now = state.lab?.id;
  $("#rail").innerHTML = `<a href="#map" ${now ? "" : 'aria-current="page"'} title="The map">Map</a>` + DOMAINS.map(d => `<div data-accent="${d.accent}">${LABS.filter(l => l.id[0] === d.id).map(l => `<a href="#${l.id}" ${now === l.id ? 'aria-current="page"' : ""} class="${done.has(l.id) ? "done" : ""}" title="${esc(l.title)}">${l.id}</a>`).join("")}</div>`).join("");
  $("#progress").textContent = `${done.size} of ${LABS.length} tasks done`;
}
function buildMap() {
  state.lab = null; document.title = `${EXAM.code} in twelve working models`; delete document.body.dataset.accent;
  const done = doneSet();
  $("#domains").innerHTML = DOMAINS.map(d => `<section data-accent="${d.accent}" style="--w:${d.weight}"><header><h3>${esc(d.name)}</h3><b>${d.weight}%</b></header><ul>${LABS.filter(l => l.id[0] === d.id).map(l => `<li><a href="#${l.id}" data-map="${l.id}"><span>${done.has(l.id) ? "✓" : l.id}</span><div><b>${esc(l.title)}</b><small>${esc(TASKS[l.id])} · ${skillsOf(l.id).length} skills</small></div></a></li>`).join("")}</ul></section>`).join("");
  document.querySelectorAll("[data-map]").forEach(a => { for (const e of ["mouseenter", "focus"]) a.addEventListener(e, () => { state.hot = a.dataset.map; }); for (const e of ["mouseleave", "blur"]) a.addEventListener(e, () => { state.hot = null; }); });
  $("#hits").innerHTML = MAP.nodes.map(([id, x, y, w, h]) => `<a href="#${id}" tabindex="-1" aria-hidden="true" data-hit="${id}" title="${esc(labOf(id).title)}"></a>`).join("");
  document.querySelectorAll("[data-hit]").forEach(a => { a.addEventListener("mouseenter", () => { state.hot = a.dataset.hit; }); a.addEventListener("mouseleave", () => { state.hot = null; }); });
}
function placeHits() { const svg = board.stage.svg, world = svg.querySelector(".ec-world"), m = world.getCTM(), box = svg.getBoundingClientRect(); if (!m || !box.width) return; for (const [id, x, y, w, h] of MAP.nodes) { const a = $(`[data-hit="${id}"]`); if (a) a.style.cssText = `left:${m.a * x + m.e}px;top:${m.d * (y - 12) + m.f}px;width:${m.a * (w + 20)}px;height:${m.d * (h + 12)}px`; } }

function route() {
  stop(); const [, id, step] = /^#([\d.]+)(?:\/(\d))?$/.exec(location.hash) ?? [], lab = id && labOf(id);
  $("#home").hidden = Boolean(lab); $("#lab").hidden = !lab; document.body.classList.toggle("home", !lab);
  (lab ? $("#stage-lab") : $("#stage-home")).append($("#stage")); $("#hits").hidden = Boolean(lab);
  if (lab) { buildLab(id); if (step > 1 && step <= lab.steps.length) goStep(step - 1); } else buildMap();
  paintRail(); scrollTo(0, 0); board.stage.resize();
}

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state.lab) {
    if (!CALM) { if (state.t < state.to) state.t = Math.min(state.to, state.t + dt); else if ((state.hold += dt) > 2.4) { state.t = state.from; state.hold = 0; } }
    const m = state.lab.model(state.p, state.t); board.frame(b => SCENES[state.lab.id](b, m, state.p), dt);
    const html = state.lab.read(m, state.p).map(([k, v, tone]) => `<div><dt>${esc(k)}</dt><dd data-accent="${tone}">${esc(v)}</dd></div>`).join(""); if (html !== rendered) $("#read").innerHTML = rendered = html;
  } else { board.frame(b => drawMap(b, doneSet(), state.hot), dt); placeHits(); }
  requestAnimationFrame(tick);
}

$("#play").onclick = play; $("#back").onclick = () => visit(state.step - 1); $("#fwd").onclick = () => visit(state.step + 1);
$("#mine").onclick = () => goStep(state.step);
$("#theme").onclick = () => { setTheme(state.theme === "dark" ? "light" : "dark"); saved.theme = state.theme; save(); }; $("#mute").onclick = () => { setMuted(!state.muted); saved.quiet = state.muted; save(); };
$("#copy").onclick = async () => { try { await navigator.clipboard.writeText(state.lab.code.text); $("#copy").textContent = "Copied"; } catch { $("#copy").textContent = "Select and copy"; } setTimeout(() => { $("#copy").textContent = "Copy"; }, 1500); };
addEventListener("keydown", e => { if (!state.lab || e.target.closest("input,button,a,textarea") || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "ArrowRight") $("#fwd").click(); else if (e.key === "ArrowLeft") $("#back").click(); else if (e.key === " ") { e.preventDefault(); play(); } });
addEventListener("hashchange", route); addEventListener("resize", () => board.stage.resize());
$("#start").onclick = () => { location.hash = (LABS.find(l => !isDone(l.id)) ?? LABS[0]).id; }; $("#checked").textContent = CHECKED;
$("#facts-exam").innerHTML = [["Scored questions", EXAM.scored], ["Unscored, not marked as such", EXAM.unscored], ["Score to pass", `${EXAM.pass} of 1,000`], ["Skills listed", Object.keys(SKILLS).length]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(""); $("#guide").href = SOURCES.guide[1];
setTheme(state.theme); setMuted(state.muted); route(); requestAnimationFrame(tick);
globalThis.__course = { state, labs: LABS, settled, goStep, change, seek: t => { state.t = t; state.hold = -1e9; state.to = Math.min(state.to, t); } };
