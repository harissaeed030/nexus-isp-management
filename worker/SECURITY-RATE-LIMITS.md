# NEXUS Worker authentication rate limits

The Worker uses atomic reservations in `login_attempts` to prevent concurrent
requests from bypassing authentication throttles.

- Staff login: 30 attempts per source IP and 10 per normalized email in 15 minutes.
- Customer portal login: 30 attempts per source IP and 10 per normalized identity in 15 minutes.
- Workspace registration: 10 attempts per source IP in 60 minutes and 3 attempts per normalized email in 24 hours.
- Password-reset requests and token consumption each use separate 30-per-IP and 10-per-email 15-minute limits.
- Namespaces isolate staff login, customer portal login, registration, and password-reset traffic.
- A successful login releases only its own reservation. Failed attempts remain counted until the window expires.
- D1 `batch()` inserts the reservation and reads both counters in one atomic transaction before password verification.

No schema migration is required: the existing `login_attempts(id, ip_address, email, attempted_at)`
table is reused. Expired records older than one day are pruned during reservation.

## Verification

Run:

```sh
node --test worker/scripts/rate-limit.test.js worker/scripts/password-reset.test.js
node --check worker/src/index.js
node --check worker/src/production-worker.js
node --check worker/src/password-reset.js
node worker/scripts/verify-production-worker.mjs
```

All tests use an in-memory SQLite fixture and synthetic identities. They do not call
production endpoints or modify production D1 data.
