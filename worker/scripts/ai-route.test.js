import test from "node:test";
import assert from "node:assert/strict";
import { nexusOpenAIChat } from "../src/production-worker.js";

test("the AI handler is module-level, so the request router can reach it", async () => {
  assert.equal((await nexusOpenAIChat(new Request("https://x.invalid"), {}, "o", "u", "ip")).status, 503);
});
