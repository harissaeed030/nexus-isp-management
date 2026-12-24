import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { nexusOpenAIChat } from "../src/production-worker.js";

function setup(limits) {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE audit_log(id TEXT PRIMARY KEY,organization_id TEXT,user_id TEXT,action TEXT,detail TEXT,ip_address TEXT,created_at TEXT DEFAULT(datetime('now')))");
  const DB = { prepare: sql => ({ bind: (...args) => ({ run: async () => ({ meta: { changes: db.prepare(sql).run(...args).changes } }) }) }) };
  return { db, env: { DB, OPENAI_API_KEY: "test-placeholder", ...limits } };
}
const ask = (env, org = "o1") => nexusOpenAIChat(new Request("https://x.invalid", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "hi" }] }) }), env, org, "u-" + org, "127.0.0.1");

test("daily and monthly caps stop OpenAI calls across organizations", async t => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => { calls++; return Response.json({ output_text: "ok", usage: { input_tokens: 12, output_tokens: 3 } }); });
  for (const limits of [{ AI_DAILY_LIMIT: "2" }, { AI_MONTHLY_LIMIT: "2" }, { AI_DAILY_LIMIT: "0" }]) {
    calls = 0;
    const { env, db } = setup(limits);
    const statuses = [];
    for (const org of ["a", "b", "c"]) statuses.push((await ask(env, org)).status);
    const allowed = limits.AI_DAILY_LIMIT === "0" ? 0 : 2;
    assert.equal(calls, allowed);
    assert.deepEqual(statuses, allowed ? [200, 200, 429] : [429, 429, 429]);
    if (allowed) assert.match(db.prepare("SELECT detail FROM audit_log LIMIT 1").get().detail, /input_tokens:12 output_tokens:3/);
  }
});
