import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listApiCatalog } from "../src/services/api-catalog.js";

test("catalog combines both upstream directories without executing providers", () => {
  const result = listApiCatalog();
  assert.equal(result.catalogOnly, true);
  assert.equal(result.providerExecutionEnabled, false);
  assert.equal(result.pricingStatus, "unverified");
  assert.equal(result.count, 41);
  assert.equal(result.sources.length, 2);
  assert.ok(result.categories.some(item =>
    item.sourceId === "api-mega-list" && item.id === "ai-apis-1555"
  ));
  assert.ok(result.categories.some(item =>
    item.sourceId === "scraping-apis-for-devs" && item.id === "ai-apis-173"
  ));
  assert.ok(result.categories.some(item => item.id === "mcp-servers-apis-28"));
  const featured = result.categories.find(item => item.label === "Featured");
  assert.equal(featured.url, "https://github.com/cporter202/API-mega-list/tree/main/00-featured-apis");
  for (const item of result.categories) {
    assert.match(item.url, /^https:\/\/github\.com\/cporter202\//);
  }
});

test("catalog search is case-insensitive and searches source and category names", () => {
  assert.deepEqual(
    listApiCatalog({ query: "mCp" }).categories.map(item => item.id).sort(),
    ["mcp-servers-apis-28", "mcp-servers-apis-289"]
  );
  assert.equal(listApiCatalog({ query: "not-a-category" }).count, 0);
  assert.equal(listApiCatalog({ query: "  scraping APIs  " }).count, 17);
  assert.equal(listApiCatalog({ query: "  AI  " }).count, 2);
});

test("catalog discloses unknown pricing and missing license metadata", () => {
  const result = listApiCatalog();
  const scrapingSource = result.sources.find(item =>
    item.id === "scraping-apis-for-devs"
  );
  assert.equal(scrapingSource.licenseStatus, "not-provided");
  assert.equal(result.licenseStatus, "not-verified");
  assert.match(result.policy, /does not establish that a provider is free/i);
  assert.match(result.policy, /licensed for commercial use/i);
});

test("catalog output contains no credentials and does not enable paid provider execution", () => {
  const serialized = JSON.stringify(listApiCatalog());
  assert.doesNotMatch(serialized, /api[_-]?key|access[_-]?token|secret/i);
  assert.match(serialized, /providerExecutionEnabled/);
  assert.match(serialized, /unverified/);
  assert.match(serialized, /No provider APIs, scraping jobs or paid Actors are executed/i);
});

test("integration endpoint is authenticated and only exposes read-only catalog data", () => {
  const route = readFileSync(new URL("../src/routes/integrations.routes.js", import.meta.url), "utf8");
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(route, /app\.get\("\/api\/v1\/integrations\/catalog", auth/);
  assert.doesNotMatch(route, /app\.(post|put|patch|delete)\(/);
  assert.match(app, /req\.method==="GET"&&req\.path==="\/api\/v1\/integrations\/catalog"/);
  assert.match(app, /registerIntegrationsRoutes\(app/);
});
