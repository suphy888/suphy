import { failure, json } from "../../lib/maintenance-api.mjs";
import { actorOf, authorize } from "../../lib/principal.mjs";
import { ADMIN } from "../../lib/sessions.mjs";
import { MEDIA_NAME_PATTERN } from "../../lib/hanzi-data.mjs";
import { loadCatalog } from "../../lib/hanzi-store.mjs";
import { MEDIA_PATH } from "../../lib/media.mjs";
import { ensureSchema } from "../../lib/schema.mjs";

const MAX_BYTES = 2 * 1024 * 1024;
const CONTENT_TYPES = {
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg"
};

function matchesMagic(bytes, extension) {
  if (extension === "png") {
    return bytes.length > 4 && bytes[0] === 0x89 && bytes[1] === 0x50
      && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (extension === "jpg" || extension === "jpeg") {
    return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  return bytes.length > 12
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}

// Reads at most `limit` bytes; returns null when the body is larger.
async function readLimited(request, limit) {
  const declared = Number(request.headers.get("Content-Length"));
  if (declared > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let size = 0;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    size += chunk.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(chunk.value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

// Drops the edge copy served by /media/, so a replaced or deleted image is not served stale.
async function forget(request, name) {
  if (typeof caches === "undefined") return;
  await caches.default.delete(new Request(new URL(MEDIA_PATH + name, request.url))).catch(() => {});
}

async function remove(request, env, name) {
  // Only unreferenced character illustrations can be deleted, e.g. after a failed publish.
  if (!name.startsWith("hz-")) return failure(403, "media_protected", "Only hz- illustrations can be deleted.");
  if (!env.SUPHY_DB) return failure(503, "not_configured", "The catalog database is not configured.");
  try {
    await ensureSchema(env.SUPHY_DB);
    const { dataset } = await loadCatalog(env.SUPHY_DB, env, request);
    if (dataset.entries.some(([, info]) => info.pic?.[0] === name)) {
      return failure(409, "media_in_use", "The catalog still uses this image.");
    }
    await env.SUPHY_MEDIA.delete(name);
    await forget(request, name);
  } catch {
    return failure(503, "media_unavailable", "Could not delete the image.");
  }
  return json({ key: name, deleted: true });
}

export async function onRequest({ request, env }) {
  if (!["POST", "DELETE"].includes(request.method)) return failure(405, "method_not_allowed", "Use POST or DELETE.", {}, { Allow: "POST, DELETE" });
  const { principal, response } = await authorize(request, env);
  if (response) return response;
  if (!principal) return failure(401, "unauthorized", "A valid bearer token is required.", {}, { "WWW-Authenticate": "Bearer" });
  if (!principal.permissions.includes(ADMIN)) return failure(403, "admin_required", "The global administration permission is required.");
  // People signed in to the site can replace images; tokens can only add new ones.
  const person = principal.kind === "session";
  if (!env.SUPHY_MEDIA) {
    return failure(503, "media_unavailable", "The media bucket is not configured.");
  }

  const url = new URL(request.url);
  const name = url.searchParams.get("name") || "";
  if (!MEDIA_NAME_PATTERN.test(name)) {
    return failure(400, "invalid_media_name",
      "Send ?name=<lowercase-name>.png, .webp or .jpg with letters, digits and hyphens.");
  }
  if (request.method === "DELETE") return remove(request, env, name);

  const overwrite = url.searchParams.get("overwrite") === "1";
  if (overwrite && !person) {
    return failure(403, "overwrite_forbidden", "Agent tokens can only upload new filenames.");
  }
  const extension = name.split(".").pop();
  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== CONTENT_TYPES[extension]) {
    return failure(415, "unsupported_media_type",
      "Send the image bytes with Content-Type " + CONTENT_TYPES[extension] + ".");
  }

  const body = await readLimited(request, MAX_BYTES);
  if (!body?.length) {
    return failure(413, "media_too_large", "Send an image of 1 byte to 2 MB.");
  }
  if (!matchesMagic(body, extension)) {
    return failure(422, "invalid_media_content", "The bytes do not match the file extension.");
  }

  try {
    if (!overwrite && await env.SUPHY_MEDIA.head(name)) {
      return failure(409, "media_exists",
        "That filename already exists." + (person ? " Add overwrite=1 to replace it." : ""));
    }
    await env.SUPHY_MEDIA.put(name, body, {
      httpMetadata: { contentType, cacheControl: "public, max-age=86400" },
      customMetadata: { actor: actorOf(principal) }
    });
    if (overwrite) await forget(request, name);
  } catch {
    return failure(503, "media_unavailable", "Could not store the image.");
  }

  return json({ key: name, url: MEDIA_PATH + name, size: body.length, contentType }, 201);
}
