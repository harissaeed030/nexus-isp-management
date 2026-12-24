import { DatabaseSync } from "node:sqlite";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";

const quoteSql = value => "'" + String(value).replaceAll("'", "''") + "'";
const manifestPath = file => file + ".manifest.json";
const sha256 = file => createHash("sha256").update(readFileSync(file)).digest("hex");
export function tableCounts(db) {
  const names = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  return Object.fromEntries(names.map(({ name }) => [name, db.prepare('SELECT COUNT(*) n FROM "' + name.replaceAll('"', '""') + '"').get().n]));
}
const stamp = () => new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");

export function validateDatabaseFile(filePath) {
  const file = resolve(filePath);
  if (!existsSync(file)) throw new Error("Database file does not exist.");
  // A manifest, when present, proves the file is the complete one that was written.
  const manifest = existsSync(manifestPath(file)) ? JSON.parse(readFileSync(manifestPath(file), "utf8")) : null;
  if (manifest && manifest.sha256 !== sha256(file)) throw new Error("Backup checksum does not match its manifest.");
  const check = new DatabaseSync(file, { readOnly: true });
  try {
    check.exec("PRAGMA foreign_keys=ON");
    const integrity = check.prepare("PRAGMA integrity_check").all();
    if (integrity.length !== 1 || integrity[0].integrity_check !== "ok") {
      throw new Error("SQLite integrity_check failed.");
    }
    const violations = check.prepare("PRAGMA foreign_key_check").all();
    if (violations.length) throw new Error("SQLite foreign_key_check found violations.");
    const required = ["tenants","users","sessions","customers","packages","subscriptions","invoices","payments","support_tickets","audit_logs"];
    const tables = new Set(check.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row => row.name));
    const missing = required.filter(name => !tables.has(name));
    if (missing.length) throw new Error("Backup is missing required tables: " + missing.join(", "));
    if (manifest) {
      const counts = tableCounts(check);
      const wrong = Object.keys(manifest.tables).filter(name => counts[name] !== manifest.tables[name]);
      if (wrong.length) throw new Error("Backup row counts do not match its manifest: " + wrong.join(", "));
    }
    return { valid: true, integrity: "ok", foreignKeyViolations: 0 };
  } finally {
    check.close();
  }
}

export function createDatabaseBackup(sourcePath, destinationPath) {
  const source = resolve(sourcePath);
  const destination = resolve(destinationPath);
  if (source === destination) throw new Error("Backup destination must differ from the live database.");
  if (!existsSync(source)) throw new Error("Live database file does not exist.");
  if (existsSync(destination)) throw new Error("Backup destination already exists; refusing to overwrite it.");
  mkdirSync(dirname(destination), { recursive: true });
  const db = new DatabaseSync(source);
  const previousUmask = process.umask(0o077);
  try {
    db.exec("PRAGMA busy_timeout=10000");
    db.exec("VACUUM INTO " + quoteSql(destination));
  } finally {
    process.umask(previousUmask);
    db.close();
  }
  try {
    chmodSync(destination, 0o600);
    validateDatabaseFile(destination);
    const copy = new DatabaseSync(destination, { readOnly: true });
    try {
      writeFileSync(manifestPath(destination), JSON.stringify({ createdAt: new Date().toISOString(), sha256: sha256(destination), tables: tableCounts(copy) }, null, 2), { mode: 0o600, flag: "wx" });
    } finally { copy.close(); }
    return destination;
  } catch (error) {
    rmSync(destination, { force: true });
    throw error;
  }
}

export function restoreDatabaseBackup({ databasePath, backupPath }) {
  const database = resolve(databasePath);
  const backup = resolve(backupPath);
  if (database === backup) throw new Error("Restore source must differ from the live database.");
  validateDatabaseFile(backup);
  mkdirSync(dirname(database), { recursive: true });

  let safetyCopy = null;
  if (existsSync(database)) {
    try {
      const active = new DatabaseSync(database);
      try {
        active.exec("PRAGMA busy_timeout=10000");
        if (active.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get().busy) throw new Error("Database is in use. Stop the server and retry.");
      } finally { active.close(); }
      safetyCopy = createDatabaseBackup(database, database + ".pre-restore-" + stamp() + ".sqlite");
    } catch (error) {
      // 11 = SQLITE_CORRUPT, 26 = SQLITE_NOTADB. A damaged live database must still be restorable.
      const damaged = [11, 26].includes(error.errcode & 255) || /integrity_check|foreign_key_check|missing required tables/.test(error.message);
      if (!damaged) throw error;
      safetyCopy = database + ".damaged-" + stamp();
      for (const suffix of ["", "-wal", "-shm"]) if (existsSync(database + suffix)) copyFileSync(database + suffix, safetyCopy + suffix);
    }
    rmSync(database + "-wal", { force: true });
    rmSync(database + "-shm", { force: true });
  }

  const temporary = database + ".restore-" + stamp() + ".tmp";
  try {
    copyFileSync(backup, temporary);
    chmodSync(temporary, 0o600);
    validateDatabaseFile(temporary);
    if (existsSync(database)) renameSync(database, database + ".replaced-" + stamp());
    renameSync(temporary, database);
    validateDatabaseFile(database);
    return { restored: database, safetyCopy };
  } catch (error) {
    rmSync(temporary, { force: true });
    if (safetyCopy && !existsSync(database)) copyFileSync(safetyCopy, database);
    throw error;
  }
}
