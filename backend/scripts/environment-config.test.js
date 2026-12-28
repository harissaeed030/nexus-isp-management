import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
const config = readFileSync(new URL("../src/config/env.js", import.meta.url), "utf8");
const values = new Map(
  template.split(/\r?\n/).flatMap(line => {
    const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    return match ? [[match[1], match[2]]] : [];
  })
);

test("backend environment template documents the supported runtime configuration", () => {
  const requiredKeys = [
    "PORT", "NODE_ENV", "SQLITE_PATH", "CORS_ORIGINS",
    "AUTO_BILLING_ENABLED", "ROUTER_CREDENTIAL_KEY", "OLT_CREDENTIAL_KEY",
    "NEXUS_ROUTER_ADAPTER", "NEXUS_ROUTER_WRITES_ENABLED",
    "NEXUS_TR069_WRITES_ENABLED", "ACS_CREDENTIAL_KEY",
    "NEXUS_AI_PROVIDER", "NEXUS_AI_BASE_URL", "NEXUS_AI_API_KEY",
    "NEXUS_AI_MODEL", "NEXUS_AI_EMBEDDING_MODEL", "GEMINI_API_KEY",
    "GEMINI_MODEL", "WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID",
    "WHATSAPP_API_VERSION", "WHATSAPP_VERIFY_TOKEN", "WHATSAPP_APP_SECRET"
  ];

  for (const key of requiredKeys) {
    assert.ok(values.has(key), `Missing ${key} from backend/.env.example`);
  }
  for (const key of [
    "PORT", "NODE_ENV", "SQLITE_PATH", "CORS_ORIGINS",
    "AUTO_BILLING_ENABLED", "NEXUS_AI_PROVIDER", "NEXUS_AI_BASE_URL",
    "NEXUS_AI_MODEL", "NEXUS_AI_EMBEDDING_MODEL", "GEMINI_MODEL"
  ]) {
    assert.match(config, new RegExp(`process\\.env\\.${key}\\b`), `Config does not consume ${key}`);
  }
});

test("backend environment template keeps high-impact features opt-in", () => {
  assert.equal(values.get("NODE_ENV"), "development");
  assert.equal(values.get("PORT"), "4000");
  assert.equal(values.get("SQLITE_PATH"), "./data/nexus.sqlite");
  assert.equal(values.get("AUTO_BILLING_ENABLED"), "false");
  assert.equal(values.get("NEXUS_ROUTER_ADAPTER"), "disabled");
  assert.equal(values.get("NEXUS_ROUTER_WRITES_ENABLED"), "false");
  assert.equal(values.get("NEXUS_TR069_WRITES_ENABLED"), "false");
  assert.equal(values.get("NEXUS_AI_PROVIDER"), "disabled");
  assert.equal(values.get("NEXUS_AI_BASE_URL"), "http://127.0.0.1:11434");
});

test("backend environment template contains no populated secret values", () => {
  const secretKeys = [
    "ROUTER_CREDENTIAL_KEY", "OLT_CREDENTIAL_KEY", "ACS_CREDENTIAL_KEY",
    "NEXUS_AI_API_KEY", "GEMINI_API_KEY", "WHATSAPP_ACCESS_TOKEN",
    "WHATSAPP_VERIFY_TOKEN", "WHATSAPP_APP_SECRET"
  ];
  for (const key of secretKeys) {
    assert.equal(values.get(key), "", `${key} must be blank in the committed template`);
  }
});
