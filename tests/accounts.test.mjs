import { readFileSync } from "node:fs";
import { pbkdf2Sync } from "node:crypto";
import { statements } from "../lib/account-schema.mjs";
import { siteDataStatements } from "../lib/site-data-schema.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { age, fixture } from "./database.mjs";
import { dayAt } from "../lib/learning.mjs";
import { onRequest as account } from "../functions/api/account.js";
import { onRequest as settings } from "../functions/api/settings.js";
import { onRequest as tokens } from "../functions/api/tokens.js";
import { onRequest as copy } from "../functions/api/tokens/copy.js";
import { onRequest as projects } from "../functions/api/projects.js";
import { onRequest as maintenance } from "../functions/api/index.js";

function setup(maxMigration) {
  const env = fixture(maxMigration);
  function client(token) {
    const headers = { "X-Suphy": "1", "Content-Type": "application/json", Origin: "https://example.org" };
    if (token) headers.Authorization = "Bearer " + token;
    async function call(handler, body, status = 200, extra, { path = "/api/account?profile", method = body ? "POST" : "GET" } = {}) {
      const request = new Request("https://example.org" + path, {
        method, headers: { ...headers, ...extra }, body: JSON.stringify(body)
      });
      const response = await handler({ request, env });
      const result = await response.json();
      assert.equal(response.status, status, JSON.stringify(result));
      const cookie = response.headers.get("Set-Cookie");
      if (cookie) {
        assert.match(cookie, /Secure; HttpOnly; SameSite=Strict/);
        headers.Cookie = cookie.split(";")[0];
      }
      return result;
    }
    return call;
  }
  return { env, client, key: client(env.SUPHY_API_TOKEN), student: client(), admin: client() };
}
const credentials = { name: "管理员01", password: crypto.randomUUID() };
const child = { name: "学习01", password: crypto.randomUUID() };

test("The site key assigns account permissions and key management requires a separate grant", async () => {
  const { key, student, admin, client, env } = setup();
  await student(settings, { action: "createAdmin", ...credentials }, 401);
  await student(account, { action: "register", ...child, role: "admin", permissions: ["manage", "manage_keys"] });
  assert.equal((await student(account)).user.role, "student");
  assert.deepEqual((await student(account)).user.permissions, []);
  await student(settings, { action: "createAdmin", ...credentials }, 403);
  await student(tokens, undefined, 403);
  await student(account, { action: "login", ...child, adminOnly: true }, 403);
  const { id: adminId } = await key(settings, { action: "createAdmin", ...credentials }, 201);
  await admin(account, { action: "login", ...credentials, password: child.password }, 401);
  await admin(account, { action: "login", ...credentials });
  assert.equal((await admin(account)).user.role, "admin");
  assert.deepEqual((await admin(account)).user.permissions, ["manage"]);
  await admin(settings, undefined, 401, { Origin: "https://elsewhere.example" });
  await admin(account, { action: "logout" }, 403, { "X-Suphy": "" });
  await admin(settings, { action: "theme", accent: "#112233", primary: null });
  assert.equal((await student(account)).rules.accent, "#112233");
  await admin(tokens, undefined, 403);
  assert.equal((await admin(maintenance)).tokenManagement, undefined);
  await admin(settings, { action: "createAdmin", name: "otherAdmin", password: credentials.password }, 403);
  await admin(settings, { action: "accountPermissions", id: adminId, permissions: ["manage", "manage_keys"] }, 403);
  await key(settings, { action: "accountPermissions", id: adminId, permissions: ["manage_keys"] }, 400);
  await key(settings, { action: "accountPermissions", id: adminId, permissions: ["manage", "manage_keys"] });
  assert.equal((await admin(maintenance)).tokenManagement.path, "/api/tokens");
  await admin(settings, { action: "accountPermissions", id: adminId, permissions: [] }, 403);
  const { id } = await admin(tokens, { name: "test", permissions: { tree: "read" } }, 201);
  const { token } = await key(copy, { id });
  assert.equal((await admin(copy, { id })).token, token);
  await client(token)(settings, undefined, 403);
  await admin(settings, undefined, 403, { Authorization: "Bearer " + token });
  await admin(settings, { action: "rules", registration: false, checkin: 5, completion: 2, per_correct: 3, streak_bonus: 10 }, 400);
  await admin(settings, { action: "rules", registration: false, checkin: 5, completion: 2, per_correct: 3, streak_bonus: 10, daily_rounds: 10 });
  await client()(account, { action: "register", ...child, name: "another" }, 403);
  await admin(settings, { action: "createAccount", ...child, name: "another" }, 201);
  assert.equal((await student(account, { action: "checkin" })).delta, 5);
  await key(settings, { action: "accountPermissions", id: adminId, permissions: ["manage"] });
  await admin(copy, { id }, 403);
  await admin(tokens, { id }, 403, undefined, { method: "DELETE" });
  await key(settings, { action: "accountPermissions", id: adminId, permissions: [] });
  await admin(settings, undefined, 403);
  await admin(account, { action: "logout" });
  await admin(settings, undefined, 401);
  assert.equal(env.db.prepare("SELECT count(*) n FROM member_sessions").get().n, 1);
  await key(settings);
});

