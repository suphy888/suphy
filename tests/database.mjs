import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

// Exercise the actual migrations, constraints and triggers with the D1 statement API.
export function fixture(maxMigration = Infinity) {
  const db = new DatabaseSync(":memory:");
  const path = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(path).filter(s => s.endsWith(".sql")).sort()) {
    if (parseInt(name, 10) > maxMigration) continue;
    db.exec(readFileSync(new URL(name, path), "utf8"));
  }
  const SUPHY_DB = {
    prepare(sql) {
      return {
        args: [],
        bind(...args) { this.args = args; return this; },
        first() { return db.prepare(sql).get(...this.args) || null; },
        all() { return { results: db.prepare(sql).all(...this.args), success: true }; },
        run() { return this.all(); }
      };
    },
    batch(statements) {
      db.exec("BEGIN");
      try {
        const result = statements.map(s => s.all());
        db.exec("COMMIT");
        return result;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    }
  };
  return {
    db, SUPHY_DB, ASSETS, SUPHY_API_TOKEN: crypto.randomUUID(), SUPHY_AGENT_TOKEN_ENCRYPTION_KEY: btoa("a".repeat(32))
  };
}

// Pages static assets, served from the working tree.
export const ASSETS = {
  async fetch(url) {
    try {
      return new Response(readFileSync(new URL(".." + new URL(url).pathname, import.meta.url)));
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }
};

// Moves every open practice round past the minimum answering time.
export function age(env, seconds = 60) {
  env.db.prepare("UPDATE practice SET expires = expires - ?").run(seconds);
}

// An in-memory stand-in for the R2 bucket binding.
export function bucket() {
  const objects = new Map();
  const view = (key, value, range) => {
    const { bytes, contentType } = value;
    let offset = 0;
    let length = bytes.length;
    if (range) {
      offset = range.offset;
      length = Math.min(range.length ?? bytes.length - offset, bytes.length - offset);
    }
    return {
      key, size: bytes.length, httpEtag: '"' + key + '"', range,
      body: new Blob([bytes.slice(offset, offset + length)]).stream(),
      writeHttpMetadata(headers) { headers.set("Content-Type", contentType); }
    };
  };
  return {
    objects,
    async head(key) { return objects.has(key) ? { key } : null; },
    async put(key, bytes, options) { objects.set(key, { bytes: new Uint8Array(bytes), contentType: options.httpMetadata.contentType }); },
    async delete(key) { objects.delete(key); },
    async get(key, { range } = {}) {
      if (!objects.has(key)) return null;
      const match = range?.get?.("Range")?.match(/^bytes=(\d+)-(\d*)$/);
      const parsed = match ? { offset: Number(match[1]), ...(match[2] ? { length: Number(match[2]) - Number(match[1]) + 1 } : {}) } : undefined;
      return view(key, objects.get(key), parsed);
    }
  };
}
