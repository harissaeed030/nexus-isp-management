import test from "node:test";
import assert from "node:assert/strict";
import { parsePagination, validateApiRequest } from "../src/api-guards.js";

test("pagination defaults, clamps and never returns NaN or unsafe offsets", () => {
  const url = value => new URL("https://nexus.test/api/customers" + value);
  assert.deepEqual(parsePagination(url(""), 20), { page: 1, pp: 20, pageSize: 20, off: 0 });
  assert.deepEqual(parsePagination(url("?page=3&per_page=25")), { page: 3, pp: 25, pageSize: 25, off: 50 });
  assert.deepEqual(parsePagination(url("?page=-1&pageSize=500")), { page: 1, pp: 100, pageSize: 100, off: 0 });
  assert.deepEqual(parsePagination(url("?page=abc&per_page=2.5")), { page: 1, pp: 20, pageSize: 20, off: 0 });
  assert.equal(Number.isSafeInteger(parsePagination(url("?page=999999999999999999999&per_page=1")).off), true);
});
test("API guard rejects unsupported methods", async () => {
  assert.deepEqual(await validateApiRequest(new Request("https://nexus.test/api/customers", { method: "TRACE" })), { status: 405, error: "HTTP method is not supported." });
});
test("API guard requires JSON for mutation bodies but permits bodyless logout", async () => {
  const invalid = await validateApiRequest(new Request("https://nexus.test/api/customers", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "hello" }));
  assert.equal(invalid.status, 415);
  assert.equal((await validateApiRequest(new Request("https://nexus.test/api/auth/logout", { method: "POST" }))).status, undefined);
});
test("API guard rejects declared and streamed bodies over 1 MiB", async () => {
  const declared = await validateApiRequest(new Request("https://nexus.test/api/customers", { method: "POST", headers: { "Content-Type": "application/json", "Content-Length": String(1024 * 1024 + 1) }, body: "{}" }));
  assert.equal(declared.status, 413);
  const streamed = await validateApiRequest(new Request("https://nexus.test/api/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: "x".repeat(1024 * 1024 + 1) }));
  assert.equal(streamed.status, 413);
});
test("API guard leaves GET and bodyless DELETE alone", async () => {
  assert.equal((await validateApiRequest(new Request("https://nexus.test/api/customers"))).status, undefined);
  assert.equal((await validateApiRequest(new Request("https://nexus.test/api/customers", { method: "DELETE" }))).status, undefined);
  const guarded = await validateApiRequest(new Request("https://nexus.test/api/customers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Test" }) }));
  assert.equal(await guarded.request.json().then(body => body.name), "Test");
});

test("both deployed Worker entry points enforce the shared request boundary", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const file of ["../src/index.js", "../src/production-worker.js"]) {
    const source = await readFile(new URL(file, import.meta.url), "utf8");
    assert.match(source, /import \{ parsePagination, validateApiRequest \} from "\.\/api-guards\.js"/);
    assert.match(source, /const invalid=await validateApiRequest\(request\)/);
    assert.match(source, /function pg\(url,d=20\)\{return parsePagination\(url,d\)\}/);
  }
});
