import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { age, ASSETS, bucket, fixture } from "./database.mjs";
import { migrations, LATEST, ensureSchema } from "../lib/schema.mjs";
import { applyOperations, CatalogError, readCatalog } from "../lib/hanzi-data.mjs";
import { onRequest as account } from "../functions/api/account.js";
import { onRequest as settings } from "../functions/api/settings.js";
import { onRequest as tokens } from "../functions/api/tokens.js";
import { onRequest as hanzi } from "../functions/api/hanzi.js";
import { onRequest as hanziData } from "../functions/api/hanzi-data.js";
import { onRequest as media } from "../functions/api/media.js";
import { onRequest as mediaFile } from "../functions/media/[[path]].js";

const normalize = source => source.replace(/^--.*$/gm, "").replace(/\s+/g, " ").replace(/;\s*$/, "").trim();
const bundled = readCatalog(readFileSync(new URL("../assets/hanzi-data.js", import.meta.url), "utf8"));
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function setup(maxMigration) {
  const env = fixture(maxMigration);
  env.SUPHY_MEDIA = bucket();
  function client(token) {
    const headers = { "X-Suphy": "1", Origin: "https://example.org" };
    if (token) headers.Authorization = "Bearer " + token;
    return async function call(handler, { path = "/api/account", method, body, status = 200, extra = {}, raw = false, params } = {}) {
      const json = body !== undefined && !(body instanceof Uint8Array);
      const request = new Request("https://example.org" + path, {
        method: method || (body === undefined ? "GET" : "POST"),
        headers: { ...headers, ...(json ? { "Content-Type": "application/json" } : {}), ...extra },
        body: json ? JSON.stringify(body) : body
      });
      const response = await handler({ request, env, params });
      const cookie = response.headers.get("Set-Cookie");
      if (cookie) headers.Cookie = cookie.split(";")[0];
      if (raw) return response;
      const text = await response.text();
      assert.equal(response.status, status, text);
      return text ? JSON.parse(text) : null;
    };
  }
  return { env, client, bootstrap: client(env.SUPHY_API_TOKEN) };
}

// A browser signed in with the management password of a global administrator.
async function siteAdmin({ bootstrap, client }) {
  const credentials = { name: "家长01", password: "learn-pass-1", managePassword: "manage-password-1" };
  await bootstrap(settings, { path: "/api/settings", body: { action: "createAccount", ...credentials, permissions: ["admin"] }, status: 201 });
  const key = client();
  await key(account, { body: { action: "login", name: credentials.name, password: credentials.managePassword } });
  return key;
}

async function agent(key, client, scopes) {
  const { token } = await key(tokens, { body: { name: "agent", scopes }, path: "/api/tokens", status: 201 });
  return client(token);
}

test("Every SQL migration matches the runtime runner, and the runner reaches the latest version", async () => {
  const files = readdirSync(new URL("../migrations/", import.meta.url)).filter(name => name.endsWith(".sql")).sort();
  assert.deepEqual(files.map(name => parseInt(name, 10)), migrations.map(({ version }) => version));
  for (const [index, name] of files.entries()) {
    const sql = readFileSync(new URL("../migrations/" + name, import.meta.url), "utf8");
    assert.equal(normalize(migrations[index].statements.join(";\n")), normalize(sql), name);
  }
  // A database with only the hand-applied 0001–0004 is detected and brought up to date.
  const { env } = setup(4);
  await ensureSchema(env.SUPHY_DB);
  const versions = env.db.prepare("SELECT version FROM schema_migrations ORDER BY version").all().map(row => row.version);
  assert.deepEqual(versions, migrations.map(({ version }) => version));
  assert.equal(versions.at(-1), LATEST);
  // A fresh database is built entirely by the runner.
  const fresh = fixture(0);
  await ensureSchema(fresh.SUPHY_DB);
  assert.equal(fresh.db.prepare("SELECT COUNT(*) n FROM schema_migrations").get().n, migrations.length);
  assert.ok(fresh.db.prepare("SELECT 1 FROM api_tokens LIMIT 0").all());
});

