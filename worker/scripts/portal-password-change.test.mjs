import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const workerUrl = new URL("../src/production-worker.js", import.meta.url);
const worker = await readFile(workerUrl, "utf8");
const start = worker.indexOf("async function changePortalPassword(");
const end = worker.indexOf("\n\nasync function authReg(", start);
assert.ok(start >= 0 && end > start, "password handler must exist");

function harness({ passwordMatches = true } = {}) {
  const calls = [];
  const context = {
    parseBody: async (request) => request.body,
    verifyPw: async (plain, hash, salt) => passwordMatches && plain === "old-password" && hash === "old-hash" && salt === "old-salt",
    hashPw: async (plain) => ({ hash: "new-hash:" + plain, salt: "new-salt" }),
    json: (body, status = 200) => ({ body, status }),
    env: {
      DB: {
        prepare(sql) {
          return {
            bind(...values) {
              calls.push({ sql, values });
              return { run: async () => ({ success: true }) };
            },
          };
        },
      },
    },
  };
  runInNewContext(worker.slice(start, end) + "\nglobalThis.changePortalPassword = changePortalPassword;", context);
  return { change: context.changePortalPassword, calls, env: context.env };
}

const account = {
  id: "portal-account-1",
  organization_id: "org-1",
  customer_id: "customer-1",
  password_hash: "old-hash",
  password_salt: "old-salt",
};

test("rejects missing passwords without touching the database", async () => {
  const h = harness();
  const result = await h.change({ body: {} }, h.env, account);
  assert.equal(result.status, 400);
  assert.equal(h.calls.length, 0);
});

test("rejects a new password shorter than eight characters", async () => {
  const h = harness();
  const result = await h.change({ body: { currentPassword: "old-password", newPassword: "short" } }, h.env, account);
  assert.equal(result.status, 400);
  assert.equal(h.calls.length, 0);
});

test("rejects an incorrect current password without updating credentials", async () => {
  const h = harness({ passwordMatches: false });
  const result = await h.change({ body: { currentPassword: "wrong", newPassword: "new-password-123" } }, h.env, account);
  assert.equal(result.status, 401);
  assert.equal(h.calls.length, 0);
});

test("updates only the authenticated portal account and increments token version", async () => {
  const h = harness();
  const result = await h.change({ body: { currentPassword: "old-password", newPassword: "new-password-123" } }, h.env, account);
  assert.equal(result.status, 200);
  assert.equal(result.body.success, true);
  assert.equal(h.calls.length, 1);
  assert.match(h.calls[0].sql, /token_version=COALESCE\(token_version,0\)\+1/);
  assert.match(h.calls[0].sql, /WHERE id=\? AND organization_id=\?/);
  assert.deepEqual(Array.from(h.calls[0].values), ["new-hash:new-password-123", "new-salt", "portal-account-1", "org-1"]);
});

test("keeps the password endpoint behind the authenticated customer portal handler", () => {
  assert.match(worker, /async function handlePortalApi\(request,env,url,path,m,auth,ip\)/);
  assert.match(worker, /if\(path==='\/api\/portal\/password'&&m==='PUT'\)return await changePortalPassword\(request,env,account\)/);
  assert.match(worker, /Number\(account\.token_version\|\|0\)!==Number\(auth\.tokenVersion\|\|0\)/);
});

console.log("Customer portal password-change tests passed.");
