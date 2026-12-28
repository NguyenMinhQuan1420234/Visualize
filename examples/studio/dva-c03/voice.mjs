// Speaks a list of lines and says which phrase is being spoken, so subtitles follow the recording.
// Turning the voice off only mutes it: the timing, and so the subtitles, stay the same.

/** Short pieces a reader can take in at a glance: sentences first, then the comma nearest the middle of a long one. */
export function phrases(text) {
  const cut = s => {
    if (s.length <= 92) return [s];
    const at = [...s.matchAll(/[,:;] /g)].map(m => m.index + 1).filter(i => i > 24 && s.length - i > 24).sort((a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2))[0];
    return at ? [...cut(s.slice(0, at)), ...cut(s.slice(at + 1))] : [s];
  };
  return text.split(/(?<=[.?!])\s+(?=["“'A-Z0-9])/).flatMap(cut);
}
/** Which phrase is being spoken after this share of the recording. Digits and capitals take longer to say than to read. */
export function phraseAt(parts, share) {
  const cost = parts.map(p => p.length + 6 + 2 * (p.match(/[0-9A-Z%]/g)?.length ?? 0)), total = cost.reduce((a, b) => a + b, 0); let sum = 0;
  for (const [i, c] of cost.entries()) if ((sum += c / total) > share) return i;
  return parts.length - 1;
}

const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const TROUBLE = { load: "The recording did not load, so this part has no voice. Check your connection and try again.", NotAllowedError: "Your browser blocked the voice. Allow sound for this site, then press Play or Listen again.", other: "This browser could not play the recording, so this part has no voice." };

/** `data` holds the recordings ({ clips }) or the version of each file to load ({ files }). */
export function createVoice(data, { onLine, onPhrase, onChange }) {
  const audio = new Audio(), urls = new Map(), have = data.clips ?? {}, coming = new Map();
  let job = null, i = 0, turn = 0, timer = 0, silent = null, parts = [], shown = -1, between = false, paused = false, muted = false, trouble = "";
  globalThis.__voice = (id, clips) => { have[id] = clips; };

  function load(id) {
    if (have[id]) return Promise.resolve(have[id]);
    if (!coming.has(id)) coming.set(id, new Promise(done => {
      const tag = document.createElement("script"); tag.src = `voice/${id}.js?v=${data.files?.[id]}`;
      tag.onload = () => done(have[id]); tag.onerror = () => { coming.delete(id); tag.remove(); done(null); }; document.head.append(tag);
    }));
    return coming.get(id);
  }
  function url(clip, text) {
    // Safari is unreliable with audio in data URLs, so each clip gets an object URL.
    if (!urls.has(text)) urls.set(text, URL.createObjectURL(new Blob([Uint8Array.from(atob(clip.audio), c => c.charCodeAt(0))], { type: clip.type })));
    return urls.get(text);
  }
  function hush() { turn++; clearTimeout(timer); audio.onended = null; audio.pause(); silent = null; }
  function warn(kind) { const now = kind ? TROUBLE[kind] ?? TROUBLE.other : ""; if (now !== trouble) { trouble = now; onChange(); } }
  /** No sound to follow: keep the same pace with a clock. */
  function pretend(duration, from = 0) { silent = { duration, from, since: performance.now() }; timer = setTimeout(next, (duration - from) * 1000); }
  function next() {
    between = true; silent = null; audio.onended = null;
    timer = setTimeout(() => { between = false; if (i < job.lines.length - 1) { i++; line(); } else { const { onDone } = job; job = null; onChange(); onDone?.(); } }, job.gap ?? 500);
  }
  function line() {
    hush(); const mine = turn, { text } = job.lines[i]; parts = phrases(text); shown = -1; between = false; onLine(job, i, parts);
    const start = clips => {
      if (mine !== turn) return;
      const clip = clips?.[text], duration = clip?.duration ?? 0.6 + text.split(" ").length * 0.38;
      if (!clip) { warn(clips ? "" : "load"); if (!paused) pretend(duration); else silent = { duration, from: 0, since: 0 }; return; }
      audio.src = url(clip, text); audio.muted = muted; audio.onended = next; if (paused) return;
      audio.play().then(() => warn(""), e => { if (e.name === "AbortError" || mine !== turn) return; warn(e.name); audio.onended = null; pretend(duration); });
    };
    if (have[job.id]) return start(have[job.id]);
    // The recording is still on its way. Playing silence during the click keeps permission to play it a moment later.
    audio.src = SILENCE; audio.play().catch(() => {}); load(job.id).then(start);
  }
  return {
    load,
    get job() { return job; }, get paused() { return paused; }, get trouble() { return trouble; }, get index() { return i; }, get text() { return job ? parts[Math.max(0, shown)] : ""; },
    /** A job is { id, key, title, lines, gap, onDone }: `id` names the recording file. */
    say(next) { hush(); job = next; i = 0; paused = false; trouble = ""; onChange(); line(); },
    stop() { if (!job && !trouble) return; hush(); job = null; paused = false; trouble = ""; onChange(); },
    pause() { if (!job || paused) return; paused = true; clearTimeout(timer); audio.pause(); if (silent) silent.from += (performance.now() - silent.since) / 1000; onChange(); },
    resume() {
      if (!job || !paused) return; paused = false; onChange();
      if (between) next(); else if (silent) pretend(silent.duration, silent.from); else if (audio.onended) audio.play().catch(e => { if (e.name !== "AbortError") line(); });
    },
    mute(m) { muted = m; audio.muted = m; },
    /** Called every frame. The recordings have 0.08 s of silence before the words and 0.22 s after. */
    tick() {
      if (!job || paused || between) return;
      const share = silent ? (silent.from + (performance.now() - silent.since) / 1000) / silent.duration : audio.onended && audio.duration ? (audio.currentTime - 0.08) / (audio.duration - 0.3) : 0;
      const now = phraseAt(parts, Math.max(0, share)); if (now !== shown) onPhrase(shown = now, job);
    },
  };
}
