import { LEGACY_MEDIA_BASE, MEDIA_KEY_PATTERN } from "../../lib/media.mjs";

// Same-origin media from the R2 bucket, with range requests for audio and edge caching.
export async function onRequest({ request, env, params }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const key = [].concat(params.path || []).join("/");
  if (!MEDIA_KEY_PATTERN.test(key)) return new Response("Not found", { status: 404 });

  if (!env.SUPHY_MEDIA) {
    return Response.redirect((env.SUPHY_MEDIA_BASE || LEGACY_MEDIA_BASE) + key, 302);
  }

  const ranged = request.headers.has("Range");
  const cache = typeof caches === "undefined" ? null : caches.default;
  if (cache && !ranged && request.method === "GET") {
    const hit = await cache.match(request);
    if (hit) return hit;
  }

  const object = await env.SUPHY_MEDIA.get(key, { range: request.headers, onlyIf: request.headers });
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("ETag", object.httpEtag);
  headers.set("Accept-Ranges", "bytes");
  headers.set("X-Content-Type-Options", "nosniff");
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", "public, max-age=86400");

  // A conditional request that matched returns metadata without a body.
  if (!("body" in object)) return new Response(null, { status: 304, headers });
  if (ranged && object.range) {
    let { offset, length, suffix } = object.range;
    if (suffix !== undefined) {
      offset = Math.max(0, object.size - suffix);
      length = object.size - offset;
    }
    offset ??= 0;
    length ??= object.size - offset;
    headers.set("Content-Range", `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set("Content-Length", String(length));
    return new Response(request.method === "HEAD" ? null : object.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(object.size));
  const response = new Response(request.method === "HEAD" ? null : object.body, { headers });
  if (cache && request.method === "GET") {
    const copy = response.clone();
    await cache.put(request, copy).catch(() => {});
  }
  return response;
}
