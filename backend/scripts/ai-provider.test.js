import test from "node:test";
import assert from "node:assert/strict";
import { createOllamaProvider } from "../src/services/ai/ollama-provider.js";
import { createAiProvider } from "../src/services/ai/index.js";

function mockFetch(handler) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    return handler(url, options, calls);
  };
  return { fetchImpl, calls };
}

test("Ollama chat sends non-streaming server-side request and returns answer", async () => {
  const mock = mockFetch(async () => ({ ok: true, json: async () => ({ model: "gemma3:4b", message: { content: "Hello" } }) }));
  const provider = createOllamaProvider({ fetchImpl: mock.fetchImpl, model: "gemma3:4b" });
  const result = await provider.chat([{ role: "user", content: "Hi" }], { system: "Be concise" });
  assert.deepEqual(result, { answer: "Hello", model: "gemma3:4b", provider: "ollama" });
  assert.equal(mock.calls[0].url, "http://127.0.0.1:11434/api/chat");
  assert.equal(mock.calls[0].body.stream, false);
  assert.equal(mock.calls[0].body.messages[0].role, "system");
});

test("Ollama embeddings validates and returns vectors", async () => {
  const mock = mockFetch(async () => ({ ok: true, json: async () => ({ embeddings: [[0.1, 0.2], [0.3, 0.4]] }) }));
  const provider = createOllamaProvider({ fetchImpl: mock.fetchImpl });
  assert.deepEqual(await provider.embed(["one", "two"]), [[0.1, 0.2], [0.3, 0.4]]);
  assert.equal(mock.calls[0].url, "http://127.0.0.1:11434/api/embed");
});

test("rejects malformed chat history and oversized messages before network call", async () => {
  const mock = mockFetch(async () => ({ ok: true, json: async () => ({}) }));
  const provider = createOllamaProvider({ fetchImpl: mock.fetchImpl });
  await assert.rejects(provider.chat([{ role: "assistant", content: "no user" }]), /alternate roles/);
  await assert.rejects(provider.chat([{ role: "user", content: "x".repeat(3001) }]), /alternate roles/);
  assert.equal(mock.calls.length, 0);
});

test("requires HTTPS for non-loopback production endpoints", () => {
  assert.throws(() => createOllamaProvider({ baseUrl: "http://ai.example.com", production: true }), /HTTPS/);
  assert.throws(() => createOllamaProvider({ baseUrl: "https://user:pass@example.com" }), /without credentials/);
});

test("provider factory supports disabled and Ollama modes", () => {
  assert.equal(createAiProvider({ provider: "disabled" }), null);
  assert.equal(createAiProvider({ provider: "ollama" }).name, "ollama");
  assert.throws(() => createAiProvider({ provider: "unknown" }), /Unsupported/);
});

test("provider surfaces safe provider errors without leaking response bodies", async () => {
  const mock = mockFetch(async () => ({ ok: false, status: 500, json: async () => ({ error: "private upstream detail" }) }));
  const provider = createOllamaProvider({ fetchImpl: mock.fetchImpl });
  await assert.rejects(provider.chat([{ role: "user", content: "Hi" }]), error => {
    assert.equal(error.message, "AI provider request failed.");
    assert.equal(error.message.includes("private upstream"), false);
    return true;
  });
});