test("The catalog is seeded from the bundle, served publicly and edited in D1 without GitHub", async () => {
  const context = setup();
  const { env, client, bootstrap } = context;
  const key = await siteAdmin(context);
  const guest = client();
  const script = await guest(hanziData, { path: "/api/hanzi-data", raw: true });
  assert.equal(script.status, 200);
  assert.match(script.headers.get("Content-Type"), /javascript/);
  const etag = script.headers.get("ETag");
  const source = await script.text();
  assert.deepEqual(readCatalog(source), bundled);
  const cached = await guest(hanziData, { path: "/api/hanzi-data", raw: true, extra: { "If-None-Match": etag } });
  assert.equal(cached.status, 304);

  await guest(hanzi, { path: "/api/hanzi", status: 401 });
  await bootstrap(hanzi, { path: "/api/hanzi", status: 403 });
  const { revision, dataset } = await key(hanzi, { path: "/api/hanzi" });
  assert.equal(dataset.entries.length, bundled.entries.length);
  const upsert = { type: "character.upsert", character: "龘", fields: { py: "dá", en: "dragons flying", st: 48 } };
  const saved = await key(hanzi, { path: "/api/hanzi", method: "PATCH", body: { revision, operations: [upsert] } });
  assert.equal(saved.committed, true);
  assert.notEqual(saved.revision, revision);
  assert.deepEqual(saved.characters["龘"], { py: "dá", en: "dragons flying", st: 48 });
  // The public script reflects the edit immediately, without a deployment.
  const updated = readCatalog(await (await guest(hanziData, { path: "/api/hanzi-data", raw: true })).text());
  assert.ok(new Map(updated.entries).has("龘"));
  assert.ok(updated.groups.find(group => group.id === "additional").chars.includes("龘"));
  // Stale revisions conflict, unchanged batches do not write, and history keeps the replaced version.
  await key(hanzi, { path: "/api/hanzi", method: "PATCH", body: { revision, operations: [upsert] }, status: 409 });
  assert.equal((await key(hanzi, { path: "/api/hanzi", method: "PATCH", body: { revision: saved.revision, operations: [upsert] } })).committed, false);
  const history = env.db.prepare("SELECT revision,actor FROM hanzi_catalog_history").all();
  assert.deepEqual(history.map(row => row.revision), [revision]);
  const adminId = env.db.prepare("SELECT id FROM members").get().id;
  assert.equal(env.db.prepare("SELECT actor FROM hanzi_catalog").get().actor, "member:" + adminId);

  // Tokens need the global administration scope, and are recorded by account and token ID.
  const manager = await agent(key, client, ["manage"]);
  await manager(hanzi, { path: "/api/hanzi", status: 403 });
  const writer = await agent(key, client, ["admin"]);
  const move = { type: "tree.setParent", character: "龘", parent: bundled.tree.root };
  await writer(hanzi, { path: "/api/hanzi", method: "PATCH", body: { revision: saved.revision, operations: [move] } });
  const tokenId = env.db.prepare("SELECT id FROM api_tokens WHERE scopes='[\"admin\"]'").get().id;
  assert.equal(env.db.prepare("SELECT actor FROM hanzi_catalog").get().actor, "member:" + adminId + "/token:" + tokenId);
});

