import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const production = readFileSync(new URL("../src/production-worker.js", import.meta.url), "utf8");
const staging = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
const productionConfig = readFileSync(new URL("../wrangler.production.toml", import.meta.url), "utf8");
const portalFrontend = readFileSync(new URL("../../assets/portal.js", import.meta.url), "utf8");

for (const route of [
  "/api/portal/auth/login",
  "/api/portal/me",
  "/api/portal/dashboard",
  "/api/portal/invoices",
  "/api/portal/payments",
  "/api/portal/subscriptions",
  "/api/portal/tickets",
]) {
  assert.ok(production.includes(route), "Production Worker missing route " + route);
}
assert.ok(production.includes("async function portalLogin"), "Production portal login implementation missing");
assert.ok(production.includes("async function handlePortalApi"), "Production portal authorization implementation missing");
assert.ok(production.includes("const identity=typeof b.identity"), "Production portal identity login support missing");
assert.ok(production.includes("/api/customer-portal/"), "Legacy customer portal API aliases missing");
assert.ok(portalFrontend.includes("/api/portal"), "Customer portal frontend must use the current Worker API");
assert.ok(portalFrontend.includes("/api/portal/auth/login"), "Customer portal frontend login endpoint mismatch");
assert.ok(portalFrontend.includes("https://nexus-saas-api.harissaeed030.workers.dev"), "Customer portal frontend must target the deployed Worker origin");
assert.ok(!portalFrontend.includes("/api/v1/customer-portal"), "Customer portal frontend still uses the obsolete API path");
assert.ok(production.includes("const SEC_HDRS"), "Production security headers missing");
assert.ok(production.includes("function withCors"), "Production CORS wrapper missing");
assert.ok(!production.includes("/api/e2e/tenant"), "Staging-only destructive cleanup route must not ship to production");
for (const [label, source] of [["shared", production]]) {
  assert.ok(source.includes("function safeErrorType(error)"), label + " Worker must classify errors with an allowlist");
  assert.ok(source.includes("NEXUS_AUDIT_WRITE_FAILED"), label + " audit failure event missing");
  assert.ok(source.includes("{action:act,errorType:safeErrorType(e)}"), label + " audit logs must omit raw exception text and organization IDs");
  assert.ok(source.includes("NEXUS_SCHEDULED_BILLING_FAILED"), label + " scheduled billing failure event missing");
  assert.ok(source.includes("NEXUS_SCHEDULED_BILLING_ORG_FAILED"), label + " per-organization billing failure event missing");
  assert.ok(!source.includes("organizationId:oid,error:"), label + " audit log exposes organization ID or raw error");
  assert.ok(!source.includes("org.id,e?.message"), label + " scheduled billing log exposes organization ID or raw error");
  assert.ok(!source.includes("e?.message||String(e)"), label + " Worker logs raw exception text");
  assert.ok(!source.includes("e?.message||e)"), label + " Worker logs raw exception text");
}

assert.ok(staging.includes('from "./production-worker.js"'), "Staging must reuse the production Worker");
assert.ok(staging.includes("/api/e2e/tenant"), "Staging cleanup route must remain available for staging E2E");
assert.match(productionConfig, /name = "nexus-saas-api"/);
assert.match(productionConfig, /database_id = "ce88098b-bff4-4d06-a0df-7bf29622a085"/);
console.log("Production Worker bundle: portal routes, security headers, production D1 binding and staging-cleanup exclusion verified.");
