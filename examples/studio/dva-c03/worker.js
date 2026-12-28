// Serves site/ on Cloudflare Pages. __SHA__ is replaced with the commit to publish.
// The first visit to a file copies it from GitHub into KV; later visits read KV.
const SHA = "__SHA__", SOURCE = `https://raw.githubusercontent.com/NguyenMinhQuan1420234/Visualize/${SHA}/examples/studio/dva-c03/site`;
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), path = url.pathname === "/" ? "/index.html" : url.pathname, script = /^\/voice\/(home|\d\.\d)\.js$/.test(path);
    if (path !== "/index.html" && !script) return new Response("Not found", { status: 404 });
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
    // The page asks for each recording by its hash, so a recording can be kept for good.
    const headers = { "content-type": script ? "text/javascript; charset=utf-8" : "text/html; charset=utf-8", "cache-control": script && url.search ? "public, max-age=31536000, immutable" : "public, max-age=300", etag: `"${SHA}"`, "x-content-type-options": "nosniff" };
    if (request.headers.get("if-none-match")?.includes(SHA)) return new Response(null, { status: 304, headers });
    let body = await env.PAGE.get(SHA + path, "stream");
    if (!body) {
      const source = await fetch(SOURCE + path);
      if (!source.ok) return new Response("This file could not be loaded. Try again soon.", { status: 502 });
      body = await source.arrayBuffer(); ctx.waitUntil(env.PAGE.put(SHA + path, body));
    }
    return new Response(request.method === "HEAD" ? null : body, { headers });
  },
};
