import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, copyFileSync, existsSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, statSync, truncateSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const root = mkdtempSync(join(tmpdir(), "nexus-backup-drill-"));
process.env.SQLITE_PATH = join(root, "live.sqlite");
test.after(() => rmSync(root, { recursive: true, force: true }));
const { createDatabaseBackup, restoreDatabaseBackup, validateDatabaseFile, tableCounts } = await import("../src/lib/database-maintenance.js");
const { db } = await import("../src/config/database.js");
const has = name => db.prepare("SELECT 1 FROM sqlite_master WHERE name=?").get(name);
if (!has("payment_reversals")) db.exec(readFileSync(new URL("../migrations/008_financial_management.sql", import.meta.url), "utf8"));

// Insert a dummy row, filling any other required column with a neutral value.
function insert(table, values) {
  for (const c of db.prepare("PRAGMA table_info(" + table + ")").all())
    if (c.notnull && c.dflt_value === null && !(c.name in values)) values[c.name] = /INT|REAL/i.test(c.type) ? 1 : "x";
  const keys = Object.keys(values);
  db.prepare("INSERT INTO " + table + "(" + keys + ") VALUES(" + keys.map(() => "?") + ")").run(...Object.values(values));
}
const t = { tenant_id: "t1" };
insert("tenants", { id: "t1", slug: "dummy" });
insert("users", { ...t, id: "u1", email: "dummy@example.invalid" });
insert("customers", { ...t, id: "c1" });
insert("packages", { ...t, id: "p1" });
insert("subscriptions", { ...t, id: "s1", customer_id: "c1", package_id: "p1" });
insert("invoices", { ...t, id: "i1", customer_id: "c1", amount_pkr: 1000 });
insert("payments", { ...t, id: "pay1", invoice_id: "i1", amount_pkr: 700, method: "cash" });
insert("payment_reversals", { ...t, id: "r1", payment_id: "pay1", amount_pkr: 100, created_by: "u1" });

const source = process.env.SQLITE_PATH;
const backup = join(root, "backup.sqlite");
createDatabaseBackup(source, backup);
const balance = file => {
  const d = new DatabaseSync(file, { readOnly: true });
  try { return d.prepare("SELECT c.id customer,i.id invoice,p.id payment,r.amount_pkr refunded,i.amount_pkr-p.amount_pkr+r.amount_pkr due FROM customers c JOIN invoices i ON i.customer_id=c.id JOIN payments p ON p.invoice_id=i.id JOIN payment_reversals r ON r.payment_id=p.id").all().map(row => ({ ...row })); }
  finally { d.close(); }
};
const counts = file => { const d = new DatabaseSync(file, { readOnly: true }); try { return tableCounts(d); } finally { d.close(); } };
const copy = name => { const file = join(root, name); copyFileSync(backup, file); copyFileSync(backup + ".manifest.json", file + ".manifest.json"); return file; };

test("restoring into a new database keeps records and relationships and leaves the source alone", () => {
  const before = readFileSync(backup);
  const target = join(root, "restored.sqlite");
  restoreDatabaseBackup({ databasePath: target, backupPath: backup });
  assert.deepEqual(counts(target), counts(source));
  assert.deepEqual(balance(target), [{ customer: "c1", invoice: "i1", payment: "pay1", refunded: 100, due: 400 }]);
  assert.deepEqual(readFileSync(backup), before);
  assert.equal(balance(source).length, 1);
});
test("corrupted and truncated backups are rejected without touching the target", () => {
  const target = join(root, "keep.sqlite");
  restoreDatabaseBackup({ databasePath: target, backupPath: backup });
  const before = readFileSync(target);
  const corrupt = copy("corrupt.sqlite");
  const fd = openSync(corrupt, "r+"); writeSync(fd, Buffer.alloc(512, 0xff), 0, 512, 4096); closeSync(fd);
  const short = copy("short.sqlite"); truncateSync(short, Math.floor(statSync(short).size / 2));
  for (const bad of [corrupt, short]) assert.throws(() => restoreDatabaseBackup({ databasePath: target, backupPath: bad }));
  assert.deepEqual(readFileSync(target), before);
});
test("a structurally valid backup with missing rows is detected", () => {
  const partial = copy("partial.sqlite");
  const d = new DatabaseSync(partial); for (const { name } of d.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all()) d.exec("DROP TRIGGER " + name); d.exec("DELETE FROM payment_reversals"); d.close();
  assert.throws(() => validateDatabaseFile(partial), /manifest/);
});
test("a damaged live database can still be restored and is preserved", () => {
  const broken = join(root, "broken.sqlite");
  const f = openSync(broken, "w"); writeSync(f, "this is not a database ".repeat(500)); closeSync(f);
  const original = readFileSync(broken);
  const result = restoreDatabaseBackup({ databasePath: broken, backupPath: backup });
  assert.deepEqual(readFileSync(result.safetyCopy), original);
  assert.equal(balance(broken)[0].due, 400);
});
test("the scheduled job verifies, applies retention and reports failure", () => {
  const dir = join(root, "scheduled");
  const script = fileURLToPath(new URL("./db-scheduled-backup.js", import.meta.url));
  const env = { ...process.env, BACKUP_DIR: dir, BACKUP_RETENTION: "2", BACKUP_ALERT_WEBHOOK: "" };
  for (let i = 0; i < 3; i++) execFileSync(process.execPath, [script], { env, stdio: "pipe" });
  assert.equal(readdirSync(dir).filter(n => n.endsWith(".sqlite")).length, 2);
  const failed = spawnSync(process.execPath, [script], { env: { ...env, SQLITE_PATH: join(root, "absent.sqlite") }, stdio: "pipe" });
  assert.equal(failed.status, 1);
  assert.equal(JSON.parse(readFileSync(join(dir, "last-status.json"), "utf8")).ok, false);
  assert.equal(existsSync(join(root, "absent.sqlite")), false);
});
