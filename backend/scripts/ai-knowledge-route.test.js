import test from "node:test";
import assert from "node:assert/strict";
import { registerAiRoutes } from "../src/routes/ai.routes.js";
import { permissionFor } from "../src/lib/permissions.js";

function setup({ provider = null, knowledgeBase } = {}) {
  const handlers = new Map();
  const app = {
    get(path, ...args) { handlers.set("GET " + path, args.at(-1)); },
    post(path, ...args) { handlers.set("POST " + path, args.at(-1)); }
  };
  const fail = (res, status, error) => res.status(status).json({ success: false, error });
  registerAiRoutes(app, {
    auth: (_req, _res, next) => next?.(),
    env: { aiProvider: "disabled", geminiApiKey: "", geminiModel: "gemini-test", nodeEnv: "test" },
    fail,
    provider,
    knowledgeBase
  });
  return handlers;
}

function response() {
  return {
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

const user = { id: "knowledge-user", tenant_id: "tenant-knowledge" };

test("documentation answer uses bounded curated excerpts and returns source references", async () => {
  let received;
  const provider = {
    name: "ollama", model: "test-model",
    async chat(messages, options) {
      received = { messages, options };
      return { answer: "RouterOS API-SSL should stay on the trusted LAN [docs/MIKROTIK-ROUTEROS-CONNECTOR.md].", provider: "ollama", model: "test-model" };
    }
  };
  const knowledgeBase = {
    search(question, options) {
      assert.equal(question, "How should RouterOS API-SSL be exposed?");
      assert.equal(options.limit, 4);
      return [{
        title: "MikroTik RouterOS connector",
        path: "docs/MIKROTIK-ROUTEROS-CONNECTOR.md",
        section: "Required topology",
        excerpt: "Keep RouterOS API-SSL on a trusted LAN. Never expose it to the public internet."
      }];
    }
  };
  const handlers = setup({ provider, knowledgeBase });
  const res = response();
  await handlers.get("POST /api/v1/ai/knowledge")({
    user, body: { question: "How should RouterOS API-SSL be exposed?" }
  }, res);
  assert.equal(res.body.success, true);
  assert.equal(res.body.sources[0].path, "docs/MIKROTIK-ROUTEROS-CONNECTOR.md");
  assert.match(received.messages[0].content, /trusted LAN/);
  assert.match(received.options.system, /Answer only from the supplied approved repository excerpts/);
  assert.match(received.options.system, /Never claim to have checked live customers/);
});

test("knowledge route rejects oversized or missing questions before provider use", async () => {
  let called = false;
  const provider = { async chat() { called = true; return { answer: "no" }; } };
  const handlers = setup({ provider, knowledgeBase: { search: () => [] } });
  for (const question of ["", "x".repeat(1001)]) {
    const res = response();
    await handlers.get("POST /api/v1/ai/knowledge")({ user, body: { question } }, res);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(called, false);
});

test("knowledge route stays disabled without the self-hosted provider", async () => {
  let searched = false;
  const handlers = setup({ knowledgeBase: { search() { searched = true; return []; } } });
  const res = response();
  await handlers.get("POST /api/v1/ai/knowledge")({ user, body: { question: "RouterOS" } }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(searched, false);
});

test("no-match response does not hallucinate by calling the model", async () => {
  let called = false;
  const provider = { name: "ollama", async chat() { called = true; return { answer: "unsupported" }; } };
  const handlers = setup({ provider, knowledgeBase: { search: () => [] } });
  const res = response();
  await handlers.get("POST /api/v1/ai/knowledge")({ user, body: { question: "unknown feature" } }, res);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.sources, []);
  assert.equal(called, false);
});

test("knowledge endpoint requires the existing AI chat permission", () => {
  assert.equal(permissionFor("/api/v1/ai/knowledge", "POST"), "ai.chat");
});
