import test from "node:test";
import assert from "node:assert/strict";
import { registerAiRoutes } from "../src/routes/ai.routes.js";

function setup({ env = {}, provider = null } = {}) {
  const handlers = new Map();
  const app = {
    get(path, ...args) { handlers.set("GET " + path, args.at(-1)); },
    post(path, ...args) { handlers.set("POST " + path, args.at(-1)); }
  };
  const fail = (res, status, error) => res.status(status).json({ success: false, error });
  registerAiRoutes(app, { auth: (_req, _res, next) => next?.(), env: {
    aiProvider: "disabled", geminiApiKey: "", geminiModel: "gemini-test",
    nodeEnv: "test", ...env
  }, fail, provider });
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
