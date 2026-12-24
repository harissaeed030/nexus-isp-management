// Run from cron: create a backup, prove it restores, then apply retention.
import { mkdtempSync, readdirSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { env } from "../src/config/env.js";
import { createDatabaseBackup, restoreDatabaseBackup } from "../src/lib/database-maintenance.js";

const dir = resolve(process.env.BACKUP_DIR || "./backups");
const keep = Math.max(1, Number.parseInt(process.env.BACKUP_RETENTION || "14", 10) || 14);
const status = result => writeFileSync(join(dir, "last-status.json"), JSON.stringify({ at: new Date().toISOString(), ...result }));
let scratch;
try {
  mkdirSync(dir, { recursive: true });
  const file = createDatabaseBackup(resolve(env.databasePath), join(dir, "scheduled-" + new Date().toISOString().replaceAll(":", "-") + ".sqlite"));
  scratch = mkdtempSync(join(tmpdir(), "nexus-drill-"));
  restoreDatabaseBackup({ databasePath: join(scratch, "restored.sqlite"), backupPath: file });
  // Only our own scheduled files are pruned, and only after the new one is verified.
  const old = readdirSync(dir).filter(name => /^scheduled-.*\.sqlite$/.test(name)).sort().slice(0, -keep);
  for (const name of old) { rmSync(join(dir, name)); rmSync(join(dir, name + ".manifest.json"), { force: true }); }
  status({ ok: true, file });
  console.log("Verified backup:", file);
} catch (error) {
  console.error("SCHEDULED BACKUP FAILED:", error.message);
  try { status({ ok: false, error: error.message }); } catch {}
  if (process.env.BACKUP_ALERT_WEBHOOK) await fetch(process.env.BACKUP_ALERT_WEBHOOK, { method: "POST", body: "NEXUS backup failed", signal: AbortSignal.timeout(10000) }).catch(() => console.error("Alert delivery failed."));
  process.exitCode = 1;
} finally {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
}
