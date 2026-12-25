import { DatabaseSync } from "node:sqlite";
import { chmodSync, copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";

const quoteSql = value => "'" + String(value).replaceAll("'", "''") + "'";
const stamp = () => new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");

export function validateDatabaseFile(filePath) {
  const file = resolve(filePath);
  if (!existsSync(file)) throw new Error("Database file does not exist.");
  const check = new DatabaseSync(file);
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

  const temporary = database + ".restore-" + stamp() + ".tmp";
  const replaced = database + ".replaced-" + stamp();
  let safetyCopy = null;
  let movedLive = false;
  let installed = false;
  const movedSidecars = [];
  const sidecars = ["-wal", "-shm"];

  // Validate the restore candidate before changing any live database files.
  try {
    copyFileSync(backup, temporary);
    chmodSync(temporary, 0o600);
    validateDatabaseFile(temporary);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }

  if (existsSync(database)) {
    try {
      const active = new DatabaseSync(database);
      try {
        active.exec("PRAGMA busy_timeout=10000");
        const checkpoint = active.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get();
        if (checkpoint?.busy) throw new Error("Database is in use. Stop the server and retry.");
      } finally {
        active.close();
      }
      // Keep a validated SQLite safety backup before replacing a healthy database.
      safetyCopy = createDatabaseBackup(database, database + ".pre-restore-" + stamp() + ".sqlite");
    } catch (error) {
      const code = Number(error?.errcode) & 255;
      const damaged = [11, 26].includes(code) ||
        /database disk image is malformed|file is not a database|integrity_check|foreign_key_check|missing required tables/i.test(String(error?.message || ""));
      if (!damaged) {
        rmSync(temporary, { force: true });
        throw error;
      }
      // A corrupt live database cannot be opened for VACUUM INTO. Preserve its raw
      // bytes and any WAL/SHM sidecars before attempting recovery from the backup.
      safetyCopy = database + ".damaged-" + stamp();
      try {
        copyFileSync(database, safetyCopy);
        for (const suffix of sidecars) {
          if (existsSync(database + suffix)) copyFileSync(database + suffix, safetyCopy + suffix);
        }
      } catch (copyError) {
        rmSync(temporary, { force: true });
        throw new Error("Could not preserve the damaged database before restore: " + copyError.message, { cause: error });
      }
    }
  }

  try {
    if (existsSync(database)) {
      renameSync(database, replaced);
      movedLive = true;
    }
    for (const suffix of sidecars) {
      if (existsSync(database + suffix)) {
        renameSync(database + suffix, replaced + suffix);
        movedSidecars.push(suffix);
      }
    }
    renameSync(temporary, database);
    installed = true;
    chmodSync(database, 0o600);
    validateDatabaseFile(database);
    return { restored: database, safetyCopy, replacedDatabase: movedLive ? replaced : null };
  } catch (error) {
    // Roll back the swap if the final file cannot be installed or validated.
    if (installed) {
      rmSync(database, { force: true });
      for (const suffix of sidecars) rmSync(database + suffix, { force: true });
    }
    try {
      if (movedLive && existsSync(replaced)) renameSync(replaced, database);
      for (const suffix of movedSidecars) {
        if (existsSync(replaced + suffix)) renameSync(replaced + suffix, database + suffix);
      }
    } catch (rollbackError) {
      throw new Error("Restore failed and automatic rollback also failed. Original database files remain at " + replaced + ": " + rollbackError.message, { cause: error });
    }
    throw error;
  } finally {
    rmSync(temporary, { force: true });
  }
}
