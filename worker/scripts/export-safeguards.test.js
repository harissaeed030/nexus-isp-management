import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { MAX_EXPORT_ROWS, parseExportRange, queryExportRows } from "../src/export-utils.js";

test("date filters accept valid inclusive UTC calendar dates", () => {
  assert.deepEqual(parseExportRange(new URLSearchParams("from=2026-01-01&to=2026-01-31")), {
    ok: true, from: "2026-01-01", to: "2026-01-31"
  });
  assert.deepEqual(parseExportRange(new URLSearchParams("from=2024-02-29")), {
    ok: true, from: "2024-02-29", to: null
  });
});

test("date filters reject malformed, impossible, and reversed dates", () => {
  for (const query of [
    "from=2026-02-30",
    "to=2026-13-01",
    "from=2026-1-01",
    "from=2026-02-01&to=2026-01-31",
    "from=2026-01-01T00%3A00%3A00Z"
  ]) {
    assert.equal(parseExportRange(new URLSearchParams(query)).ok, false, query);
  }
});

test("export query applies tenant scope, inclusive date range, stable order, and hard row cap", async () => {
  let captured;
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async all() {
              captured = { sql, values };
              return { results: [{ id: "row-1" }] };
            }
          };
        }
      };
    }
  };
  const rows = await queryExportRows(
    db,
    "SELECT c.id FROM customers c WHERE c.organization_id=? ORDER BY c.created_at DESC",
    "tenant-1",
    { from: "2026-01-01", to: "2026-01-31" }
  );
  assert.deepEqual(rows, [{ id: "row-1" }]);
  assert.match(captured.sql, /c\.created_at\) >= date\(\?/);
  assert.match(captured.sql, /c\.created_at\) <= date\(\?/);
  assert.match(captured.sql, /ORDER BY c\.created_at DESC LIMIT \?/);
  assert.deepEqual(captured.values, ["tenant-1", "2026-01-01", "2026-01-31", MAX_EXPORT_ROWS + 1]);
});

test("export query supports unfiltered requests but still enforces the row cap", async () => {
  let captured;
  const db = {
    prepare(sql) {
      return { bind(...values) { return { async all() { captured = { sql, values }; return { results: [] }; } }; } };
    }
  };
  await queryExportRows(
    db,
    "SELECT p.id FROM packages p WHERE p.organization_id=? ORDER BY p.created_at DESC",
    "tenant-2",
    { from: null, to: null }
  );
  assert.doesNotMatch(captured.sql, /date\(/);
  assert.match(captured.sql, /LIMIT \?/);
  assert.deepEqual(captured.values, ["tenant-2", MAX_EXPORT_ROWS + 1]);
});

test("export query preserves extra bound filters such as network device type", async () => {
  let captured;
  const db = {
    prepare(sql) {
      return { bind(...values) { return { async all() { captured = { sql, values }; return { results: [] }; } }; } };
    }
  };
  await queryExportRows(
    db,
    "SELECT name FROM network_devices WHERE organization_id=? AND device_type=? ORDER BY created_at DESC",
    "tenant-3",
    { from: "2026-02-01", to: null },
    ["olt"]
  );
  assert.match(captured.sql, /device_type=\? AND date\(network_devices\.created_at\) >= date\(\?/);
  assert.deepEqual(captured.values, ["tenant-3", "olt", "2026-02-01", MAX_EXPORT_ROWS + 1]);
});

test("export query refuses unbounded SQL without deterministic ordering", async () => {
  await assert.rejects(
    queryExportRows({ prepare() { throw new Error("must not query"); } },
      "SELECT id FROM customers WHERE organization_id=?",
      "tenant-1",
      { from: null, to: null }),
    /ORDER BY/
  );
});

test("both production and staging Workers use bounded date-aware export queries", async () => {
  const root = new URL("../", import.meta.url);
  for (const file of ["src/index.js", "src/production-worker.js"]) {
    const source = await readFile(new URL(file, root), "utf8");
    assert.match(source, /import \{ MAX_EXPORT_ROWS, parseExportRange, queryExportRows \} from "\.\/export-utils\.js"/);
    assert.match(source, /async function exportCsv\(env,path,oid,url\)/);
    assert.match(source, /parseExportRange\(url\.searchParams\)/);
    assert.match(source, /rows\.length>MAX_EXPORT_ROWS/);
    assert.match(source, /X-Content-Type-Options':'nosniff/);
    assert.equal((source.match(/queryExportRows\(env,/g) || []).length, 9, file + " export routes");
    const start = source.indexOf("async function exportCsv(");
    const end = source.indexOf("async function listAudit(", start);
    const exportBlock = source.slice(start, end);
    assert.doesNotMatch(exportBlock, /env\.DB\.prepare\([\s\S]{0,500}\.all\(\)/);
  }
});