test("The public catalog falls back to the bundle when D1 is unavailable", async () => {
  const response = await hanziData({ request: new Request("https://example.org/api/hanzi-data"), env: { ASSETS } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("ETag"), '"bundled"');
  assert.deepEqual(readCatalog(await response.text()), bundled);
});

test("Catalog operations keep the tree valid", () => {
  const { root } = bundled.tree;
  const [parent, [child]] = Object.entries(bundled.tree.children).find(([ch]) => ch !== root);
  assert.throws(() => applyOperations(bundled, [{ type: "tree.removeNode", character: root }]), CatalogError);
  assert.throws(() => applyOperations(bundled, [{ type: "tree.setParent", character: parent, parent: child }]), /cycle/);
  const removed = applyOperations(bundled, [{ type: "tree.removeNode", character: parent }]);
  const grandparent = Object.entries(bundled.tree.children).find(([, list]) => list.includes(parent))[0];
  assert.ok(removed.tree.children[grandparent].includes(child));
  assert.equal(removed.tree.children[parent], undefined);
  const error = (() => { try { applyOperations(bundled, [{ type: "character.upsert", character: "雪", fields: { py: " " } }]); } catch (e) { return e; } })();
  assert.equal(error.operationIndex, 0);
  assert.deepEqual(readCatalog(readFileSync(new URL("../assets/hanzi-data.js", import.meta.url), "utf8")), bundled);
});

test("Media uploads are validated, agents cannot overwrite, and unused uploads can be removed", async () => {
  const context = setup();
  const { env, client } = context;
  const key = await siteAdmin(context);
  const writer = await agent(key, client, ["admin"]);
  const reader = await agent(key, client, ["manage"]);
  const upload = (call, name, options = {}) => call(media, {
    path: "/api/media?name=" + name, body: PNG, extra: { "Content-Type": "image/png" }, ...options
  });
  await upload(reader, "hz-a.png", { status: 403 });
  await upload(writer, "hz-a.png", { status: 201 });
  await upload(writer, "hz-a.png", { status: 409 });
  await upload(writer, "hz-a.png&overwrite=1", { status: 403 });
  await upload(key, "hz-a.png&overwrite=1", { status: 201 });
  await upload(writer, "hz-b.png", { body: new Uint8Array([1, 2, 3, 4, 5]), status: 422 });
  await upload(writer, "hz-c.png", { extra: { "Content-Type": "image/png", "Content-Length": String(3 * 1024 * 1024) }, status: 413 });
  await upload(writer, "hz-c.png", { extra: { "Content-Type": "image/webp" }, status: 415 });

  const { revision } = await key(hanzi, { path: "/api/hanzi" });
  const pic = { type: "character.upsert", character: "日", fields: { pic: ["hz-a.png", 1] } };
  await key(hanzi, { path: "/api/hanzi", method: "PATCH", body: { revision, operations: [pic] } });
  await writer(media, { path: "/api/media?name=hz-a.png", method: "DELETE", status: 409 });
  await upload(key, "poke-x.png", { status: 201 });
  await writer(media, { path: "/api/media?name=poke-x.png", method: "DELETE", status: 403 });
  await upload(writer, "hz-d.png", { status: 201 });
  await writer(media, { path: "/api/media?name=hz-d.png", method: "DELETE" });
  assert.ok(!env.SUPHY_MEDIA.objects.has("hz-d.png"));
});

test("Media is served same-origin with ranges, or redirected while the bucket is unbound", async () => {
  const { env } = setup();
  await env.SUPHY_MEDIA.put("songs/a.mp3", new Uint8Array([1, 2, 3, 4, 5, 6]), { httpMetadata: { contentType: "audio/mpeg" } });
  const get = (path, headers = {}, environment = env) => mediaFile({
    request: new Request("https://example.org/media/" + path, { headers }), env: environment, params: { path: path.split("/") }
  });
  const full = await get("songs/a.mp3");
  assert.equal(full.status, 200);
  assert.equal(full.headers.get("Content-Type"), "audio/mpeg");
  assert.equal((await full.arrayBuffer()).byteLength, 6);
  const part = await get("songs/a.mp3", { Range: "bytes=2-3" });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("Content-Range"), "bytes 2-3/6");
  assert.deepEqual([...new Uint8Array(await part.arrayBuffer())], [3, 4]);
  assert.equal((await get("missing.png")).status, 404);
  assert.equal((await get("..%2Fsecret.png")).status, 404);
  const redirect = await get("hz-sun.png", {}, { SUPHY_MEDIA_BASE: "https://media.example/" });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get("Location"), "https://media.example/hz-sun.png");
});

test("Scored rounds need a minimum time and stop at the daily limit", async () => {
  const context = setup();
  const { env, client } = context;
  const student = client();
  await student(account, { body: { action: "register", name: "学习01", password: "password-1", managePassword: "manage-password-2" } });
  // The account's manager sets its rounds per day.
  const manager = client();
  await manager(account, { body: { action: "login", name: "学习01", password: "manage-password-2" } });
  await manager(account, { body: { action: "rules", per_correct: 1, completion: 2, checkin: 2, streak_bonus: 3, daily_rounds: 2 } });
  const round = async () => {
    const { id, questions } = await student(account, { body: { action: "start", subject: "add", mode: 10 } });
    return { action: "finish", id, answers: questions.map(([a, b]) => a + b) };
  };
  const fast = await round();
  const early = await student(account, { body: fast });
  assert.equal(early.scored, false);
  assert.equal(early.reason, "fast");
  age(env);
  assert.equal((await student(account, { body: fast })).delta, 12);
  const second = await round();
  age(env);
  assert.equal((await student(account, { body: second })).delta, 12);
  const third = await round();
  age(env);
  const limited = await student(account, { body: third });
  assert.equal(limited.reason, "limit");
  assert.equal((await student(account)).user.balance, 24);
  assert.equal((await student(account)).rules.daily_rounds, 2);
});

test("Migration 13 merges Learning Buddies into Games and keeps hidden contents hidden", async () => {
  const { env } = setup(12);
  const find = id => env.db.prepare("SELECT * FROM projects WHERE id=?").get(id);
  assert.equal(find("pokemon").parent_id, "buddies");
  env.db.exec(`INSERT INTO members(id,name,learn_salt,learn_hash,manage_salt,manage_hash) VALUES ('kid','小朋友01','','','','');
    INSERT INTO member_hidden_projects VALUES ('kid','buddies','self')`);
  await ensureSchema(env.SUPHY_DB);
  assert.equal(find("buddies"), undefined);
  assert.equal(find("pokemon").parent_id, "games");
  assert.ok(env.db.prepare("SELECT 1 FROM member_hidden_projects WHERE member='kid' AND project='pokemon' AND layer='self'").get());
});