test("One check-in per day, server scoring, isolated attempts, streak bonus once, idempotent retries", async () => {
  const { env, client, student } = setup();
  await student(account, { action: "register", ...child });
  await student(account, { action: "checkin" });
  await student(account, { action: "checkin" }, 409);
  const other = client();
  await other(account, { action: "register", ...child, name: "学习02" });
  env.db.prepare("UPDATE members SET last_day=?,streak=2 WHERE name=?").run(dayAt(-1), child.name);
  for (const subject of ["add", "multiply"]) {
    const { id, questions } = await student(account, { action: "start", subject, mode: 20, range: "classic", easy: true });
    assert.equal(questions.length, 10);
    age(env);
    const answers = questions.map(([a,b], i) => i === 0 ? null : subject === "add" ? a+b : a*b);
    const finish = { action: "finish", id, answers, score: 100000 };
    await other(account, finish, 409);
    const { delta } = await student(account, finish);
    assert.equal(delta, subject === "add" ? 14 : 11);
    assert.equal((await student(account, finish)).delta, delta);
  }
  const data = await student(account);
  assert.equal(data.user.balance, 27);
  assert.equal(data.streak, 3);
  assert.equal(data.history.length, 3);
  assert.equal((await other(account)).user.balance, 0);
});

test("Adjustments, redemption, retirement and fulfillment keep balances non-negative", async () => {
  const { key, student } = setup();
  await student(account, { action: "register", ...child });
  const { user } = await student(account);
  const adjust = { action: "adjust", id: user.id, requestId: crypto.randomUUID(), label: "阅读", amount: 15 };
  await key(settings, adjust);
  await key(settings, adjust, 409);
  await key(settings, { ...adjust, amount: -16, requestId: crypto.randomUUID() }, 409);
  await key(settings, { ...adjust, amount: -2, requestId: crypto.randomUUID() });
  await key(settings, { action: "reward", label: "图书", amount: 8 }, 201);
  const [{ id }] = (await student(account)).rewards;
  await student(account, { action: "redeem", id, requestId: crypto.randomUUID(), cost: 0 });
  await student(account, { action: "redeem", id, requestId: crypto.randomUUID() }, 409);
  await key(settings, { action: "retire", id });
  const [pending] = (await key(settings)).pending;
  await key(settings, { action: "fulfill", id: pending.id });
  const data = await student(account);
  assert.equal(data.user.balance, 5);
  assert.equal(data.rewards.length, 0);
  assert.equal(data.history[0].fulfilled, 1);
});

