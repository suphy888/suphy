import { writeCatalog } from "../../lib/hanzi-data.mjs";
import { bundledCatalog, loadCatalog } from "../../lib/hanzi-store.mjs";
import { ensureSchema } from "../../lib/schema.mjs";

// Public: the published catalog as the script that defines window.HANZI_DATA.
// Pages load it with <script src="/api/hanzi-data">, so edits apply without a deployment.
export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  let revision = "bundled";
  let dataset;
  try {
    if (!env.SUPHY_DB) throw new Error("No catalog database");
    await ensureSchema(env.SUPHY_DB);
    ({ revision, dataset } = await loadCatalog(env.SUPHY_DB, env, request));
  } catch (error) {
    console.error("Catalog storage", error.name);
    try {
      dataset = await bundledCatalog(env, request);
    } catch {
      return new Response("console.error('Hanzi catalog unavailable');", {
        status: 503, headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
  }
  const etag = '"' + revision + '"';
  const headers = {
    "Content-Type": "text/javascript; charset=utf-8",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    ETag: etag
  };
  if (request.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers });
  return new Response(request.method === "HEAD" ? null : writeCatalog(dataset), { headers });
}
