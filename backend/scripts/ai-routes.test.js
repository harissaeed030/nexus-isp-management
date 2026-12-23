import test from "node:test";
import assert from "node:assert/strict";
import { registerAiRoutes } from "../src/routes/ai.routes.js";
import { permissionFor } from "../src/lib/permissions.js";

function setup({ env = {}, provider = null, db = null } = {}) {
  const handlers = new Map();
  const app = {
    get(path, ...args) { handlers.set("GET " + path, args.at(-1)); },
    post(path, ...args) { handlers.set("POST " + path, args.at(-1)); }
  };
  const fail = (res, status, error) => res.status(status).json({ success: false, error });
  registerAiRoutes(app, { auth: (_req, _res, next) => next?.(), env: {
    aiProvider: "disabled", geminiApiKey: "", geminiModel: "gemini-test",
    nodeEnv: "test", ...env
  }, fail, provider, db });
  return handlers;
}

function response() {
  return {
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

const user = id => ({ id, tenant_id: "tenant-test" });

test("AI status does not expose provider endpoint or credentials", () => {
  const handlers = setup({ env: { aiProvider: "ollama", aiBaseUrl: "https://private.example", aiApiKey: "secret" }, provider: { name: "ollama", model: "test-model" } });
  const res = response();
  handlers.get("GET /api/v1/ai/status")({ user: user("status-user") }, res);
  assert.deepEqual(res.body, { success: true, enabled: true, provider: "ollama", model: "test-model", actionsEnabled: false });
  assert.equal(JSON.stringify(res.body).includes("secret"), false);
  assert.equal(JSON.stringify(res.body).includes("private.example"), false);
});

test("AI chat uses injected server-side provider and maps model role to assistant", async () => {
  let received;
  const provider = { name: "ollama", model: "test-model", async chat(messages, options) {
    received = { messages, options };
    return { answer: "Assalam o alaikum", model: "test-model", provider: "ollama" };
  } };
  const handlers = setup({ provider });
  const res = response();
  const handler = handlers.get("POST /api/v1/ai/chat");
  assert.equal(typeof handler, "function");
  await handler({
    user: user("chat-user-1"),
    body: { messages: [{ role: "user", content: "Salam" }] }
  }, res);
  assert.equal(res.body.answer, "Assalam o alaikum");
  assert.equal(res.body.provider, "ollama");
  assert.equal(received.messages[0].role, "user");
  assert.match(received.options.system, /NEXUS AI/);
});

test("AI chat rejects malformed history before provider call", async () => {
  let called = false;
  const provider = { name: "ollama", async chat() { called = true; return { answer: "no" }; } };
  const handlers = setup({ provider });
  const res = response();
  await handlers.get("POST /api/v1/ai/chat")({
    user: user("chat-user-2"),
    body: { messages: [{ role: "assistant", content: "invalid first role" }] }
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(called, false);
});

test("AI disabled returns 503 without attempting external requests", async () => {
  const handlers = setup();
  const res = response();
  await handlers.get("POST /api/v1/ai/chat")({
    user: user("chat-user-disabled"),
    body: { messages: [{ role: "user", content: "Hello" }] }
  }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.success, false);
});

test("provider failure is sanitized at the route boundary", async () => {
  const provider = { name: "ollama", async chat() { throw new Error("private endpoint token failed"); } };
  const handlers = setup({ provider });
  const res = response();
  await handlers.get("POST /api/v1/ai/chat")({
    user: user("chat-user-error"),
    body: { messages: [{ role: "user", content: "Hello" }] }
  }, res);
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.error.includes("private endpoint token"), false);
});


test("ticket draft reads only a tenant-scoped ticket and never writes or sends it", async () => {
  const calls = [];
  const ticket = { id: "ticket-1", subject: "Internet slow", description: "Connection drops every evening.", priority: "high", status: "open" };
  const db = {
    prepare(sql) {
      calls.push(sql);
      return { get(id, tenantId) {
        calls.push({ id, tenantId });
        return ticket;
      } };
    }
  };
  let prompt;
  const provider = { name: "ollama", model: "test-model", async chat(messages, options) {
    prompt = { messages, options };
    return { answer: "We are sorry you are experiencing this. Could you share when it started?", model: "test-model", provider: "ollama" };
  } };
  const handlers = setup({ provider, db });
  const res = response();
  await handlers.get("POST /api/v1/tickets/:id/ai-draft")({
    user: user("ticket-agent-1"), params: { id: "ticket-1" }
  }, res);

  assert.equal(res.body.success, true);
  assert.equal(res.body.data.ticketId, "ticket-1");
  assert.equal(res.body.sent, false);
  assert.equal(res.body.ticketUpdated, false);
  assert.equal(calls[0].includes("tenant_id=?"), true);
  assert.deepEqual(calls[1], { id: "ticket-1", tenantId: "tenant-test" });
  assert.equal(calls.length, 2);
  assert.match(prompt.messages[0].content, /Connection drops every evening/);
  assert.match(prompt.options.system, /untrusted data/);
  assert.match(prompt.options.system, /Return only a draft reply/);
});

test("ticket draft returns not found when the ticket is outside the authenticated tenant", async () => {
  const db = { prepare(sql) {
    assert.equal(sql.includes("WHERE id=? AND tenant_id=?"), true);
    return { get() { return null; } };
  } };
  let called = false;
  const provider = { async chat() { called = true; return { answer: "Should not run" }; } };
  const handlers = setup({ provider, db });
  const res = response();
  await handlers.get("POST /api/v1/tickets/:id/ai-draft")({
    user: user("ticket-agent-2"), params: { id: "foreign-ticket" }
  }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(called, false);
});

test("ticket draft stays disabled without a configured self-hosted provider", async () => {
  let queried = false;
  const db = { prepare() { queried = true; throw new Error("must not query"); } };
  const handlers = setup({ db });
  const res = response();
  await handlers.get("POST /api/v1/tickets/:id/ai-draft")({
    user: user("ticket-agent-disabled"), params: { id: "ticket-1" }
  }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(queried, false);
});

test("AI ticket draft permission is tickets.read, not ticket management or generic AI access", () => {
  assert.equal(permissionFor("/api/v1/tickets/ticket-1/ai-draft", "POST"), "tickets.read");
  assert.equal(permissionFor("/api/v1/tickets", "POST"), "tickets.manage");
  assert.equal(permissionFor("/api/v1/ai/chat", "POST"), "ai.chat");
});
