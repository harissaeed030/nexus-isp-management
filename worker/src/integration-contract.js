const HOST_PATTERN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))+$/i;
const RESERVED_SUFFIXES = [".localhost", ".local", ".localdomain", ".internal", ".test", ".invalid", ".example", ".home.arpa"];
const ALLOWED_METHODS = new Set(["GET", "POST"]);
const ALLOWED_HEADERS = new Set(["accept", "content-type", "x-request-id"]);
const MAX_BODY_BYTES = 64 * 1024;
const MAX_TIMEOUT_MS = 10_000;

function isPublicHostname(host) {
  if (typeof host !== "string" || !HOST_PATTERN.test(host)) return false;
  const normalized = host.toLowerCase();
  const labels = normalized.split(".");
  const tld = labels.at(-1);
  const validTld = /^[a-z]{2,63}$/.test(tld) || /^xn--[a-z0-9-]{2,59}$/.test(tld);
  const ipv4Like = labels.length === 4 && labels.every(label => /^\\d+$/.test(label));
  return validTld && !ipv4Like && !RESERVED_SUFFIXES.some(suffix => normalized.endsWith(suffix));
}

function fail(message) {
  throw new TypeError(message);
}

/**
 * Build a reviewed outbound request descriptor. This function never performs
 * network I/O; a future transport must separately enforce redirect, DNS/IP,
 * response-size and secret-handling policies before it is enabled.
 */
export function prepareIntegrationRequest({ tenantId, provider, request } = {}) {
  if (typeof tenantId !== "string" || !tenantId.trim() || tenantId.length > 128) {
    fail("A valid tenant context is required.");
  }
  if (!provider || provider.enabled !== true) {
    fail("Integration provider is disabled.");
  }
  if (typeof provider.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(provider.id)) {
    fail("A valid provider id is required.");
  }

  const allowedHosts = Array.isArray(provider.outboundHosts) ? provider.outboundHosts : [];
  if (!allowedHosts.length || allowedHosts.some(host => !isPublicHostname(host))) {
    fail("Provider must declare exact public outbound hostnames.");
  }

  let target;
  try {
    target = new URL(request?.url);
  } catch {
    fail("A valid HTTPS request URL is required.");
  }
  if (target.protocol !== "https:" || (target.port && target.port !== "443") || target.username || target.password || target.hash) {
    fail("Only HTTPS port 443 URLs without credentials or fragments are allowed.");
  }
  if (!allowedHosts.some(host => host.toLowerCase() === target.hostname.toLowerCase())) {
    fail("Outbound hostname is not in the provider allowlist.");
  }

  const method = String(request.method || "GET").toUpperCase();
  if (!ALLOWED_METHODS.has(method)) fail("Only GET and POST are supported by this contract.");

  const headers = {};
  for (const [name, value] of Object.entries(request.headers || {})) {
    const key = name.toLowerCase();
    if (!ALLOWED_HEADERS.has(key) || typeof value !== "string" || value.length > 2048 || /[\\r\\n]/.test(value)) {
      fail("Request contains an unsupported or invalid header.");
    }
    headers[key] = value;
  }

  let body = null;
  if (request.body !== undefined && request.body !== null) {
    if (method !== "POST" || typeof request.body !== "string" || new TextEncoder().encode(request.body).byteLength > MAX_BODY_BYTES) {
      fail("Only POST requests with a string body up to 64 KiB are allowed.");
    }
    body = request.body;
  }

  const requestedTimeout = Number.isInteger(request.timeoutMs) ? request.timeoutMs : MAX_TIMEOUT_MS;
  const timeoutMs = Math.max(1, Math.min(requestedTimeout, MAX_TIMEOUT_MS));

  return Object.freeze({
    context: Object.freeze({ tenantId: tenantId.trim(), providerId: provider.id }),
    request: Object.freeze({
      url: target.toString(),
      method,
      headers: Object.freeze(headers),
      body,
      redirect: "error",
      timeoutMs
    })
  });
}
