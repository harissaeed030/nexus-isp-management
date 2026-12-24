import test from "node:test";
import assert from "node:assert/strict";
import { nexusAiChat } from "../src/ai-chat.js";
import { normalizeApiPath } from "../src/production-worker.js";

function makeRequest(messages, headers = {}) {
  return new Request("https://nexus.example/api/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ messages })
  });
}

function makeEnv({ provider = "workers-ai", aiResult, changes = 1 } = {}) {
  const calls = { ai: [], sql: [] };
  return {
    calls,
    env: {
      NEXUS_AI_PROVIDER: provider,
      AI: {
        async run(model, input, options) {
          calls.ai.push({ model, input, options });
          if (aiResult instanceof Error) throw aiResult;
          return aiResult || { response: "Assalam o alaikum. NEXUS AI is ready." };
        }
      },
      DB: {
        prepare(sql) {
          calls.sql.push(sql);
          return { bind(...args) { calls.sql.push(args); return { async run() { return { meta: { changes } }; } }; } };
        }
      }
    }
  };
}

async function payload(response) { return response.json(); }

test("uses only the free-tier Workers AI binding with the bounded system prompt", async () => {
  const { env, calls } = makeEnv();
  const response = await nexusAiChat(makeRequest([{ role: "user", content: "MikroTik kya hai?" }]), env, "org-1", "user-1", "127.0.0.1");
  const body = await payload(response);
  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.provider, "cloudflare-workers-ai");
  assert.equal(body.model, "@cf/google/gemma-4-26b-a4b-it");
  assert.equal(calls.ai.length, 1);
  assert.equal(calls.ai[0].input.messages[0].role, "system");
  assert.match(calls.ai[0].input.messages[0].content, /Roman Urdu and Urdu/);
  assert.equal(calls.ai[0].input.max_tokens, 700);
  assert.deepEqual(calls.ai[0].options, { rejectIfBusy: true });
  assert.match(calls.sql[0], /created_at>=datetime\('now','-1 minute'\)/);
});

test("does not call any AI provider unless Workers AI is explicitly enabled", async () => {
  const { env, calls } = makeEnv({ provider: "disabled" });
  const response = await nexusAiChat(makeRequest([{ role: "user", content: "Hello" }]), env, "org-1", "user-1");
  assert.equal(response.status, 503);
  assert.equal(calls.ai.length, 0);
  assert.equal(calls.sql.length, 0);
});

test("fails closed when the AI binding is missing", async () => {
  const { env, calls } = makeEnv();
  delete env.AI;
  const response = await nexusAiChat(makeRequest([{ role: "user", content: "Hello" }]), env, "org-1", "user-1");
  assert.equal(response.status, 503);
  assert.equal(calls.sql.length, 0);
});

test("rejects invalid history before database reservation or inference", async () => {
  const { env, calls } = makeEnv();
  const response = await nexusAiChat(makeRequest([{ role: "assistant", content: "bad first role" }]), env, "org-1", "user-1");
  assert.equal(response.status, 400);
  assert.equal(calls.ai.length, 0);
  assert.equal(calls.sql.length, 0);
});

test("rejects a request over the content-length limit", async () => {
  const { env, calls } = makeEnv();
  const response = await nexusAiChat(makeRequest([{ role: "user", content: "x" }], { "Content-Length": "17000" }), env, "org-1", "user-1");
  assert.equal(response.status, 413);
  assert.equal(calls.ai.length, 0);
});

test("enforces the atomic per-user rate limit before inference", async () => {
  const { env, calls } = makeEnv({ changes: 0 });
  const response = await nexusAiChat(makeRequest([{ role: "user", content: "Hello" }]), env, "org-1", "user-1");
  assert.equal(response.status, 429);
  assert.equal(calls.ai.length, 0);
});

test("sanitizes Workers AI failures and returns no upstream details", async () => {
  const { env, calls } = makeEnv({ aiResult: new Error("private account id and upstream response body") });
  const response = await nexusAiChat(makeRequest([{ role: "user", content: "Hello" }]), env, "org-1", "user-1");
  const body = await payload(response);
  assert.equal(response.status, 503);
  assert.match(body.error, /daily quota/);
  assert.doesNotMatch(body.error, /private account id|upstream response body/);
  assert.equal(calls.ai.length, 1);
});

test("accepts the OpenAI-compatible response shape returned by Workers AI", async () => {
  const { env } = makeEnv({ aiResult: { choices: [{ message: { content: "Hello from Gemma." } }] } });
  const response = await nexusAiChat(makeRequest([{ role: "user", content: "Hello" }]), env, "org-1", "user-1");
  const body = await payload(response);
  assert.equal(response.status, 200);
  assert.equal(body.answer, "Hello from Gemma.");
});

test("keeps the existing versioned frontend AI route mapped to the hosted Worker route", () => {
  assert.equal(normalizeApiPath("/api/v1/ai/chat"), "/api/ai/chat");
});