test("Expiry invalidates an administrator session and leaves key access available", async () => {
  const { key, admin, env } = setup();
  await key(settings, { action: "createAdmin", ...credentials }, 201);
  await admin(account, { action: "login", ...credentials, adminOnly: true });
  await admin(settings);
  env.db.exec("UPDATE member_sessions SET expires = 0");
  await admin(settings, undefined, 401);
  await admin(tokens, undefined, 401);
  await key(tokens);
  assert.equal((await admin(account)).user, null);
});

test("Guests cannot earn points, invalid rounds do not pay and stale practice expires", async () => {
  const { student, env } = setup();
  await student(account, { action: "checkin" }, 401);
  await student(account, { action: "register", ...child });
  await student(account, { action: "start", subject: "add", mode: 50 }, 400);
  const { id } = await student(account, { action: "start", subject: "multiply", range: "all" });
  await student(account, { action: "finish", id, score: 10 }, 409);
  env.db.exec("UPDATE practice SET expires = 0");
  await student(account, { action: "finish", id, answers: Array(10).fill(0) }, 409);
  assert.equal((await student(account)).user.balance, 0);
});

test("An existing token-only deployment initializes accounts once without altering keys or passwords", async () => {
  const sql = readFileSync(new URL("../migrations/0003_accounts.sql", import.meta.url), "utf8");
  const normalize = source => source.replace(/^--.*$/gm, "").replace(/\s+/g, " ").trim();
  assert.equal(normalize(statements.join(";\n") + ";"), normalize(sql));
  const { env, key, admin, student } = setup(2);
  const { id } = await key(tokens, { name: "existing", permissions: { library: "read" } }, 201);
  const oldKey = (await key(copy, { id })).token;
  await Promise.all([key(settings), student(account)]);
  await key(settings, { action: "createAdmin", ...credentials, password: "short" }, 400);
  await key(settings, { action: "createAdmin", ...credentials, permissions: ["manage", "manage_keys"] }, 201);
  await key(settings, { action: "createAdmin", ...credentials, password: crypto.randomUUID() }, 409);
  await key(settings, { action: "theme", accent: "#778899", primary: null });
  env.db.exec(sql);
  await admin(account, { action: "login", ...credentials, adminOnly: true });
  assert.equal((await admin(settings)).rules.accent, "#778899");
  assert.equal((await admin(copy, { id })).token, oldKey);
  assert.equal((await admin(account, { action: "checkin" })).delta, 2);
  assert.equal((await admin(account)).user.balance, 2);
});

test("The v4 migration keeps existing accounts, balances and admin access", async () => {
  const sql = readFileSync(new URL("../migrations/0004_site_data.sql", import.meta.url), "utf8");
  const normalize = source => source.replace(/^--.*$/gm, "").replace(/\s+/g, " ").trim();
  assert.equal(normalize(siteDataStatements.join(";\n") + ";"), normalize(sql));
  const { env, admin, key, student } = setup(3);
  const member = crypto.randomUUID();
  const salt = "legacy-salt";
  const hash = pbkdf2Sync(credentials.password, salt, 100000, 32, "sha256").toString("hex");
  env.db.prepare("INSERT INTO members (id,name,role,salt,password_hash) VALUES (?,?,'admin',?,?)")
    .run(member, credentials.name, salt, hash);
  env.db.prepare("INSERT INTO point_events(member,event_key,kind,day,label,delta) VALUES (?,'old','adjust',?,'原有流水',8)")
    .run(member, dayAt());
  await Promise.all([key(settings), student(projects)]);
  await admin(account, { action: "login", ...credentials, adminOnly: true });
  const { user, history } = await admin(account);
  assert.equal(user.id, member);
  assert.deepEqual(user.permissions, ["manage", "manage_keys"]);
  assert.equal(user.balance, 8);
  assert.equal(history[0].label, "原有流水");
  await admin(tokens);
  await key(settings, { action: "accountPermissions", id: member, permissions: ["manage"] });
  await key(settings, { action: "deleteProject", id: "cube" });
  await admin(tokens, undefined, 403);
  assert.ok(!(await student(projects)).projects.some(project => project.id === "cube"));
});

