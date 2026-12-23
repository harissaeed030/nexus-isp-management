import test from "node:test";
import assert from "node:assert/strict";
import { evaluateProvider, getProviderRegistry } from "../src/services/provider-registry.js";

const verifiedProvider = overrides => ({
  id: "example-provider",
  name: "Example Provider",
  category: "automation",
  officialUrl: "https://example.com",
  docsUrl: "https://docs.example.com",
  licenseStatus: "verified",
  licenseEvidence: "Official license page reviewed.",
  pricingStatus: "free-tier-verified",
  freeTierEvidence: "Official pricing page confirms a free tier.",
  hostingMode: "cloud",
  outboundHosts: ["api.example.com", "auth.example.com"],
  ...overrides
});

test("provider registry is empty until a provider is independently reviewed", () => {
  assert.deepEqual(getProviderRegistry(), []);
});

test("unverified directory entries are ineligible and remain disabled", () => {
  const result = evaluateProvider({
    id: "listed-api",
    name: "Listed API",
    category: "ai",
    officialUrl: "https://example.com",
    docsUrl: "https://docs.example.com",
    outboundHosts: ["api.example.com"]
  });
  assert.equal(result.eligible, false);
  assert.equal(result.enabled, false);
  assert.ok(result.reasons.some(reason => /license/i.test(reason)));
  assert.ok(result.reasons.some(reason => /free tier or self-hosted/i.test(reason)));
  assert.deepEqual(result.outboundHosts, []);
});

test("verified provider can become eligible but is not enabled by default", () => {
  const result = evaluateProvider(verifiedProvider());
  assert.equal(result.eligible, true);
  assert.equal(result.enabled, false);
  assert.deepEqual(result.outboundHosts, ["api.example.com", "auth.example.com"]);
});

test("explicit enablement is honored only after every gate passes", () => {
  assert.equal(evaluateProvider(verifiedProvider({ enabled: true })).enabled, true);
  assert.equal(evaluateProvider(verifiedProvider({ enabled: true, licenseStatus: "not-verified" })).enabled, false);
  assert.equal(evaluateProvider(verifiedProvider({ enabled: true, pricingStatus: "unknown" })).enabled, false);
});

test("wildcard, malformed and empty outbound host allowlists are rejected", () => {
  for (const outboundHosts of [["*.example.com"], ["https://api.example.com"], ["api.example.com/path"], ["127.0.0.1"], ["::1"], ["localhost"], ["api.localhost"], ["api.local"], ["api.localdomain"], ["api.internal"], ["api.test"], ["api.invalid"], ["api.example"], ["api.home.arpa"], ["api.123"], ["bad host.example"], []]) {
    assert.equal(evaluateProvider(verifiedProvider({ outboundHosts })).eligible, false);
  }
});

test("valid hostnames are accepted and normalized", () => {
  const result = evaluateProvider(verifiedProvider({ outboundHosts: ["API.Example.COM", "api.example.com"] }));
  assert.equal(result.eligible, true);
  assert.deepEqual(result.outboundHosts, ["api.example.com"]);
});

test("non-HTTPS URLs and URLs with embedded credentials are rejected", () => {
  assert.equal(evaluateProvider(verifiedProvider({ officialUrl: "http://example.com" })).eligible, false);
  assert.equal(evaluateProvider(verifiedProvider({ docsUrl: "https://user:pass@example.com/docs" })).eligible, false);
});

test("self-hosted providers require explicit hosting and license evidence", () => {
  const result = evaluateProvider(verifiedProvider({
    pricingStatus: "self-hosted",
    hostingMode: "self-hosted",
    selfHostingEvidence: "Official self-hosting deployment documentation."
  }));
  assert.equal(result.eligible, true);
  assert.equal(result.enabled, false);
  assert.equal(evaluateProvider(verifiedProvider({
    pricingStatus: "self-hosted",
    hostingMode: "self-hosted"
  })).eligible, false);
});
