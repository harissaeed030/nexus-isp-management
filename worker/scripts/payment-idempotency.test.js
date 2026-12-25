import test from "node:test";
import assert from "node:assert/strict";
import { readPaymentIdempotencyKey, hashPaymentIdempotencyKey, publicPayment } from "../src/payment-idempotency.js";

test("reads a bounded idempotency key from the standard request header", () => {
  const request = new Request("https://nexus.example/api/payments", {
    headers: { "Idempotency-Key": "payment-2026-0001" }
  });
  assert.deepEqual(readPaymentIdempotencyKey(request, {}), {
    key: "payment-2026-0001",
    error: null
  });
});

test("supports body fallback for legacy clients and prefers the header", () => {
  const request = new Request("https://nexus.example/api/payments", {
    headers: { "Idempotency-Key": "header-key" }
  });
  assert.equal(readPaymentIdempotencyKey(request, { idempotency_key: "body-key" }).key, "header-key");
  assert.equal(readPaymentIdempotencyKey(new Request("https://nexus.example"), { idempotencyKey: "body-key" }).key, "body-key");
});

test("rejects malformed, oversized and non-string idempotency keys", () => {
  assert.match(readPaymentIdempotencyKey(new Request("https://nexus.example"), { idempotency_key: "bad key" }).error, /1–120/);
  assert.match(readPaymentIdempotencyKey(new Request("https://nexus.example"), { idempotency_key: "x".repeat(121) }).error, /1–120/);
  assert.match(readPaymentIdempotencyKey(new Request("https://nexus.example"), { idempotency_key: 123 }).error, /string/);
  assert.equal(readPaymentIdempotencyKey(new Request("https://nexus.example"), {}).error, null);
});

test("hashes idempotency keys deterministically without storing the raw key", async () => {
  const first = await hashPaymentIdempotencyKey("same-request-key");
  const second = await hashPaymentIdempotencyKey("same-request-key");
  assert.equal(first, second);
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, "same-request-key");
  assert.notEqual(first, await hashPaymentIdempotencyKey("different-request-key"));
});

test("does not expose internal idempotency hashes in payment API objects", () => {
  assert.deepEqual(publicPayment({
    id: "payment-1",
    amount: 1000,
    idempotency_key_hash: "private-digest"
  }), { id: "payment-1", amount: 1000 });
  assert.equal(publicPayment(null), null);
});
