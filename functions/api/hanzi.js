import { applyOperations, CatalogError } from "../../lib/hanzi-data.mjs";
import { CatalogSizeError, loadCatalog, saveCatalog } from "../../lib/hanzi-store.mjs";
import { failure, isRevision, json, readJsonBody, RevisionConflict } from "../../lib/maintenance-api.mjs";
import { actorOf, authorize } from "../../lib/principal.mjs";
import { ADMIN } from "../../lib/sessions.mjs";
import { ensureSchema } from "../../lib/schema.mjs";

const BODY_LIMIT = 32_768;

export async function onRequest({ request, env }) {
  if (!["GET", "PATCH"].includes(request.method)) return failure(405, "method_not_allowed", "Use GET or PATCH.", {}, { Allow: "GET, PATCH" });
  const { principal, response } = await authorize(request, env);
  if (response) return response;
  if (!principal) return failure(401, "unauthorized", "A valid bearer token is required.", {}, { "WWW-Authenticate": "Bearer" });
  if (!principal.permissions.includes(ADMIN)) return failure(403, "admin_required", "The global administration permission is required.");
  const db = env.SUPHY_DB;
  if (!db) return failure(503, "not_configured", "The catalog database is not configured.");

  let batch;
  if (request.method === "PATCH") {
    if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return failure(415, "unsupported_media_type", "Send application/json.");
    }
    batch = await readJsonBody(request, BODY_LIMIT);
    if (!isRevision(batch?.revision) || !Array.isArray(batch?.operations)
        || !batch.operations.length || batch.operations.length > 50) {
      return failure(400, "invalid_request", "Send a revision and 1–50 operations in a JSON body of at most 32 KB.");
    }
  }

  try {
    await ensureSchema(db);
    const { revision, dataset } = await loadCatalog(db, env, request);
    if (request.method === "GET") {
      return json({ revision, dataset });
    }
    if (batch.revision !== revision) {
      return failure(409, "revision_conflict", "Read the latest revision before submitting again.", { revision });
    }

    const updated = applyOperations(dataset, batch.operations);
    if (JSON.stringify(updated) === JSON.stringify(dataset)) return json({ revision, committed: false });

    const next = await saveCatalog(db, revision, updated, actorOf(principal));
    // Return the stored records of the characters this batch touched, null if removed.
    const records = new Map(updated.entries);
    const characters = Object.fromEntries(batch.operations.map(({ character }) => [character, records.get(character) ?? null]));
    return json({ revision: next, committed: true, characters });
  } catch (error) {
    if (error instanceof CatalogError) {
      return failure(422, "invalid_operation", error.message, { operationIndex: error.operationIndex });
    }
    if (error instanceof CatalogSizeError) {
      return failure(422, "catalog_size_limit", "The updated catalog exceeds the 1 MB storage limit.");
    }
    if (error instanceof RevisionConflict) {
      return failure(409, "revision_conflict", "The catalog changed during this update. Read the latest revision first.");
    }
    console.error("Catalog storage", error.name);
    return failure(503, "catalog_unavailable", "The catalog database is unavailable. Read the latest revision before retrying.");
  }
}
