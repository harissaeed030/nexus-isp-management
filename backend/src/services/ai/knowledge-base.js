import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../docs");
const ALLOWED_DOCUMENTS = Object.freeze([
  { path: "ARCHITECTURE.md", title: "NEXUS architecture" },
  { path: "STAFF-PERMISSIONS.md", title: "Staff roles and permissions" },
  { path: "MIKROTIK-ROUTEROS-CONNECTOR.md", title: "MikroTik RouterOS connector" },
  { path: "HSGQ-G04R-INTEGRATION.md", title: "HSGQ G04R / Huawei ONU integration" },
  { path: "GENIEACS-MULTITAB-INTEGRATION.md", title: "GenieACS integration" },
  { path: "AI-PHASE-A.md", title: "NEXUS AI foundation" },
  { path: "AI-SUPPORT-ASSISTANT.md", title: "NEXUS AI support assistant" }
]);

const STOP_WORDS = new Set([
  "about", "after", "also", "and", "are", "can", "could", "does", "for",
  "from", "have", "how", "into", "is", "its", "nexus", "not", "our",
  "please", "should", "that", "the", "their", "them", "then", "there",
  "this", "what", "when", "where", "which", "with", "would", "you", "your"
]);

function tokenize(value) {
  return [...new Set(String(value).toLowerCase().match(/[a-z0-9_-]{2,}/g) || [])]
    .filter(token => !STOP_WORDS.has(token));
}

function splitSections(document) {
  const sections = document.content.split(/(?=^#{1,3} )/m);
  return sections.map(section => {
    const heading = section.match(/^#{1,3} (.+)$/m)?.[1]?.trim() || "Overview";
    return { ...document, section: heading, excerpt: section.trim().slice(0, 1800) };
  }).filter(section => section.excerpt.length > 0);
}

function loadApprovedDocuments() {
  return ALLOWED_DOCUMENTS.map(document => ({
    ...document,
    content: readFileSync(resolve(DOCS_ROOT, document.path), "utf8")
  }));
}

export function createKnowledgeBase({ documents = loadApprovedDocuments() } = {}) {
  const sections = documents.flatMap(splitSections);
  return Object.freeze({
    search(question, { limit = 4 } = {}) {
      const terms = tokenize(question);
      if (!terms.length) return [];
      const boundedLimit = Math.max(1, Math.min(4, Number.isInteger(limit) ? limit : 4));
      return sections.map(section => {
        const haystack = section.excerpt.toLowerCase();
        const matched = terms.filter(term => haystack.includes(term));
        return { ...section, score: matched.length / terms.length, matched: matched.length };
      }).filter(result => result.matched > 0)
        .sort((a, b) => b.score - a.score || b.matched - a.matched)
        .slice(0, boundedLimit)
        .map(({ title, path, section, excerpt }) => ({ title, path, section, excerpt }));
    }
  });
}

export const approvedKnowledgeDocuments = ALLOWED_DOCUMENTS.map(({ path, title }) => ({ path, title }));
