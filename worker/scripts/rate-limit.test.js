import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { reserveRateLimit, releaseRateLimitReservation } from "../src/rate-limit.js";

class Statement {
  constructor(db, sql) { this.db = db; this.sql = sql; this.values = []; }
  bind(...values) { this.values = values; return this; }
}
class D1Fixture {
  constructor() {
    this.sqlite = new DatabaseSync(":memory:");
    this.sqlite.exec(`
      CREATE TABLE login_attempts(
        id TEXT PRIMARY KEY, ip_address TEXT NOT NULL, email TEXT NOT NULL,
        attempted_at TEXT NOT NULL DEFAULT(datetime('now'))
      );
    `);
    this.queue = Promise.resolve();
  }
  prepare(sql) { return new Statement(this, sql); }
  async batch(statements) {
    // Serialize fixture batches like D1's transactional batch behavior.
    const run = async () => {
      this.sqlite.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map(statement => {
          const query = this.sqlite.prepare(statement.sql);
          if (/^\\s*SELECT/i.test(statement.sql)) return { success: true, results: query.all(...statement.values) };
          const result = query.run(...statement.values);
          return { success: true, meta: { changes: Number(result.changes || 0) } };
        });
        this.sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        this.sqlite.exec("ROLLBACK");
        throw error;
      }
    };
    const pending = this.queue.then(run, run);
    this.queue = pending.then(() => undefined, () => undefined);
    return pending;
  }
  close() { this.sqlite.close(); }
}

test("atomic reservations enforce both IP and identity thresholds under concurrency", async () => {
  const db = new D1Fixture();
  try {
    const results = await Promise.all(Array.from({ length: 40 }, () =>
      reserveRateLimit(db, { ip: "203.0.113.10", key: "owner@example.test", namespace: "login", ipLimit: 30, keyLimit: 10 })
    ));
    assert.equal(results.filter(result => result.allowed).length, 10);
    assert.equal(results.filter(result => !result.allowed).length, 30);
    assert.ok(results.filter(result => !result.allowed).every(result => result.id === null));
    assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM login_attempts").get().n, 10);
  } finally { db.close(); }
});

test("rate-limit namespaces isolate registration, login and password-reset traffic", async () => {
  const db = new D1Fixture();
  try {
    for (let i = 0; i < 10; i++) {
      const result = await reserveRateLimit(db, { ip: "203.0.113.20", key: "same@example.test", namespace: "login", ipLimit: 30, keyLimit: 10 });
      assert.equal(result.allowed, true);
    }
    const registration = await reserveRateLimit(db, { ip: "203.0.113.20", key: "same@example.test", namespace: "register", ipLimit: 10, keyLimit: 3, ipWindowMinutes: 60, keyWindowMinutes: 1440 });
    const reset = await reserveRateLimit(db, { ip: "203.0.113.20", key: "same@example.test", namespace: "password-reset", ipLimit: 30, keyLimit: 10 });
    assert.equal(registration.allowed, true);
    assert.equal(reset.allowed, true);
  } finally { db.close(); }
});

test("successful authentication releases only its own reservation", async () => {
  const db = new D1Fixture();
  try {
    const first = await reserveRateLimit(db, { ip: "203.0.113.30", key: "owner@example.test", namespace: "login" });
    const second = await reserveRateLimit(db, { ip: "203.0.113.30", key: "owner@example.test", namespace: "login" });
    await releaseRateLimitReservation(db, first.id);
    assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM login_attempts").get().n, 1);
    assert.equal(db.sqlite.prepare("SELECT id FROM login_attempts").get().id, second.id);
  } finally { db.close(); }
});

test("registration limits are stricter and use a separate namespace", async () => {
  const db = new D1Fixture();
  try {
    const attempts = await Promise.all(Array.from({ length: 6 }, () =>
      reserveRateLimit(db, { ip: "203.0.113.40", key: "new@example.test", namespace: "register", ipLimit: 10, keyLimit: 3, ipWindowMinutes: 60, keyWindowMinutes: 1440 })
    ));
    assert.equal(attempts.filter(result => result.allowed).length, 3);
    assert.equal(attempts.filter(result => !result.allowed).length, 3);
    assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM login_attempts").get().n, 3);
  } finally { db.close(); }
});
