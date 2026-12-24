#!/usr/bin/env python3
"""Export a D1 database, prove the export imports into an empty LOCAL database, then apply retention.
Run from cron on your own machine. Reads the hosted database unless --local; never writes to it.
Usage: d1-backup.py --database nexus-saas-db --config worker/wrangler.production.toml --out ~/nexus-d1-backups"""
import argparse, datetime, hashlib, json, os, pathlib, re, subprocess, sys, tempfile, urllib.request

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[1]

def wrangler(cwd, *args):
    r = subprocess.run(["npx", "-y", "wrangler@4.40.0", "d1", *args], cwd=cwd, capture_output=True, text=True, timeout=600)
    if r.returncode:
        raise RuntimeError("wrangler d1 %s failed: %s" % (args[0], (r.stderr or r.stdout)[-600:]))
    return r.stdout

def verify(export, scratch):
    """Import the reordered export into a throwaway local database."""
    scratch = pathlib.Path(scratch)
    (scratch / "wrangler.toml").write_text('name="verify"\ncompatibility_date="2026-11-12"\n[[d1_databases]]\nbinding="DB"\ndatabase_name="verify"\ndatabase_id="00000000-0000-0000-0000-000000000000"\n')
    subprocess.run([sys.executable, str(HERE / "d1-reorder-dump.py"), str(export), str(scratch / "restore.sql")], check=True, capture_output=True)
    wrangler(scratch, "execute", "verify", "--local", "--file", "restore.sql")
    def query(sql):
        return json.loads(wrangler(scratch, "execute", "verify", "--local", "--json", "--command", sql))[0]["results"]
    if query("PRAGMA foreign_key_check"):
        raise RuntimeError("foreign key violations in restored copy")
    names = {r["name"] for r in query("SELECT name FROM sqlite_master WHERE type='table'")}
    missing = {"organizations", "users", "customers", "invoices", "payments"} - names
    if missing:
        raise RuntimeError("export is missing tables: " + ", ".join(sorted(missing)))

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--database", required=True)
    p.add_argument("--config", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--keep", type=int, default=14)
    p.add_argument("--local", action="store_true", help="export a local database (for tests)")
    a = p.parse_args()
    out = pathlib.Path(a.out).expanduser().resolve()
    if out == REPO or REPO in out.parents:
        p.error("--out must be outside the repository: exports contain customer data and the repository is public")
    if a.keep < 1:
        p.error("--keep must be at least 1")
    os.umask(0o077)
    out.mkdir(parents=True, exist_ok=True)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    partial = out / f"d1-{a.database}-{stamp}.partial"
    final = partial.with_suffix(".sql")
    config = pathlib.Path(a.config).resolve()
    try:
        wrangler(config.parent, "export", a.database, "--config", str(config), "--local" if a.local else "--remote", "--output", str(partial))
        with tempfile.TemporaryDirectory() as scratch:
            verify(partial, scratch)
        digest = hashlib.sha256(partial.read_bytes()).hexdigest()
        partial.rename(final)
        final.with_suffix(".sql.sha256").write_text(f"{digest}  {final.name}\n")
        # Prune only this database's verified exports, and only after a new one succeeded.
        pattern = re.compile(rf"d1-{re.escape(a.database)}-\d{{8}}T\d{{12}}Z\.sql")
        for old in sorted(f for f in out.iterdir() if pattern.fullmatch(f.name))[:-a.keep]:
            old.unlink()
            old.with_suffix(".sql.sha256").unlink(missing_ok=True)
        status = {"ok": True, "file": str(final)}
    except Exception as error:
        partial.unlink(missing_ok=True)
        status = {"ok": False, "error": str(error)}
        if os.environ.get("BACKUP_ALERT_WEBHOOK"):
            try:
                urllib.request.urlopen(os.environ["BACKUP_ALERT_WEBHOOK"], data=b"NEXUS D1 backup failed", timeout=10)
            except Exception:
                print("Alert delivery failed.", file=sys.stderr)
    status["at"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    (out / f"last-status-{a.database}.json").write_text(json.dumps(status))
    print(("Verified backup: " + status["file"]) if status["ok"] else ("D1 BACKUP FAILED: " + status["error"]))
    return 0 if status["ok"] else 1

if __name__ == "__main__":
    sys.exit(main())
