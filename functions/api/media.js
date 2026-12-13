import { authorizeMaintenance, failure, json } from "../../lib/maintenance-api.mjs";
import { MEDIA_NAME_PATTERN } from "../../lib/hanzi-data.mjs";

const MAX_BYTES = 2 * 1024 * 1024;
const DEFAULT_MEDIA_BASE = "https://pub-a886d783a3d846509b925a6f46147540.r2.dev/";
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

export async function onRequest({ request, env }) {
  const { principal, response } = await authorizeMaintenance(request, env, ["POST"]);
  if (response) return response;
  if (!principal.admin && principal.permissions.library !== "write") {
    return failure(403, "library_write_required", "A token with library write permission is required.");
  }
  if (!env.SUPHY_MEDIA) {
    return failure(503, "media_unavailable", "The media bucket is not configured.");
  }

  const url = new URL(request.url);
  const name = url.searchParams.get("name") || "";
  if (!MEDIA_NAME_PATTERN.test(name)) {
    return failure(400, "invalid_media_name",
      "Send ?name=<lowercase-name>.png, .webp or .jpg with letters, digits and hyphens.");
  }
  const extension = name.split(".").pop();
  const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== CONTENT_TYPES[extension]) {
    return failure(415, "unsupported_media_type",
      "Send the image bytes with Content-Type " + CONTENT_TYPES[extension] + ".");
  }

  const body = new Uint8Array(await request.arrayBuffer());
  if (!body.length || body.length > MAX_BYTES) {
    return failure(413, "media_too_large", "Send an image of 1 byte to 2 MB.");
  }
  if (!matchesMagic(body, extension)) {
    return failure(422, "invalid_media_content", "The bytes do not match the file extension.");
  }

  try {
    if (url.searchParams.get("overwrite") !== "1" && await env.SUPHY_MEDIA.head(name)) {
      return failure(409, "media_exists",
        "That filename already exists. Add overwrite=1 to replace it.");
    }
    await env.SUPHY_MEDIA.put(name, body, {
      httpMetadata: { contentType, cacheControl: "public, max-age=86400" }
    });
  } catch {
    return failure(503, "media_unavailable", "Could not store the image.");
  }

  const base = env.SUPHY_MEDIA_BASE || DEFAULT_MEDIA_BASE;
  return json({ key: name, url: base + name, size: body.length, contentType }, 201);
}
