import test from "node:test";
import assert from "node:assert/strict";
import { createKnowledgeBase, approvedKnowledgeDocuments } from "../src/services/ai/knowledge-base.js";

test("knowledge base searches only explicitly supplied documentation", () => {
  const knowledge = createKnowledgeBase({ documents: [
    { path: "docs/network.md", title: "Network guide", content: "# RouterOS\nUse API-SSL on trusted LAN only.\n\n## PPPoE\nKeep provisioning disabled until lab approval." },
    { path: "docs/roles.md", title: "Roles", content: "# Permissions\nSupport staff need tickets.read." }
  ] });
  const results = knowledge.search("RouterOS API-SSL");
  assert.equal(results.length, 1);
  assert.equal(results[0].path, "docs/network.md");
  assert.equal(results[0].section, "RouterOS");
  assert.match(results[0].excerpt, /trusted LAN/);
});

test("knowledge search is bounded and returns no results for unrelated questions", () => {
  const knowledge = createKnowledgeBase({ documents: [
    { path: "one.md", title: "One", content: "# PPPoE\nRouterOS provisioning is disabled." },
    { path: "two.md", title: "Two", content: "# ACS\nGenieACS read-only inventory." },
    { path: "three.md", title: "Three", content: "# OLT\nHSGQ optical power is not verified." },
    { path: "four.md", title: "Four", content: "# Roles\nSupport permission tickets.read." },
    { path: "five.md", title: "Five", content: "# Billing\nInvoices and payments." }
  ] });
  assert.equal(knowledge.search("completely unrelated phrase").length, 0);
  assert.equal(knowledge.search("RouterOS GenieACS HSGQ tickets.read invoices", { limit: 99 }).length, 4);
});

test("production knowledge allowlist contains only curated repository docs", () => {
  const paths = approvedKnowledgeDocuments.map(item => item.path);
  assert.deepEqual(paths, [
    "ARCHITECTURE.md",
    "STAFF-PERMISSIONS.md",
    "MIKROTIK-ROUTEROS-CONNECTOR.md",
    "HSGQ-G04R-INTEGRATION.md",
    "GENIEACS-MULTITAB-INTEGRATION.md",
    "AI-PHASE-A.md",
    "AI-SUPPORT-ASSISTANT.md"
  ]);
  assert.equal(paths.some(path => /\.env|customer|invoice|payment|audit|secret/i.test(path)), false);
});
