#!/usr/bin/env python3
"""Export/import rehearsal on LOCAL D1 with dummy data. Never passes --remote."""
import json, pathlib, sqlite3, subprocess, tempfile

schema = pathlib.Path(__file__).resolve().parents[1] / "schema.sql"
mem = sqlite3.connect(":memory:")
mem.executescript(schema.read_text())

def insert(table, **values):
    for _, name, kind, notnull, default, pk in mem.execute(f"PRAGMA table_info({table})"):
        if (notnull or pk) and default is None and name not in values:
            values[name] = 1 if "INT" in kind.upper() or "REAL" in kind.upper() else "x"
    quoted = ",".join("'" + str(v) + "'" if isinstance(v, str) else str(v) for v in values.values())
    return f"INSERT INTO {table}({','.join(values)}) VALUES({quoted});"

org = {"organization_id": "o1"}
seed = [
    insert("organizations", id="o1", slug="dummy"),
    insert("users", id="u1", email="dummy@example.invalid", **org),
    insert("customers", id="c1", **org),
    insert("invoices", id="i1", customer_id="c1", total=1000, **org),
    insert("payments", id="p1", invoice_id="i1", customer_id="c1", amount=700, status="completed", payment_method="cash", **org),
    insert("refunds", id="r1", payment_id="p1", invoice_id="i1", customer_id="c1", amount=100, status="completed", created_by="u1", **org),
]

def project(root, name):
    d = pathlib.Path(root, name); d.mkdir()
    (d / "wrangler.toml").write_text('name="drill"\ncompatibility_date="2026-11-12"\n[[d1_databases]]\nbinding="DB"\ndatabase_name="drill"\ndatabase_id="00000000-0000-0000-0000-000000000000"\n')
    return d

def d1(cwd, *args, check=True):
    r = subprocess.run(["npx", "-y", "wrangler@4.40.0", "d1", *args, "--local"], cwd=cwd, capture_output=True, text=True)
    if check and r.returncode:
        raise SystemExit("wrangler failed: " + (r.stderr or r.stdout)[-1500:])
    return r

def query(cwd, sql):
    return json.loads(d1(cwd, "execute", "drill", "--json", "--command", sql).stdout)[0]["results"]

def snapshot(cwd):
    tables = [r["name"] for r in query(cwd, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name")]
    objects = query(cwd, "SELECT type,name FROM sqlite_master WHERE type IN ('index','trigger') AND name NOT LIKE 'sqlite_%' ORDER BY 1,2")
    rows = {t: query(cwd, f'SELECT * FROM "{t}" ORDER BY 1') for t in tables}
    return rows, objects

with tempfile.TemporaryDirectory() as root:
    source, target = project(root, "source"), project(root, "target")
    (source / "seed.sql").write_text("\n".join(seed))
    d1(source, "execute", "drill", "--file", str(schema))
    d1(source, "execute", "drill", "--file", "seed.sql")
    d1(source, "export", "drill", "--output", str(source / "export.sql"))
    subprocess.run(["python3", str(pathlib.Path(__file__).with_name("d1-reorder-dump.py").resolve()), str(source / "export.sql"), str(target / "backup.sql")], check=True)
    d1(target, "execute", "drill", "--file", "backup.sql")
    before, after = snapshot(source), snapshot(target)
    assert before == after, "restored database differs from source"
    assert query(target, "PRAGMA foreign_key_check") == []
    joined = query(target, "SELECT i.total-p.amount+r.amount AS due FROM customers c JOIN invoices i ON i.customer_id=c.id JOIN payments p ON p.invoice_id=i.id JOIN refunds r ON r.payment_id=p.id")
    assert joined == [{"due": 400}], joined
    print(f"PASS: {len(after[0])} tables, {sum(map(len, after[0].values()))} rows, {len(after[1])} indexes/triggers match")
    # A second import into a populated database must fail and change nothing.
    again = d1(target, "execute", "drill", "--file", "backup.sql", check=False)
    assert again.returncode != 0 and snapshot(target) == after, "re-import altered existing data"
    print("PASS: import into a non-empty database is refused without changes")
