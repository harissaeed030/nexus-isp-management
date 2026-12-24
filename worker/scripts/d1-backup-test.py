#!/usr/bin/env python3
"""End-to-end test of d1-backup.py against a LOCAL database with no customer data."""
import http.server, os, pathlib, subprocess, sys, tempfile, threading

HERE = pathlib.Path(__file__).resolve().parent
alerts = []

class Hook(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        alerts.append(self.rfile.read(int(self.headers["content-length"])))
        self.send_response(200); self.end_headers()
    def log_message(self, *args): pass

server = http.server.HTTPServer(("127.0.0.1", 0), Hook)
threading.Thread(target=server.serve_forever, daemon=True).start()

with tempfile.TemporaryDirectory() as root:
    root = pathlib.Path(root); out = root / "out"
    config = root / "wrangler.toml"
    config.write_text('name="t"\ncompatibility_date="2026-11-12"\n[[d1_databases]]\nbinding="DB"\ndatabase_name="src"\ndatabase_id="00000000-0000-0000-0000-000000000000"\n')
    subprocess.run(["npx", "-y", "wrangler@4.40.0", "d1", "execute", "src", "--local", "--file", str(HERE.parent / "schema.sql")], cwd=root, check=True, capture_output=True)
    env = {**os.environ, "BACKUP_ALERT_WEBHOOK": f"http://127.0.0.1:{server.server_port}/"}
    def run(database, target=out):
        return subprocess.run([sys.executable, str(HERE / "d1-backup.py"), "--database", database, "--config", str(config), "--out", str(target), "--keep", "2", "--local"], env=env, capture_output=True, text=True)
    for _ in range(3):
        r = run("src"); assert r.returncode == 0, r.stdout + r.stderr
    assert len(list(out.glob("*.sql"))) == 2 and len(list(out.glob("*.sha256"))) == 2
    assert alerts == []
    assert run("absent").returncode == 1
    assert len(alerts) == 1 and not list(out.glob("*.partial")) and len(list(out.glob("*.sql"))) == 2
    refused = run("src", HERE.parents[1] / "backups")
    assert refused.returncode == 2 and "outside the repository" in refused.stderr
server.shutdown()
print("PASS: verify, retention, failure alert, and refusal to write inside the repository")
