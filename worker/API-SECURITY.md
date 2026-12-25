# Cloudflare Worker API hardening

This change adds a shared request boundary used by both staging and production Worker entry points.

## Request contract
- API mutation methods (`POST`, `PUT`, `PATCH`, `DELETE`) with a body must use `Content-Type: application/json`; vendor `+json` media types are accepted.
- JSON request bodies are limited to 1 MiB. The Worker checks `Content-Length` when present, then consumes and reconstructs the bounded body stream so missing or incorrect length headers cannot bypass the limit without buffering an unbounded clone.
- Unsupported HTTP methods return 405; unsupported body media types return 415; oversized bodies return 413.
- Bodyless operations such as `POST /api/auth/logout` remain valid.
- Pagination accepts positive decimal integers only, clamps page size to 1–100 and page number to 1–100,000, and always returns a safe integer offset. Invalid values fall back to endpoint defaults.

## Authentication and tenant isolation
Existing bearer-token authentication, JWT expiry and token-version checks remain in the shared Worker route handler. Resource handlers must derive organization ID from the verified token, never from request body, query parameters or caller-supplied headers. Every read, update and delete for tenant-owned records must include the authenticated organization ID in its SQL predicate; joined tenant-owned tables must include matching organization predicates.

Do not expose password hashes, salts, token hashes, router/ACS ciphertext or provider secrets in API responses. Keep login and password-reset throttling enabled. New routes must declare a permission mapping and receive negative cross-tenant tests before release.

## Local verification
Run from the repository root:

```sh
node --test worker/scripts/api-validation.test.js
node --test worker/scripts/api-compat.test.js worker/scripts/jwt-expiry.test.js worker/scripts/password-reset.test.js worker/scripts/payment-idempotency.test.js
```

Before deployment, run the complete Worker contract and staging E2E suites from CI. No database migration is required for this hardening change.

## Compatibility
Existing NEXUS browser clients send JSON bodies. Bodyless logout requests are unaffected. If a future integration needs multipart uploads or larger payloads, implement a dedicated authenticated streaming endpoint with explicit limits; do not weaken this API-wide JSON boundary.
