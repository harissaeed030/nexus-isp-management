# API Mega List integration — Phase A

## What was added

NEXUS exposes the upstream API Mega List as an authenticated, read-only discovery endpoint:

- `GET /api/v1/integrations/catalog`
- Optional search: `GET /api/v1/integrations/catalog?q=ai`
- Requires an existing NEXUS bearer-token session.
- Returns category labels and links to the upstream GitHub directory.

The registry contains the 24 browsable sections currently present in the upstream repository, including Featured, AI, Agents, Automation, Developer Tools, Integrations, MCP Servers and Open Source.

## Explicit safety boundary

This phase does **not** call Apify, execute Actors, scrape external services, install MCP servers, add provider credentials, or write to customer/network/financial records. The upstream repository is a directory, not a single API or a guarantee that listed providers are free.

Every provider's pricing, terms, authentication, rate limits, privacy/data processing and reliability must be checked independently. The catalog reports pricing as `unverified`; a directory entry is not marked free merely because it is listed.

## Zero-budget selection policy

Before a provider is promoted to an executable adapter:

1. Confirm an actually usable free tier or self-hosted option from the provider's official documentation.
2. Record the free quota, overage behavior, required account and credential scopes.
3. Identify exact outbound HTTPS hosts and store credentials only in the server-side secret store.
4. Add timeouts, bounded retries, response-size limits, rate limits and redacted logs.
5. Add unit tests with mocked HTTP responses and tenant-isolation tests where tenant data is involved.
6. Keep the adapter disabled by default until staging acceptance.

Do not use paid Apify Actors or sponsored listings under the zero-budget policy unless the owner separately changes that policy.

## Existing NEXUS boundaries preserved

- No D1 or SQLite schema/migration changes.
- No production or staging Worker deployment.
- No production/staging database binding changes.
- No customer, invoice, payment, ticket or network inventory writes.
- No enabling of MikroTik, OLT/ONU or TR-069 write capabilities.
- No provider secrets or tokens committed to Git.

## Verification

The new tests validate the category registry, search behavior, pricing disclosure, credential-free output, and authenticated read-only route wiring. They are included in the existing `backend npm run check` and `backend npm test` commands.

Run locally with Node.js 22.13+:

```sh
cd backend
npm run check
npm test
```

The GitHub Actions checks on the feature pull request remain the authoritative CI result. Do not treat a successful commit or a locally unrun test as a passing CI run.

## Next phase

Select and verify specific free/self-hosted providers from AI, MCP, automation, notifications and developer-tool categories. Implement one adapter at a time behind explicit feature flags, with mock-based tests first and staging-only live tests second.
