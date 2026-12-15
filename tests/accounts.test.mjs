import { test } from "node:test";
import assert from "node:assert/strict";
import { age, fixture } from "./database.mjs";
import { dayAt } from "../lib/learning.mjs";
import { ensureSchema } from "../lib/schema.mjs";
import { onRequest as account } from "../functions/api/account.js";
import { onRequest as settings } from "../functions/api/settings.js";
import { onRequest as tokens } from "../functions/api/tokens.js";
import { onRequest as projects } from "../functions/api/projects.js";
import { onRequest as maintenance } from "../functions/api/index.js";

export function setup(maxMigration) {
  const env = fixture(maxMigration);
  function client(token, extraHeaders = {}) {
    const headers = { "X-Suphy": "1", "Content-Type": "application/json", Origin: "https://example.org", ...extraHeaders };
    if (token) headers.Authorization = "Bearer " + token;
    async function call(handler, body, status = 200, extra, { path = "/api/account?profile", method = body ? "POST" : "GET" } = {}) {
      const request = new Request("https://example.org" + path, {
        method, headers: { ...headers, ...extra }, body: body === undefined ? undefined : JSON.stringify(body)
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
  return { env, client, bootstrap: client(env.SUPHY_API_TOKEN) };
}

export const parent = { name: "家长01", password: "learn-pass-1", managePassword: "manage-password-1" };
export const kid = { name: "学习01", password: "learn-pass-2", managePassword: "manage-password-2" };
const S = { path: "/api/settings" };
const T = { path: "/api/tokens" };

// Creates the first administrator with the bootstrap token and signs a browser in with the management password.
export async function firstAdmin({ bootstrap, client }, permissions = ["admin"]) {
  const { id } = await bootstrap(settings, { action: "createAccount", ...parent, permissions }, 201, undefined, S);
  const admin = client();
  await admin(account, { action: "login", name: parent.name, password: parent.managePassword, adminOnly: true });
  return { admin, adminId: id };
}

async function register(client, credentials = kid) {
  const browser = client();
  await browser(account, { action: "register", ...credentials });
  return browser;
}

test("The bootstrap token can only create accounts", async () => {
  const context = setup();
  const { bootstrap, client } = context;
  await client()(settings, { action: "createAccount", ...parent, permissions: ["admin"] }, 401, undefined, S);
  await bootstrap(settings, { action: "createAccount", ...parent, permissions: ["owner"] }, 400, undefined, S);
  await bootstrap(settings, { action: "createAccount", ...parent, managePassword: parent.password }, 400, undefined, S);
  await bootstrap(settings, { action: "createAccount", ...parent, managePassword: "short-pass" }, 400, undefined, S);
  const { id } = await bootstrap(settings, { action: "createAccount", ...parent, permissions: ["admin"] }, 201, undefined, S);
  await bootstrap(settings, { action: "createAccount", ...parent }, 409, undefined, S);
  assert.deepEqual(await bootstrap(settings, undefined, 200, undefined, S), { bootstrap: true, permissions: [] });
  for (const action of ["setPermissions", "resetPassword", "revokeToken", "theme", "registration", "projects", "createProject"]) {
    await bootstrap(settings, { action, id, permissions: [], which: "learn", password: "new-learn-1" }, 403, undefined, S);
  }
  await bootstrap(account, undefined, 200).then(data => assert.equal(data.user, null));
  await bootstrap(account, { action: "checkin" }, 403);
  await bootstrap(tokens, undefined, 403, undefined, T);
  assert.equal((await bootstrap(maintenance, undefined, 200, undefined, { path: "/api" })).bootstrap, true);
  const [entry] = context.env.db.prepare("SELECT actor,subject,detail FROM audit_log WHERE action='account.create'").all();
  assert.equal(entry.actor, null);
  assert.equal(entry.subject, id);
  assert.deepEqual(JSON.parse(entry.detail), { permissions: ["admin"], bootstrap: true });
});

test("The learning password learns and the management password also manages", async () => {
  const context = setup();
  const { client } = context;
  const { admin } = await firstAdmin(context);
  const learner = await register(client);
  let data = await learner(account);
  assert.equal(data.user.mode, "learn");
  assert.deepEqual(data.user.permissions, []);
  await learner(account, { action: "checkin" });
  await learner(account, { action: "adjust", requestId: crypto.randomUUID(), label: "阅读", amount: 5 }, 403);
  await learner(account, { action: "rules", per_correct: 3, completion: 0, checkin: 0, streak_bonus: 0, daily_rounds: 5 }, 403);
  await learner(account, { action: "reward", label: "图书", amount: 8 }, 403);
  await learner(account, undefined, 403, undefined, { path: "/api/account?history" });
  await learner(tokens, undefined, 403, undefined, T);

  const manager = client();
  await manager(account, { action: "login", name: kid.name, password: kid.managePassword });
  data = await manager(account);
  assert.equal(data.user.mode, "manage");
  assert.equal(data.user.balance, 2);
  await manager(account, { action: "rules", per_correct: 3, completion: 4, checkin: 7, streak_bonus: 6 }, 400);
  await manager(account, { action: "rules", per_correct: 3, completion: 4, checkin: 7, streak_bonus: 6, daily_rounds: 4 });
  assert.equal((await learner(account)).rules.daily_rounds, 4);
  assert.equal((await learner(account)).rules.checkin, 7);
  assert.equal((await learner(account)).customRules, true);
  await manager(account, { action: "adjust", requestId: crypto.randomUUID(), label: "阅读", amount: -3 }, 409);
  const adjust = { action: "adjust", requestId: crypto.randomUUID(), label: "阅读", amount: 10 };
  await manager(account, adjust);
  await manager(account, adjust, 409);
  // A management login without permissions cannot open the site configuration.
  await manager(settings, undefined, 403, undefined, S);
  await client()(account, { action: "login", name: kid.name, password: kid.managePassword, adminOnly: true }, 403);
  await client()(account, { action: "login", name: parent.name, password: parent.password, adminOnly: true }, 403);
  await client()(account, { action: "login", name: kid.name, password: "wrong-password" }, 401);

  // Redemption by the learner, fulfillment by the account's manager.
  // Rewards belong to each account and are set up with its management password.
  await admin(settings, { action: "reward", label: "图书", amount: 8 }, 400, undefined, S);
  await manager(account, { action: "reward", label: "图书", amount: 8 }, 201);
  const [reward] = (await learner(account)).rewards;
  assert.equal((await admin(account)).rewards.length, 0);
  await admin(account, { action: "redeem", id: reward.id, requestId: crypto.randomUUID() }, 409);
  await learner(account, { action: "redeem", id: reward.id, requestId: crypto.randomUUID() });
  const pending = (await admin(settings, undefined, 200, undefined, S)).pending;
  assert.equal(pending.length, 1);
  await learner(account, { action: "fulfill", id: pending[0].id }, 403);
  await manager(account, { action: "fulfill", id: pending[0].id });
  await manager(account, { action: "fulfill", id: pending[0].id }, 409);
  data = await learner(account);
  assert.equal(data.user.balance, 2 + 10 - 8);
  assert.equal(data.history[0].fulfilled, 1);
  await manager(account, { action: "rules", inherit: true });
  assert.equal((await learner(account)).rules.checkin, 2);
  // Sessions last 30 days for learning and 12 hours for management.
  const lifetimes = context.env.db.prepare("SELECT mode, expires - unixepoch() AS left FROM member_sessions s JOIN members m ON m.id=s.member WHERE m.name=?").all(kid.name);
  assert.ok(lifetimes.find(row => row.mode === "learn").left > 29 * 86400);
  assert.ok(lifetimes.find(row => row.mode === "manage").left <= 12 * 3600);
});

test("Global administrators manage accounts, permissions, registration and visible projects", async () => {
  const context = setup();
  const { client, env } = context;
  const { admin, adminId } = await firstAdmin(context);
  const { id } = await admin(settings, { action: "createAccount", ...kid, permissions: [] }, 201, undefined, S);
  const other = client();
  await other(account, { action: "login", name: kid.name, password: kid.managePassword, adminOnly: true }, 403);
  await other(account, { action: "login", name: kid.name, password: kid.managePassword });
  await other(settings, undefined, 403, undefined, S);
  await other(settings, { action: "theme", accent: "#112233", primary: null }, 403, undefined, S);
  await other(account, { action: "actAs", id: adminId, mode: "learn" }, 403);

  const adminView = await admin(settings, undefined, 200, undefined, S);
  assert.deepEqual(adminView.members.map(member => member.name).sort(), [kid.name, parent.name].sort());
  assert.ok(adminView.projects.length);
  await admin(settings, { action: "theme", accent: "#112233", primary: null }, 200, undefined, S);
  const fonts = { font_cjk: "noto-serif-sc", font_latin: null, font_card: "inherit" };
  await admin(settings, { action: "fonts", ...fonts, font_latin: "comic-sans" }, 400, undefined, S);
  await admin(settings, { action: "fonts", font_cjk: "lxgw-wenkai" }, 400, undefined, S);
  await admin(settings, { action: "fonts", ...fonts }, 200, undefined, S);
  const { rules } = await admin(settings, undefined, 200, undefined, S);
  assert.deepEqual([rules.accent, rules.font_cjk, rules.font_latin, rules.font_card], ["#112233", ...Object.values(fonts)]);
  await admin(settings, { action: "setPermissions", id: adminId, permissions: [] }, 409, undefined, S);
  await admin(settings, { action: "setPermissions", id, permissions: ["admin", "site"] }, 400, undefined, S);
  await admin(settings, { action: "setPermissions", id, permissions: ["admin"] }, 200, undefined, S);
  // Permissions apply to the next request.
  await other(settings, undefined, 200, undefined, S);
  await other(settings, { action: "setPermissions", id: adminId, permissions: [] }, 200, undefined, S);
  await admin(settings, undefined, 403, undefined, S);
  await other(settings, { action: "setPermissions", id, permissions: [] }, 409, undefined, S);
  await other(settings, { action: "setPermissions", id: adminId, permissions: ["admin"] }, 200, undefined, S);

  // Resetting a password signs that account out everywhere and keeps the passwords distinct.
  await admin(settings, { action: "resetPassword", id, which: "learn", password: kid.managePassword }, 400, undefined, S);
  await admin(settings, { action: "resetPassword", id, which: "manage", password: "short" }, 400, undefined, S);
  await admin(settings, { action: "resetPassword", id, which: "manage", password: "manage-password-9" }, 200, undefined, S);
  await other(settings, undefined, 401, undefined, S);
  await client()(account, { action: "login", name: kid.name, password: "manage-password-9", adminOnly: true });
  const actions = env.db.prepare("SELECT action FROM audit_log ORDER BY id").all().map(row => row.action);
  assert.deepEqual(actions, ["account.create", "account.create", "site.theme", "site.fonts", "account.permissions",
    "account.permissions", "account.permissions", "password.reset"]);
  const audit = await admin(settings, undefined, 200, undefined, { path: "/api/settings?audit" });
  assert.equal(audit.entries[0].action, "password.reset");
  assert.equal(audit.entries[0].subject, id);
  assert.equal(audit.entries[0].subject_name, kid.name);
});

test("Visible projects combine the global layer and the account's own layer", async () => {
  const context = setup();
  const { client } = context;
  const { admin } = await firstAdmin(context);
  const learner = await register(client);
  const id = (await learner(account)).user.id;
  const manager = client();
  await manager(account, { action: "login", name: kid.name, password: kid.managePassword });
  const guestIds = (await client()(projects)).projects.map(project => project.id);
  const visible = async () => (await learner(projects)).projects.map(project => project.id);
  assert.deepEqual(await visible(), guestIds);
  await admin(settings, { action: "projects", id, hidden: ["missing"] }, 400, undefined, S);
  await admin(settings, { action: "projects", id, hidden: ["math"] }, 200, undefined, S);
  // Hiding a project hides the projects under it, and scored practice in them stops.
  assert.ok(!(await visible()).some(project => ["math", "addition", "multiplication"].includes(project)));
  await learner(account, { action: "start", subject: "add", mode: 10 }, 403);
  await learner(account, { action: "projects", hidden: [] }, 403);
  await manager(account, { action: "projects", hidden: ["pokemon"] });
  const managed = await manager(account);
  assert.deepEqual(managed.adminHidden, ["math"]);
  assert.deepEqual(managed.selfHidden, ["pokemon"]);
  assert.ok(!(await visible()).includes("pokemon"));
  // The account's own layer cannot undo the global layer.
  await manager(account, { action: "projects", hidden: [] });
  assert.ok(!(await visible()).includes("math"));
  assert.ok((await visible()).includes("pokemon"));
  await admin(settings, { action: "projects", id, hidden: [] }, 200, undefined, S);
  assert.deepEqual(await visible(), guestIds);
  await learner(account, { action: "start", subject: "add", mode: 10 });
  assert.deepEqual((await admin(settings, undefined, 200, undefined, S)).members.find(member => member.id === id).hiddenProjects, []);
});

test("Acting as another account is limited, recorded by ID and audited", async () => {
  const context = setup();
  const { client, env } = context;
  const { admin, adminId } = await firstAdmin(context);
  const learner = await register(client);
  const kidId = (await learner(account)).user.id;
  await admin(account, { action: "actAs", id: adminId, mode: "learn" }, 400);
  await admin(account, { action: "actAs", id: crypto.randomUUID(), mode: "learn" }, 404);
  await admin(account, { action: "actAs", id: kidId, mode: "learn" });
  let data = await admin(account);
  assert.equal(data.user.id, kidId);
  assert.equal(data.user.mode, "learn");
  assert.deepEqual(data.user.acting.mode, "learn");
  assert.equal(data.user.actor.id, adminId);
  assert.deepEqual(data.user.permissions, []);
  await admin(settings, undefined, 403, undefined, S);
  await admin(tokens, undefined, 403, undefined, T);
  await admin(account, { action: "changePassword", which: "learn", current: parent.managePassword, password: "learn-pass-9" }, 403);
  await admin(account, { action: "adjust", requestId: crypto.randomUUID(), label: "代调", amount: 5 }, 403);
  await admin(account, { action: "checkin" });
  const round = await admin(account, { action: "start", subject: "add", mode: 10 });
  age(env);
  await admin(account, { action: "finish", id: round.id, answers: round.questions.map(([a, b]) => a + b) });

  await admin(account, { action: "actAs", id: kidId, mode: "manage" });
  await admin(account, { action: "adjust", requestId: crypto.randomUUID(), label: "代调", amount: 5 });
  const history = await admin(account, undefined, 200, undefined, { path: "/api/account?history" });
  assert.ok(history.entries.every(entry => entry.actor === adminId && entry.actor_name === parent.name));
  // Renaming does not change what was recorded: only IDs are stored.
  env.db.prepare("UPDATE members SET name='改名家长' WHERE id=?").run(adminId);
  assert.equal((await admin(account, undefined, 200, undefined, { path: "/api/account?history" })).entries[0].actor_name, "改名家长");
  await admin(account, { action: "stopActing" });
  data = await admin(account);
  assert.equal(data.user.id, adminId);
  assert.equal(data.user.acting, null);
  await admin(settings, undefined, 200, undefined, S);
  const kidData = await learner(account);
  assert.equal(kidData.user.balance, 2 + 12 + 5);
  const log = env.db.prepare("SELECT actor,subject,action FROM audit_log WHERE subject=? AND action<>'account.register' ORDER BY id").all(kidId);
  assert.deepEqual(log.map(row => row.action), ["act.start", "act.checkin", "act.finish", "act.start", "points.adjust", "act.stop"]);
  assert.ok(log.every(row => row.actor === adminId));

  // Acting ends when it expires or the actor loses the administrator permission.
  await admin(account, { action: "actAs", id: kidId, mode: "learn" });
  env.db.exec("UPDATE member_sessions SET acting_until = 0");
  assert.equal((await admin(account)).user.id, adminId);
});

test("Tokens manage for their account, can be copied, never learn and narrow to current permissions", async () => {
  const context = setup();
  const { client, env } = context;
  const { admin, adminId } = await firstAdmin(context);
  const learner = await register(client);
  const kidId = (await learner(account)).user.id;
  await admin(tokens, { name: "agent", scopes: [] }, 400, undefined, T);
  await admin(tokens, { name: "agent", scopes: ["learn"] }, 400, undefined, T);
  const { token, entry } = await admin(tokens, { name: "agent", scopes: ["manage", "admin"] }, 201, undefined, T);
  assert.match(token, /^suphy_[a-f0-9]{64}$/);
  assert.equal((await admin(tokens, { copy: entry.id }, 200, undefined, T)).token, token);
  assert.equal((await admin(tokens, undefined, 200, undefined, T)).tokens[0].name, "agent");
  assert.ok(!JSON.stringify(env.db.prepare("SELECT * FROM api_tokens").all()).includes(token));

  // A learner's management login can create a manage-only token, but not one with permissions.
  const kidManager = client();
  await kidManager(account, { action: "login", name: kid.name, password: kid.managePassword });
  await kidManager(tokens, { name: "kid agent", scopes: ["manage", "admin"] }, 400, undefined, T);
  const kidToken = (await kidManager(tokens, { name: "kid agent", scopes: ["manage"] }, 201, undefined, T)).token;
  await kidManager(tokens, { copy: entry.id }, 404, undefined, T);
  const kidAgent = client(kidToken);
  await kidAgent(account, { action: "checkin" }, 403);
  await kidAgent(account, { action: "start", subject: "add", mode: 10 }, 403);
  await kidAgent(account, { action: "adjust", requestId: crypto.randomUUID(), label: "Agent 调整", amount: 4 });
  await kidAgent(settings, undefined, 403, undefined, S);
  await kidAgent(tokens, undefined, 403, undefined, T);
  await kidAgent(account, { action: "login", name: kid.name, password: kid.password }, 400);
  const [event] = (await learner(account)).history;
  assert.equal(event.actor, null);
  assert.equal(event.token_name, "kid agent");

  const agent = client(token);
  const described = await agent(maintenance, undefined, 200, undefined, { path: "/api" });
  assert.deepEqual(described.permissions, ["admin"]);
  assert.equal(described.account.id, adminId);
  await agent(settings, { action: "createAccount", ...kid, name: "学习02" }, 201, undefined, S);
  await agent(account, { action: "actAs", id: kidId, mode: "manage" }, 400);
  const acting = client(token, { "X-Suphy-Act-As": kidId });
  await acting(account, { action: "adjust", requestId: crypto.randomUUID(), label: "Agent 代调", amount: 1 });
  await acting(account, { action: "checkin" }, 403);
  await acting(settings, undefined, 403, undefined, S);
  const [adjusted] = (await learner(account)).history;
  assert.equal(adjusted.actor, adminId);
  assert.equal(adjusted.token, entry.id);
  await client(kidToken, { "X-Suphy-Act-As": adminId })(account, undefined, 403);
  const created = env.db.prepare("SELECT actor,token FROM audit_log WHERE action='account.create' AND token IS NOT NULL").get();
  assert.deepEqual({ ...created }, { actor: adminId, token: entry.id });

  // Removing the account's global permission removes it from the token too.
  const second = await admin(settings, { action: "createAccount", ...kid, name: "管理02", permissions: ["admin"] }, 201, undefined, S);
  await admin(settings, { action: "setPermissions", id: adminId, permissions: [] }, 409, undefined, S);
  const otherAdmin = client();
  await otherAdmin(account, { action: "login", name: "管理02", password: kid.managePassword });
  await otherAdmin(settings, { action: "setPermissions", id: adminId, permissions: [] }, 200, undefined, S);
  await agent(settings, { action: "theme", accent: "#112233", primary: null }, 403, undefined, S);
  await agent(account, { action: "adjust", requestId: crypto.randomUUID(), label: "仍可管理本账号", amount: 1 });
  await otherAdmin(settings, { action: "setPermissions", id: adminId, permissions: ["admin"] }, 200, undefined, S);
  assert.ok(second.id);
  // Revoked tokens stop working and can no longer be copied; administrators can revoke any token.
  await admin(settings, { action: "revokeToken", id: (await kidManager(tokens, undefined, 200, undefined, T)).tokens[0].id }, 200, undefined, S);
  await kidAgent(account, undefined, 401);
  await admin(tokens, { id: entry.id }, 200, undefined, { ...T, method: "DELETE" });
  await admin(tokens, { copy: entry.id }, 404, undefined, T);
  await agent(account, undefined, 401);
  await client("suphy_" + "0".repeat(64))(account, undefined, 401);
});

test("Passwords change per mode and sign the account out elsewhere", async () => {
  const { client } = setup();
  const learner = await register(client);
  const other = client();
  await other(account, { action: "login", name: kid.name, password: kid.password });
  await learner(account, { action: "changePassword", which: "manage", current: kid.password, password: "manage-password-3" }, 403);
  await learner(account, { action: "changePassword", which: "learn", current: "wrong", password: "learn-pass-3" }, 403);
  await learner(account, { action: "changePassword", which: "learn", current: kid.password, password: kid.managePassword }, 400);
  await learner(account, { action: "changePassword", which: "learn", current: kid.password, password: "learn-pass-3" });
  assert.equal((await other(account)).user, null);
  assert.equal((await learner(account)).user.mode, "learn");
  const manager = client();
  await manager(account, { action: "login", name: kid.name, password: kid.managePassword });
  await manager(account, { action: "changePassword", which: "manage", current: kid.managePassword, password: "manage-password-4" });
  await manager(account, { action: "changePassword", which: "learn", current: "manage-password-4", password: "learn-pass-4" });
  assert.equal((await manager(account)).user.mode, "manage");
  await client()(account, { action: "login", name: kid.name, password: "learn-pass-4" });
});

test("One check-in per day, server scoring, isolated attempts, streak bonus once, idempotent retries", async () => {
  const { env, client } = setup();
  const student = await register(client);
  await student(account, { action: "checkin" });
  await student(account, { action: "checkin" }, 409);
  const other = await register(client, { ...kid, name: "学习02" });
  env.db.prepare("UPDATE members SET last_day=?,streak=2 WHERE name=?").run(dayAt(-1), kid.name);
  for (const subject of ["add", "multiply"]) {
    const { id, questions } = await student(account, { action: "start", subject, mode: 20, range: "classic", easy: true });
    assert.equal(questions.length, 10);
    age(env);
    const answers = questions.map(([a, b], i) => i === 0 ? null : subject === "add" ? a + b : a * b);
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

test("Guests cannot earn points, invalid rounds do not pay and stale practice expires", async () => {
  const { client, env } = setup();
  await client()(account, { action: "checkin" }, 401);
  const student = await register(client);
  await student(account, { action: "start", subject: "add", mode: 50 }, 400);
  const { id } = await student(account, { action: "start", subject: "multiply", range: "all" });
  await student(account, { action: "finish", id, score: 10 }, 409);
  env.db.exec("UPDATE practice SET expires = 0");
  await student(account, { action: "finish", id, answers: Array(10).fill(0) }, 409);
  assert.equal((await student(account)).user.balance, 0);
});

test("Registration needs both passwords, honours the switch and is rate limited per address", async () => {
  const context = setup();
  const { client } = context;
  const { admin } = await firstAdmin(context);
  const guest = client();
  await guest(account, { action: "register", name: "学习03", password: "learn-pass-3" }, 400);
  await guest(account, { action: "register", ...kid });
  await guest(account, { action: "register", ...kid }, 409);
  for (let i = 0; i < 10; i++) await guest(account, { action: "login", name: kid.name, password: "wrong-pass" }, 401);
  await guest(account, { action: "login", name: kid.name, password: kid.password }, 429);
  await admin(settings, { action: "registration", registration: "no" }, 400, undefined, S);
  await admin(settings, { action: "registration", registration: false }, 200, undefined, S);
  const closed = await client()(account, { action: "register", ...kid, name: "学习04" }, 403);
  assert.match(closed.message, /注册已关闭/);
});

test("Project data is public, edits require global administration, and the tree rejects cycles", async () => {
  const context = setup();
  const { client } = context;
  const { admin: site } = await firstAdmin(context);
  const guest = client();
  const defaults = (await guest(projects)).projects;
  assert.equal(defaults.find(project => project.id === "addition").parent_id, "math");
  const project = { action: "createProject", id: "reading", icon: "project", name_zh: "阅读", name_en: "Reading" };
  await guest(projects, project, 405);
  await guest(settings, project, 401, undefined, S);
  await site(settings, { ...project, icon: "custom-icon" }, 400, undefined, S);
  await site(settings, { ...project, parent_id: "missing" }, 409, undefined, S);
  await site(settings, project, 201, undefined, S);
  await site(settings, project, 409, undefined, S);
  await site(settings, { ...project, id: "story", parent_id: project.id }, 201, undefined, S);
  await site(settings, { ...project, action: "updateProject", parent_id: "story" }, 409, undefined, S);
  await site(settings, { action: "deleteProject", id: "reading" }, 409, undefined, S);
  await site(settings, { ...project, action: "updateProject", description: "绘本与故事", parent_id: "mandarin" }, 200, undefined, S);
  assert.equal((await guest(projects)).projects.find(row => row.id === "reading").parent_id, "mandarin");
  await site(settings, { action: "deleteProject", id: "story" }, 200, undefined, S);
  await site(settings, { action: "deleteProject", id: "reading" }, 200, undefined, S);
  assert.deepEqual((await guest(projects)).projects, defaults);
});

test("Migration 7 clears earlier accounts and tokens and keeps settings and projects", async () => {
  const { env } = setup(6);
  env.db.exec(`INSERT INTO members(id,name,salt,password_hash) VALUES ('${crypto.randomUUID()}','old','s','h')`);
  env.db.exec("UPDATE site_settings SET accent='#778899' WHERE id=1");
  env.db.exec("DELETE FROM projects WHERE id='cube'");
  await ensureSchema(env.SUPHY_DB);
  assert.equal(env.db.prepare("SELECT COUNT(*) n FROM members").get().n, 0);
  assert.equal(env.db.prepare("SELECT accent FROM site_settings").get().accent, "#778899");
  assert.equal(env.db.prepare("SELECT COUNT(*) n FROM projects WHERE id='cube'").get().n, 0);
  assert.equal(env.db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name IN ('api_agent_tokens','member_permissions')").get().n, 0);
});

test("Migration 8 keeps accounts, merges permissions into one global switch and gives each account the rewards", async () => {
  const { env } = setup(7);
  const insert = env.db.prepare(`INSERT INTO members(id,name,learn_salt,learn_hash,manage_salt,manage_hash,permissions)
    VALUES (?,?,'s','h','s','h',?)`);
  const [both, siteOnly] = [crypto.randomUUID(), crypto.randomUUID()];
  insert.run(both, "both", '["admin","site"]');
  insert.run(siteOnly, "site", '["site"]');
  env.db.exec("INSERT INTO rewards(id,title,cost) VALUES ('" + crypto.randomUUID() + "','图书',8)");
  env.db.prepare("INSERT INTO api_tokens(id,member,name,token_hash,suffix,scopes,encrypted) VALUES (?,?,?,?,?,?,'')")
    .run(crypto.randomUUID(), both, "agent", "hash", "abcd", '["site"]');
  await ensureSchema(env.SUPHY_DB);
  const permissions = Object.fromEntries(env.db.prepare("SELECT id,permissions FROM members").all().map(row => [row.id, row.permissions]));
  assert.deepEqual(permissions, { [both]: '["admin"]', [siteOnly]: "[]" });
  assert.equal(env.db.prepare("SELECT scopes FROM api_tokens").get().scopes, '["admin"]');
  const rewards = env.db.prepare("SELECT id,member FROM rewards ORDER BY member").all();
  assert.deepEqual(rewards.map(row => row.member).sort(), [both, siteOnly].sort());
  assert.ok(rewards.every(row => /^[a-f0-9-]{36}$/.test(row.id)));
});
