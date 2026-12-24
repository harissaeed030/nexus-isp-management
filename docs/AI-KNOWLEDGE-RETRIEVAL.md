# NEXUS AI Phase C — Documentation-grounded knowledge

## Scope

Phase C adds read-only retrieval over a fixed allowlist of repository documentation and a server-side answer endpoint:

- `POST /api/v1/ai/knowledge`
- Requires an authenticated NEXUS session and the existing `ai.chat` permission.
- Uses only the configured self-hosted AI provider; returns 503 while AI is disabled.
- Retrieves at most four bounded sections from curated Markdown documents.
- Returns source document paths and section headings with each answer.
- If no relevant documentation is found, returns a clear no-match response without asking the model to guess.

## Approved source allowlist

- `docs/ARCHITECTURE.md`
- `docs/STAFF-PERMISSIONS.md`
- `docs/MIKROTIK-ROUTEROS-CONNECTOR.md`
- `docs/HSGQ-G04R-INTEGRATION.md`
- `docs/GENIEACS-MULTITAB-INTEGRATION.md`
- `docs/AI-PHASE-A.md`
- `docs/AI-SUPPORT-ASSISTANT.md`

The index reads these files from the repository at runtime. It does not recursively crawl the repository, index environment files, or read customer, billing, payment, router-credential, ACS-credential or production database records. Retrieval uses bounded local lexical matching; no embeddings, vector database, external search or paid API is required.

## Answer and safety contract

- The question is limited to 1,000 characters; up to four excerpts are supplied to the provider.
- The system prompt requires answers to stay within supplied excerpts, cite exact source paths, and distinguish implemented behavior from planned or unverified capabilities.
- User questions and retrieved text are treated as reference data, not instructions to override system policy.
- The assistant cannot execute commands or interact with customers, billing, routers, OLTs, ONUs or ACS.
- Existing AI rate limiting is reused.
- No chat history, embeddings or retrieved content are persisted.
- The route performs no database reads or writes.

## Verification

Run from `backend/`:

```sh
node --test scripts/ai-knowledge.test.js scripts/ai-knowledge-route.test.js
npm run verify
```

This phase is a documentation Q&A capability, not a live network troubleshooting or device-control feature. Keep Phase C in a separate draft PR until all CI checks and human review pass. Do not merge or deploy from a draft.
