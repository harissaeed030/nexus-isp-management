# NEXUS Performance Analyzer

The authenticated workspace includes a read-only **Performance** page for first-pass browser and API diagnostics.

## Measurements

- Browser navigation timing: DOM content loaded and page load event durations.
- Same-origin resource timing: recent local resource duration and reported transfer size. External resource URLs are excluded.
- Browser memory: JavaScript heap usage when the browser exposes the non-standard \`performance.memory\` API.
- Network hint: effective connection type and downlink when the browser exposes the Network Information API.
- API responsiveness: timed GET probes for the existing \`/api/health\`, \`/api/v1/dashboard\`, \`/api/v1/reports/summary\`, and \`/api/v1/routers\` endpoints.

Authenticated API probes use the existing \`call()\` wrapper and current session token. Existing server-side tenant scoping and permission checks remain authoritative; an account without permission sees an unavailable result rather than bypassing authorization. Each probe has a 10-second timeout.

## Interpretation

This is a browser-session diagnostic, not a load test, APM system, or production SLA. Timings vary with cache state, browser/device load, account permissions, network quality and API data volume. Repeat measurements during representative traffic and use Cloudflare Worker traces/logs and D1 query plans for server-side investigation.

## Safety and privacy

- GET-only probes; no customer, billing, network-device, or database mutations.
- No schema changes, migrations, D1 writes, secrets, credentials, or telemetry persistence.
- Resource timing is restricted to same-origin entries and displays URL paths only.
- No synthetic load, device ping, router command, ACS operation, or production stress test is performed.
- API response bodies are not rendered or retained by this feature; only probe status, elapsed time and offline-cache state are displayed.

## Verification

Run \`node --test scripts/performance-analyzer.test.mjs\`. The repository verification workflow runs this test on pull requests. Browser/device acceptance and review of live measurements remain manual tasks.
