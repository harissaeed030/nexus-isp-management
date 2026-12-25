import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const [html, app, css, workflow] = await Promise.all([
  readFile(new URL("index.html", root), "utf8"),
  readFile(new URL("assets/js/app.js", root), "utf8"),
  readFile(new URL("assets/css/performance-analyzer.css", root), "utf8"),
  readFile(new URL(".github/workflows/verify.yml", root), "utf8"),
]);

test("performance analyzer is linked from the workspace navigation", () => {
  assert.match(html, /<a\b(?=[^>]*href="#performance")[^>]*>[\s\S]*?\bPerformance<\/a>/);
  assert.match(html, /assets\/css\/performance-analyzer\.css/);
  assert.match(app, /if\(v==="performance"\)/);
  assert.match(app, /"performance","audit"/);
});

test("analyzer probes only established read endpoints through the authenticated API wrapper", () => {
  const start = app.indexOf('if(v==="performance"){');
  const end = app.indexOf('if(v==="reports"){', start);
  assert.ok(start >= 0 && end > start, "performance route must exist before reports route");
  const source = app.slice(start, end);
  for (const path of ["/api/health", "/api/v1/dashboard", "/api/v1/reports/summary", "/api/v1/routers"]) {
    assert.ok(source.includes(path), "missing probe: " + path);
  }
  assert.match(source, /call\(path,\{signal:AbortSignal\.timeout\(10000\)\}\)/);
  assert.match(source, /Promise\.all\(\[/);
  assert.doesNotMatch(source, /method\s*:\s*["'](?:POST|PUT|PATCH|DELETE)["']/i);
  assert.match(source, /GET-only checks/);
  assert.match(source, /new URL\(entry\.name\)\.origin===location\.origin/);
});

test("analyzer UI supports responsive layouts and clear success and failure states", () => {
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /\.nx-perf-state\.good/);
  assert.match(css, /\.nx-perf-state\.bad/);
});

test("CI executes the analyzer integration tests", () => {
  assert.match(workflow, /node --test scripts\/performance-analyzer\.test\.mjs/);
});