test("Project data is public, edits require administration, and the tree rejects cycles", async () => {
  const { key, student } = setup();
  const defaults = (await student(projects)).projects;
  assert.equal(defaults.find(project => project.id === "addition").parent_id, "math");
  const project = { action: "createProject", id: "reading", icon: "project", name_zh: "阅读", name_en: "Reading" };
  await student(projects, project, 405);
  await student(settings, project, 401);
  await key(settings, { ...project, icon: "custom-icon" }, 400);
  await key(settings, { ...project, parent_id: "missing" }, 409);
  await key(settings, project, 201);
  await key(settings, project, 409);
  await key(settings, { ...project, id: "story", parent_id: project.id }, 201);
  await key(settings, { ...project, action: "updateProject", parent_id: "story" }, 409);
  await key(settings, { ...project, action: "updateProject", parent_id: "reading" }, 409);
  await key(settings, { action: "deleteProject", id: "reading" }, 409);
  await key(settings, { ...project, action: "updateProject", description: "绘本与故事", parent_id: "mandarin" });
  const changed = (await student(projects)).projects.find(row => row.id === "reading");
  assert.equal(changed.parent_id, "mandarin");
  assert.equal(changed.description, "绘本与故事");
  await key(settings, { action: "deleteProject", id: "story" });
  await key(settings, { action: "deleteProject", id: "reading" });
  assert.deepEqual((await student(projects)).projects, defaults);
});

test("Account rules drive settlement and the admin ledger pages through one account", async () => {
  const { env, key, student, client } = setup();
  const other = client();
  await student(account, { action: "register", ...child });
  await other(account, { action: "register", ...child, name: "学习02" });
  const { id } = (await student(account)).user;
  const otherId = (await other(account)).user.id;
  const overrides = { per_correct: 3, completion: 4, checkin: 0, streak_bonus: 6 };
  await key(settings, { action: "memberRules", id, ...overrides });
  await key(settings, { action: "memberRules", id: crypto.randomUUID(), ...overrides }, 404);
  assert.equal((await student(account)).rules.streak_bonus, 6);
  assert.equal((await student(account, { action: "checkin" })).delta, 0);
  assert.equal((await other(account, { action: "checkin" })).delta, 2);
  env.db.prepare("UPDATE members SET last_day=?,streak=1 WHERE id=?").run(dayAt(-1), id);
  for (const [subject, expected] of [["add", 40], ["multiply", 34]]) {
    const round = await student(account, { action: "start", subject, mode: 20, range: "classic" });
    age(env);
    const answers = round.questions.map(([a, b]) => subject === "add" ? a + b : a * b);
    assert.equal((await student(account, { action: "finish", id: round.id, answers })).delta, expected);
  }
  await key(settings, { action: "memberRules", id, inherit: true });
  assert.equal((await student(account)).rules.per_correct, 1);
  const extra = env.db.prepare("INSERT INTO point_events(member,event_key,kind,day,label,delta) VALUES (?,?,'adjust',?,?,1)");
  for (let i = 0; i < 50; i++) extra.run(id, "import-" + i, dayAt(), "导入");
  extra.run(otherId, "other-import", dayAt(), "其他账号流水");
  const path = "/api/settings?member=" + id;
  await student(settings, undefined, 403, undefined, { path });
  const first = await key(settings, undefined, 200, undefined, { path });
  const last = await key(settings, undefined, 200, undefined, { path: path + "&before=" + first.next });
  assert.equal(first.account.balance, 124);
  assert.equal(first.entries.length, 50);
  assert.equal(last.next, null);
  assert.deepEqual(last.entries.map(entry => entry.delta), [34, 40, 0]);
});
