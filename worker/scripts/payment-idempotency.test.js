import test from "node:test";
import assert from "node:assert/strict";
import { readPaymentIdempotencyKey, hashPaymentIdempotencyKey, publicPayment } from "../src/payment-idempotency.js";
import { readFileSync } from "node:fs";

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

import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";

test("D1 migration preserves existing payments and enforces tenant-scoped unique idempotency hashes", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE payments(id TEXT PRIMARY KEY, organization_id TEXT NOT NULL)");
    db.exec("INSERT INTO payments(id, organization_id) VALUES('legacy-1', 'org-1')");
    const migration = readFileSync(new URL("../../cloudflare/d1/migrations/0027_payment_idempotency.sql", import.meta.url), "utf8");
    db.exec(migration);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM payments").get().count, 1);
    assert.equal(db.prepare("SELECT idempotency_key_hash FROM payments WHERE id='legacy-1'").get().idempotency_key_hash, null);
    db.prepare("INSERT INTO payments(id, organization_id, idempotency_key_hash) VALUES(?,?,?)").run("p1", "org-1", "digest-a");
    assert.throws(() => db.prepare("INSERT INTO payments(id, organization_id, idempotency_key_hash) VALUES(?,?,?)").run("p2", "org-1", "digest-a"), /UNIQUE/);
    db.prepare("INSERT INTO payments(id, organization_id, idempotency_key_hash) VALUES(?,?,?)").run("p3", "org-2", "digest-a");
    db.prepare("INSERT INTO payments(id, organization_id) VALUES(?,?)").run("legacy-2", "org-1");
    db.close();
  } catch (error) {
    db.close();
    throw error;
  }
});

test("both Worker entrypoints persist idempotency digests and redact them from payment responses", async () => {
  const [staging, production] = await Promise.all([
    readFile(new URL("../src/index.js", import.meta.url), "utf8"),
    readFile(new URL("../src/production-worker.js", import.meta.url), "utf8")
  ]);
  for (const source of [staging, production]) {
    assert.match(source, /readPaymentIdempotencyKey/);
    assert.match(source, /idempotency_key_hash/);
    assert.match(source, /idempotent:true/);
    assert.match(source, /publicPayment\(row\)/);
    assert.match(source, /payments:\(payments\.results\|\|\[\]\)\.map\(publicPayment\)/);
  }
});
