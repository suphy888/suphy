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
  return { db, SUPHY_DB, SUPHY_API_TOKEN: crypto.randomUUID(), SUPHY_AGENT_TOKEN_ENCRYPTION_KEY: btoa("a".repeat(32)) };
}
