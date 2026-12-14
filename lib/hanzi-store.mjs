import { DATA_PATH, readCatalog, validateCatalog } from "./hanzi-data.mjs";
import { RevisionConflict } from "./maintenance-api.mjs";

// D1 stores a value of at most 2 MB; keep a margin for the history copy.
export const CATALOG_SIZE_LIMIT = 1_000_000;
const HISTORY_KEPT = 200;

export class CatalogSizeError extends Error {}

const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

// A revision is the SHA-1 of the stored JSON, so identical content has the same revision.
async function revisionOf(data) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(data))));
}

// The bundled assets/hanzi-data.js only seeds an empty database and serves as the offline fallback.
export async function bundledCatalog(env, request) {
  if (!env.ASSETS) throw new Error("Static assets are unavailable");
  const response = await env.ASSETS.fetch(new URL("/" + DATA_PATH, request.url));
  if (!response.ok) throw new Error("Bundled catalog is unavailable");
  return readCatalog(await response.text());
}

export async function loadCatalog(db, env, request) {
  let row = await db.prepare("SELECT revision,data FROM hanzi_catalog WHERE id=1").first();
  if (!row) {
    const data = JSON.stringify(await bundledCatalog(env, request));
    await db.prepare("INSERT OR IGNORE INTO hanzi_catalog(id,revision,data,actor) VALUES (1,?,?,'seed')")
      .bind(await revisionOf(data), data).run();
    row = await db.prepare("SELECT revision,data FROM hanzi_catalog WHERE id=1").first();
  }
  return { revision: row.revision, dataset: validateCatalog(JSON.parse(row.data)) };
}

// Replaces the catalog only if it is still at `revision`, keeping the replaced version in history.
export async function saveCatalog(db, revision, dataset, actor) {
  const data = JSON.stringify(dataset);
  if (new TextEncoder().encode(data).byteLength > CATALOG_SIZE_LIMIT) throw new CatalogSizeError();
  const next = await revisionOf(data);
  const [, updated] = await db.batch([
    db.prepare(`INSERT INTO hanzi_catalog_history(revision,data,actor)
      SELECT revision,data,actor FROM hanzi_catalog WHERE id=1 AND revision=?`).bind(revision),
    db.prepare(`UPDATE hanzi_catalog SET revision=?,data=?,actor=?,updated=unixepoch()
      WHERE id=1 AND revision=? RETURNING revision`).bind(next, data, actor, revision),
    db.prepare(`DELETE FROM hanzi_catalog_history
      WHERE id <= (SELECT MAX(id) FROM hanzi_catalog_history) - ?`).bind(HISTORY_KEPT)
  ]);
  if (!updated.results.length) throw new RevisionConflict();
  return next;
}
