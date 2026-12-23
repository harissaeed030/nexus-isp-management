import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listApiCatalog } from "../src/services/api-catalog.js";

test("catalog exposes the upstream directory categories without executing providers", () => {
  const result = listApiCatalog();
  assert.equal(result.sourceUrl, "https://github.com/cporter202/API-mega-list");
  assert.equal(result.catalogOnly, true);
  assert.equal(result.pricingStatus, "unverified");
  assert.equal(result.count, 24);
  assert.ok(result.categories.some(item => item.id === "ai-apis-1555"));
  assert.ok(result.categories.some(item => item.id === "mcp-servers-apis-289"));
  assert.ok(result.categories.some(item => item.id === "open-source-apis-84"));
  for (const item of result.categories) {
    assert.match(item.url, /^https:\/\/github\.com\/cporter202\/API-mega-list\/tree\/main\//);
  }
});

test("catalog search is case-insensitive and returns an empty list for unknown terms", () => {
  assert.deepEqual(
    listApiCatalog({ query: "mCp" }).categories.map(item => item.id),
    ["mcp-servers-apis-289"]
  );
  assert.equal(listApiCatalog({ query: "not-a-category" }).count, 0);
  assert.equal(listApiCatalog({ query: "  AI  " }).count, 1);
});

test("catalog output does not contain credentials or claim free provider access", () => {
  const serialized = JSON.stringify(listApiCatalog());
  assert.doesNotMatch(serialized, /api[_-]?key|access[_-]?token|secret/i);
  assert.match(serialized, /pricingStatus/);
  assert.match(serialized, /unverified/);
});

test("integration endpoint is authenticated and only exposes read-only catalog data", () => {
  const route = readFileSync(new URL("../src/routes/integrations.routes.js", import.meta.url), "utf8");
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(route, /app\.get\("\/api\/v1\/integrations\/catalog", auth/);
  assert.doesNotMatch(route, /app\.(post|put|patch|delete)\(/);
  assert.match(app, /req\.method==="GET"&&req\.path==="\/api\/v1\/integrations\/catalog"/);
  assert.match(app, /registerIntegrationsRoutes\(app/);
});
