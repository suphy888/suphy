import { readFileSync } from "node:fs";
import { statements } from "../lib/account-schema.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./database.mjs";
import { dayAt } from "../lib/learning.mjs";
import { onRequest as account } from "../functions/api/account.js";
import { onRequest as settings } from "../functions/api/settings.js";
import { onRequest as tokens } from "../functions/api/tokens.js";
import { onRequest as copy } from "../functions/api/tokens/copy.js";

function setup(maxMigration) {
  const env = fixture(maxMigration);
  function client(token) {
    const headers = { "X-Suphy": "1", "Content-Type": "application/json", Origin: "https://example.org" };
    if (token) headers.Authorization = "Bearer " + token;
    async function call(handler, body, status = 200, extra) {
      const request = new Request("https://example.org/api/account?profile", {
        method: body ? "POST" : "GET", headers: { ...headers, ...extra }, body: JSON.stringify(body)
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

test("Only the site key or an administrator can create admins and manage settings and tokens", async () => {
  const { key, student, admin, client, env } = setup();
  await student(settings, { action: "createAdmin", ...credentials }, 401);
  await student(account, { action: "register", ...child, role: "admin" });
  assert.equal((await student(account)).user.role, "student");
  await student(settings, { action: "createAdmin", ...credentials }, 403);
  await student(tokens, undefined, 403);
  await student(account, { action: "login", ...child, adminOnly: true }, 403);
  await key(settings, { action: "createAdmin", ...credentials }, 201);
  await admin(account, { action: "login", ...credentials, password: child.password }, 401);
  await admin(account, { action: "login", ...credentials });
  assert.equal((await admin(account)).user.role, "admin");
  await admin(settings, undefined, 401, { Origin: "https://elsewhere.example" });
  await admin(account, { action: "logout" }, 403, { "X-Suphy": "" });
  await admin(settings, { action: "theme", accent: "#112233", primary: null });
  assert.equal((await student(account)).rules.accent, "#112233");
  const { id } = await admin(tokens, { name: "test", permissions: { tree: "read" } }, 201);
  const { token } = await key(copy, { id });
  await client(token)(settings, undefined, 403);
  await admin(settings, undefined, 403, { Authorization: "Bearer " + token });
  await admin(settings, { action: "rules", registration: false, checkin: 5, completion: 2, per_correct: 3, streak_bonus: 10 });
  await client()(account, { action: "register", ...child, name: "another" }, 409);
  assert.equal((await student(account, { action: "checkin" })).delta, 5);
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
  await key(settings, { action: "createAdmin", ...credentials }, 201);
  await key(settings, { action: "createAdmin", ...credentials, password: crypto.randomUUID() }, 409);
  await key(settings, { action: "theme", accent: "#778899", primary: null });
  env.db.exec(sql);
  await admin(account, { action: "login", ...credentials, adminOnly: true });
  assert.equal((await admin(settings)).rules.accent, "#778899");
  assert.equal((await admin(copy, { id })).token, oldKey);
  assert.equal((await admin(account, { action: "checkin" })).delta, 2);
  assert.equal((await admin(account)).user.balance, 2);
});
