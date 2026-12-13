import { applyOperations, CatalogError, DATA_PATH, readCatalog, writeCatalog } from "../../lib/hanzi-data.mjs";
import {
  authorizeMaintenance, failure, isRevision, json, readJsonBody, REPOSITORY_FILE_LIMIT, repositoryFile, RevisionConflict
} from "../../lib/maintenance-api.mjs";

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
  if (!env.SUPHY_GITHUB_TOKEN) {
    return failure(503, "not_configured", "GitHub storage for the Suphy maintenance API is not configured.");
  }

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
    const file = repositoryFile(env, DATA_PATH);
    const { revision, source } = await file.read();
    const dataset = readCatalog(source);
    if (request.method === "GET") {
      const visible = { schemaVersion: dataset.schemaVersion };
      if (library !== "none") Object.assign(visible, { entries: dataset.entries, groups: dataset.groups });
      if (tree !== "none") visible.tree = dataset.tree;
      return json({ revision, dataset: visible });
    }
    if (batch.revision !== revision) {
      return failure(409, "revision_conflict", "Read the latest revision before submitting again.", { revision });
    }

    const updated = writeCatalog(applyOperations(dataset, batch.operations, ({ type }, { index, inTree }) => {
      const needsLibrary = type === "character.upsert" || type === "character.remove";
      const needsTree = type === "tree.setParent" || type === "tree.removeNode" || (type === "character.remove" && inTree);
      if ((needsLibrary && library !== "write") || (needsTree && tree !== "write")) {
        throw new OperationForbidden(index);
      }
    }));
    if (updated === writeCatalog(dataset)) return json({ revision, committed: false });
    if (new TextEncoder().encode(updated).byteLength > REPOSITORY_FILE_LIMIT) {
      return failure(422, "catalog_size_limit", "The updated catalog exceeds the GitHub single-file size limit for this API.");
    }

    const result = await file.write({ revision, source: updated, message: "维护汉字字库和演化树" });
    return json({ ...result, committed: true });
  } catch (error) {
    if (error instanceof OperationForbidden) {
      return failure(403, "insufficient_permissions", error.message, { operationIndex: error.operationIndex });
    }
    if (error instanceof CatalogError) {
      return failure(422, "invalid_operation", error.message, { operationIndex: error.operationIndex });
    }
    if (error instanceof RevisionConflict) {
      return failure(409, "revision_conflict", "The source changed during this update. Read the latest revision first.");
    }
    return failure(502, "github_error", "Could not confirm the GitHub operation. Read the latest revision before retrying.");
  }
}
