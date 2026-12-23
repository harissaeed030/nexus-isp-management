# API directory integration — Phase A

## What was added

NEXUS exposes two upstream API directories through one authenticated, read-only discovery endpoint:

- `GET /api/v1/integrations/catalog`
- Optional search: `GET /api/v1/integrations/catalog?q=ai`
- Requires an existing NEXUS bearer-token session.
- Returns 41 category links: 24 from API Mega List and 17 from Scraping APIs for Developers.
- Each category retains its source repository attribution.

## Source and licensing disclosures

- [API Mega List](https://github.com/cporter202/API-mega-list)
- [Scraping APIs for Developers](https://github.com/cporter202/scraping-apis-for-devs)

The repositories do not provide a declared repository license in their GitHub metadata. This catalog therefore marks licensing as unverified; it does not grant permission to reuse directory contents or scrape any third-party website.

The Scraping APIs for Developers README advertises 2,622 entries and includes an APIMesa pay-per-call marketplace promotion. Its "Open Source" category label is not proof that every listed API or its data is open source. Directory inclusion does not establish that a provider is free, operational, secure, or licensed for commercial use.

## Explicit safety boundary

This phase does **not** call Apify, execute Actors, scrape external services, install MCP servers, add provider credentials, or write to customer/network/financial records. The directories are discovery indexes, not executable adapters or guarantees of free access.

Every provider's pricing, terms, authentication, rate limits, privacy/data processing, legal basis and reliability must be checked independently. The catalog reports pricing as `unverified`; a directory entry is never marked free merely because it is listed.

## Zero-budget selection policy

Before a provider is promoted to an executable adapter:

1. Confirm an actually usable free tier or self-hosted option from the provider's official documentation.
2. Record the free quota, overage behavior, required account and credential scopes.
3. Identify exact outbound HTTPS hosts and store credentials only in the server-side secret store.
4. Add timeouts, bounded retries, response-size limits, rate limits and redacted logs.
5. Add unit tests with mocked HTTP responses and tenant-isolation tests where tenant data is involved.
6. Keep the adapter disabled by default until staging acceptance.

Do not use paid Apify Actors, pay-per-call marketplaces or sponsored listings under the zero-budget policy unless the owner separately changes that policy.

## Existing NEXUS boundaries preserved

- No D1 or SQLite schema/migration changes.
- No production or staging Worker deployment.
- No production/staging database binding changes.
- No customer, invoice, payment, ticket or network inventory writes.
- No enabling of MikroTik, OLT/ONU or TR-069 write capabilities.
- No provider secrets or tokens committed to Git.

## Verification

The tests validate both directory registries, source attribution, search behavior, the Featured path, pricing/licensing disclosures, credential-free output, and authenticated read-only route wiring. They are included in the existing `backend npm run check` and `backend npm test` commands.

Run locally with Node.js 22.13+:

```sh
cd backend
npm run check
npm test
```

The GitHub Actions checks on the feature pull request remain the authoritative CI result. Do not treat a successful commit or a locally unrun test as a passing CI run.

## Next phase

Select and verify specific free/self-hosted providers from AI, MCP, automation, notifications and developer-tool categories. Implement one adapter at a time behind explicit feature flags, with mock-based tests first and staging-only live tests second.


## Phase B — provider admission controls

Added a default-deny provider registry contract in `backend/src/services/provider-registry.js`. It does not execute network requests and starts with an intentionally empty registry.

A provider is eligible for explicit activation only after all of these are supplied and verified:

- HTTPS official and documentation URLs, with no embedded credentials.
- Exact outbound HTTPS hostnames (no wildcard host entries).
- Reviewed license evidence.
- Evidence for either a usable free tier or a self-hosted deployment.
- An explicit `enabled: true` setting; passing verification alone never enables a provider.

Directory entries are never automatically imported as executable providers. Ineligible records expose no outbound host allowlist. The registry currently contains zero providers, because no specific provider has yet passed independent pricing, licensing and security review.

Focused tests cover default-deny behavior, explicit enablement, URL validation, wildcard rejection, exact-host allowlists, and self-hosted evidence. This phase adds no route, database schema, secret, outbound HTTP client or production behavior.
