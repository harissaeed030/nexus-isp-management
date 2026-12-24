import test from "node:test";
import assert from "node:assert/strict";
import { prepareIntegrationRequest } from "../src/integration-contract.js";

const provider = {
  id: "demo-provider",
  enabled: true,
  outboundHosts: ["api.example.com"]
};
const valid = {
  tenantId: "tenant-a",
  provider,
  request: {
    url: "https://api.example.com/v1/status",
    method: "GET",
    headers: { accept: "application/json" }
  }
};

test("creates a frozen descriptor without performing network I/O", () => {
  const result = prepareIntegrationRequest(valid);
  assert.deepEqual(result.context, { tenantId: "tenant-a", providerId: "demo-provider" });
  assert.equal(result.request.redirect, "error");
  assert.equal(result.request.timeoutMs, 10_000);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.request.headers), true);
});

test("preserves tenant context independently between invocations", () => {
  const a = prepareIntegrationRequest(valid);
  const b = prepareIntegrationRequest({ ...valid, tenantId: "tenant-b" });
  assert.equal(a.context.tenantId, "tenant-a");
  assert.equal(b.context.tenantId, "tenant-b");
  assert.notEqual(a.context.tenantId, b.context.tenantId);
});

test("rejects missing tenant context", () => {
  assert.throws(() => prepareIntegrationRequest({ ...valid, tenantId: "" }), /tenant context/);
});

test("rejects disabled providers by default", () => {
  assert.throws(() => prepareIntegrationRequest({ ...valid, provider: { ...provider, enabled: false } }), /disabled/);
  assert.throws(() => prepareIntegrationRequest({ ...valid, provider: { ...provider, enabled: undefined } }), /disabled/);
});

test("rejects hosts not explicitly allowlisted", () => {
  assert.throws(() => prepareIntegrationRequest({ ...valid, request: { url: "https://other.example.com/" } }), /allowlist/);
});

test("rejects malformed, IP-literal and reserved outbound hostnames", () => {
  for (const outboundHosts of [
    ["127.0.0.1"],
    ["192.168.1.10"],
    ["api.123"],
    ["*.example.com"],
    ["api.localhost"],
    ["api.internal"],
    ["bad host.example"],
    ["https://api.example.com"]
  ]) {
    assert.throws(() => prepareIntegrationRequest({
      ...valid,
      provider: { ...provider, outboundHosts }
    }), /public outbound/);
  }
});

test("rejects HTTP, URL credentials, fragments and non-default ports", () => {
  for (const url of [
    "http://api.example.com/",
    "https://user:pass@api.example.com/",
    "https://api.example.com/#token",
    "https://api.example.com:8443/",
    "https://api.localhost/"
  ]) {
    assert.throws(() => prepareIntegrationRequest({ ...valid, request: { url } }));
  }
  assert.throws(() => prepareIntegrationRequest({
    ...valid,
    provider: { ...provider, outboundHosts: ["api.internal"] }
  }), /public outbound/);
});

test("allows only GET and POST", () => {
  assert.throws(() => prepareIntegrationRequest({ ...valid, request: { ...valid.request, method: "DELETE" } }), /GET and POST/);
});

test("rejects unsafe headers and actual CR/LF header injection", () => {
  for (const headers of [
    { host: "evil.example" },
    { cookie: "session=secret" },
    { authorization: "Bearer secret" },
    { "x-request-id": "one\r\ntwo" }
  ]) {
    assert.throws(() => prepareIntegrationRequest({ ...valid, request: { ...valid.request, headers } }));
  }
});

test("accepts bounded POST bodies and rejects GET bodies or oversized payloads", () => {
  const post = prepareIntegrationRequest({
    ...valid,
    request: { ...valid.request, method: "POST", headers: { "content-type": "application/json" }, body: '{"ok":true}' }
  });
  assert.equal(post.request.body, '{"ok":true}');
  assert.throws(() => prepareIntegrationRequest({ ...valid, request: { ...valid.request, body: "x" } }), /POST requests/);
  assert.throws(() => prepareIntegrationRequest({
    ...valid,
    request: { ...valid.request, method: "POST", body: "x".repeat(65 * 1024) }
  }), /64 KiB/);
});

test("caps timeouts at ten seconds", () => {
  const result = prepareIntegrationRequest({ ...valid, request: { ...valid.request, timeoutMs: 60_000 } });
  assert.equal(result.request.timeoutMs, 10_000);
  const short = prepareIntegrationRequest({ ...valid, request: { ...valid.request, timeoutMs: 250 } });
  assert.equal(short.request.timeoutMs, 250);
});
