import { applyOperations, CatalogError } from "../../lib/hanzi-data.mjs";
import { CatalogSizeError, loadCatalog, saveCatalog } from "../../lib/hanzi-store.mjs";
import {
  actorOf, authorizeMaintenance, failure, isRevision, json, readJsonBody, RevisionConflict
} from "../../lib/maintenance-api.mjs";
import { ensureSchema } from "../../lib/schema.mjs";

const BODY_LIMIT = 32_768;

class OperationForbidden extends Error {
  constructor(index) {
    super("The token does not have the required write permissions for this operation.");
    this.operationIndex = index;
  }
}

export async function onRequest({ request, env }) {
  const { principal, response } = await authorizeMaintenance(request, env, ["GET", "PATCH"]);
  if (response) return response;
  const { library, tree } = principal.permissions;
  if (request.method === "PATCH" && library !== "write" && tree !== "write") {
    return failure(403, "insufficient_permissions", "The token has no write permissions for this resource.");
  }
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
      const visible = { schemaVersion: dataset.schemaVersion };
      if (library !== "none") Object.assign(visible, { entries: dataset.entries, groups: dataset.groups });
      if (tree !== "none") visible.tree = dataset.tree;
      return json({ revision, dataset: visible });
    }
    if (batch.revision !== revision) {
      return failure(409, "revision_conflict", "Read the latest revision before submitting again.", { revision });
    }

    const updated = applyOperations(dataset, batch.operations, ({ type }, { index, inTree }) => {
      const needsLibrary = type === "character.upsert" || type === "character.remove";
      const needsTree = type === "tree.setParent" || type === "tree.removeNode" || (type === "character.remove" && inTree);
      if ((needsLibrary && library !== "write") || (needsTree && tree !== "write")) {
        throw new OperationForbidden(index);
      }
    });
    if (JSON.stringify(updated) === JSON.stringify(dataset)) return json({ revision, committed: false });

    const next = await saveCatalog(db, revision, updated, actorOf(principal));
    // Return the stored records of the characters this batch touched, null if removed.
    const records = new Map(updated.entries);
    const characters = Object.fromEntries(batch.operations.map(({ character }) => [character, records.get(character) ?? null]));
    return json({ revision: next, committed: true, characters });
  } catch (error) {
    if (error instanceof OperationForbidden) {
      return failure(403, "insufficient_permissions", error.message, { operationIndex: error.operationIndex });
    }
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
