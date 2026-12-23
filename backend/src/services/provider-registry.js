import { isIP } from "node:net";

const HOST_PATTERN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))+$/i;

function isHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function evaluateProvider(provider = {}) {
  const reasons = [];
  const idValid = typeof provider.id === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(provider.id);
  if (!idValid) reasons.push("A lowercase slug provider id is required.");
  if (typeof provider.name !== "string" || !provider.name.trim()) reasons.push("Provider name is required.");
  if (typeof provider.category !== "string" || !provider.category.trim()) reasons.push("Provider category is required.");
  if (!isHttpsUrl(provider.officialUrl)) reasons.push("An HTTPS official URL without embedded credentials is required.");
  if (!isHttpsUrl(provider.docsUrl)) reasons.push("An HTTPS documentation URL without embedded credentials is required.");

  const hosts = Array.isArray(provider.outboundHosts) ? provider.outboundHosts : [];
  if (!hosts.length || hosts.some(host => typeof host !== "string" || !HOST_PATTERN.test(host) || host.includes("*") || isIP(host))) {
    reasons.push("Explicit exact outbound HTTPS hostnames are required; wildcards are not allowed.");
  }

  if (provider.licenseStatus !== "verified" || typeof provider.licenseEvidence !== "string" || !provider.licenseEvidence.trim()) {
    reasons.push("License and its evidence must be verified.");
  }

  const freeTierVerified = provider.pricingStatus === "free-tier-verified" &&
    typeof provider.freeTierEvidence === "string" && Boolean(provider.freeTierEvidence.trim());
  const selfHosted = provider.hostingMode === "self-hosted" &&
    provider.pricingStatus === "self-hosted" &&
    typeof provider.selfHostingEvidence === "string" && Boolean(provider.selfHostingEvidence.trim());
  if (!freeTierVerified && !selfHosted) {
    reasons.push("A documented free tier or self-hosted deployment must be verified.");
  }

  const eligible = reasons.length === 0;
  return Object.freeze({
    id: idValid ? provider.id : null,
    eligible,
    enabled: eligible && provider.enabled === true,
    outboundHosts: eligible ? [...new Set(hosts.map(host => host.toLowerCase()))] : [],
    reasons: Object.freeze(reasons)
  });
}

// Intentionally empty: directory listings are not trusted provider configurations.
export const PROVIDER_REGISTRY = Object.freeze([]);
export const getProviderRegistry = () => PROVIDER_REGISTRY;
