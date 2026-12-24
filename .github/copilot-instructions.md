# NEXUS ISP — Copilot Instructions

Follow the repository-wide `/AGENTS.md` as the source of truth for architecture, safety and release rules.

## Coding conventions
- Preserve the existing module style and APIs; make minimal, targeted changes.
- Keep tenant filters in every tenant-owned database query. Never rely on frontend filtering for authorization.
- Reuse existing authentication, permission mapping, audit logging, validation and transaction helpers.
- Keep Cloudflare Worker/D1 code distinct from the local Express/SQLite backend.
- Prefer dependency-free Node.js tests where the repository already uses `node:test`.
- Do not add a package or external service when built-in platform functionality is sufficient.

## Before proposing a change
- Inspect the relevant route, service, schema/migration, frontend caller and tests.
- Check open PRs for overlapping work and respect stacked PR parent branches.
- Confirm the exact runtime and deployment target; do not infer hardware or cloud-machine capacity.

## Security and operations
- Fail closed when AI providers, device connectors, credentials or feature flags are missing.
- Never expose provider URLs, credentials, customer data or internal error bodies to browsers.
- No autonomous customer messaging, payment mutation, subscriber suspension, router provisioning, OLT/ONU write or ACS task execution.
- Do not deploy or mutate production/staging resources. Open a draft PR and wait for explicit approval.
- Add tests for invalid input, unauthorized access, cross-tenant access, provider failure and disabled-by-default behavior.

## Verification
Run `cd backend && npm run verify` for backend changes when the environment permits. For other subsystems, run the narrow relevant checks and inspect GitHub Actions for the exact head SHA. Report unavailable checks honestly.
