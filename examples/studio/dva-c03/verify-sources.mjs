#!/usr/bin/env node
// Reads each AWS page again and looks for every quotation. Exits with an error if a page is gone or a passage changed.
//   node examples/studio/dva-c03/verify-sources.mjs
import { LABS } from "./labs.mjs";
import { SOURCES } from "./sources.mjs";

const entities = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const plain = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, e => entities[e] ?? e).replace(/[\s\u00a0]+/g, " ").replace(/’/g, "'");
const quotes = LABS.flatMap(l => l.facts.map(([, id, quote]) => ({ lab: l.id, id, quote })));
const ids = Object.keys(SOURCES), problems = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let id; (id = ids.shift());) {
    try {
      const reply = await fetch(SOURCES[id][1], { signal: AbortSignal.timeout(30000) });
      if (!reply.ok) throw Error("HTTP " + reply.status);
      const text = plain(await reply.text());
      for (const q of quotes.filter(q => q.id === id)) if (!text.includes(plain(q.quote))) problems.push(`${q.lab} ${id}: passage not found: ${q.quote}`);
    } catch (e) { problems.push(`${id}: ${e.cause?.code ?? e.message}`); }
  }
}));
console.log(problems.length ? problems.join("\n") : `${Object.keys(SOURCES).length} pages answered and all ${quotes.length} quotations were found.`);
process.exitCode = problems.length ? 1 : 0;
