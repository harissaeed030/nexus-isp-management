# SVF Fiber feature-parity implementation plan for NEXUS

Status: scoped implementation plan; no production data, secrets, live network devices, or deployments changed.

This plan translates the 26-page Urdu SVF Fiber ISP & Cable Management System guide into additive NEXUS work. Existing NEXUS multi-tenant boundaries, billing records, audit logs, customer portal, MikroTik safety flags, OLT/ONU inventory, and WhatsApp notification controls must be preserved.

## Existing baseline to preserve

- Hosted multi-tenant core: organizations, users/roles, customers, packages, subscriptions, invoices, payments/refunds, tickets, notifications and audit records.
- Local backend: SQLite application and separate Cloudflare Worker/D1 hosted deployment.
- MikroTik: tenant-scoped encrypted router inventory and RouterOS adapter; live writes remain disabled by default and require the trusted LAN connector and lab acceptance.
- OLT/ONU: HSGQ-G04R inventory and four-PON mapping exist; live telemetry is not verified and must not be fabricated.
- WhatsApp: template/outbox/webhook foundation exists; provider credentials and approved templates are required for delivery.
- Production remains conditional-pilot only until the documented release gates pass.

## Feature parity scope from the SVF Fiber guide

### A. Admin operations and customer accounts
- Dashboard totals: total/online/offline customers, monthly billed/collected/outstanding, today's collections, and server/license reminders.
- Customer directory search by name, phone, username; filters for all, outstanding, paid, online and offline.
- Customer profile with package, monthly bill, zone, service start/expiry, balance, payment history, device/ONU details and complaint timeline.
- Customer actions: record payment, send invoice/reminder, update package, create complaint, contact customer and request approved device actions.
- Maintain tenant-scoped authorization and immutable audit history for financial and privileged actions.

### B. Billing, collections and financial controls
- Support combined internet and cable-TV charges where configured.
- Partial and full collections, cash/bank/JazzCash/Easypaisa/manual methods, receipt history and offline-safe local queueing.
- Idempotent sync for queued offline collections; conflicts must be surfaced, never silently double-posted.
- Reconciliation by administrator, staff member and recovery worker.
- Preserve PKR integer-rupee accounting and existing invoices/payments/refunds; do not migrate or rewrite production ledgers without a separately reviewed migration and backup.

### C. Network operations
- MikroTik RouterOS: read-only connection/identity/resource/PPPoE session monitoring first; later provisioning, suspend/restore and restart only behind explicit feature flags, least-privilege credentials, audit logs and lab approval.
- OLT/PON/ONU: four-PON inventory, ONU/customer/box mapping, optical Rx/Tx dBm, last-seen and alarm history only when returned by a verified vendor adapter.
- Upstream/Mimosa: link status, signal, throughput, latency, packet loss and uptime only through a documented supported API/SNMP/SSH adapter.
- Fiber-cut/box impact: derive affected customers from verified ONU-to-box/PON mappings; label estimates and never infer a physical cut solely from stale telemetry.
- Auto-recovery: only approved, rate-limited actions with maintenance windows, retry caps, cooldowns and audit trail. No autonomous reboot based only on an “offline” label.
- Router/OLT management endpoints must remain private; use a trusted LAN connector, never expose device management ports publicly.

### D. Zones, inventory and profitability
- Zone hierarchy and customer assignment with zone-level counts, collections, arrears and online state.
- Record cable, splitter, ONU, media box and other network costs against a zone/project.
- Show investment, realized collections and cost/recovery ratio with clearly stated formulas and date ranges.
- Reuse existing coverage, inventory and movement records where possible; add only forward migrations for missing data.

### E. Staff, complaints and customer communication
- Admin, supervisor and worker roles with zone-scoped access.
- Assign complaints, track registered → assigned → on-the-way → resolved/cancelled, and timestamp every transition.
- Customer-visible ticket progress and technician notes with appropriate privacy controls.
- Staff collection summaries and accountable handover/settlement records.
- Customer portal for bills, payments, data/service status, complaints, chat and notices.
- WhatsApp templates/outbox, signed provider webhooks and delivery receipts; AI bot replies must not claim live network checks unless a fresh verified connector result exists.

### F. Reliability, security and operations
- Offline-first staff collection queue with local encryption, idempotency keys, retry/backoff and conflict review.
- Role/tenant isolation tests for every new route.
- Backup export, checksum verification and isolated restore drill before production use.
- Operational health, stale-data indicators, connector heartbeat and actionable error logs.
- Android Chrome/WebView acceptance for owner, staff and customer journeys.
- Urdu, Roman Urdu and English customer-facing strings where supported.

## Delivery sequence and acceptance gates

1. **Repository audit and baseline tests:** map existing routes, schema, UI and CI; record branch SHA and current test status.
2. **Admin/customer parity:** dashboard aggregates, customer profile actions and role-aware navigation; verify tenant isolation.
3. **Zone and finance parity:** zone reporting and cost attribution; test accounting formulas and date boundaries.
4. **Staff and complaint workflow:** assignments, transition history, staff collection reconciliation and customer-visible progress.
5. **Offline collection sync:** durable queue, idempotency, retries and conflict handling.
6. **Network read-only parity:** verified MikroTik LAN connector and vendor-specific OLT/upstream adapters; timestamp all readings and expose stale status.
7. **Controlled network actions:** separately reviewed allow-listed writes, explicit confirmation, rate limits, rollback and audit.
8. **Customer communication:** portal UX, WhatsApp provider setup, signed webhook verification and bot guardrails.
9. **Release readiness:** staging migrations, backup/restore, automated CI, Android acceptance, independent security review and production rollback plan.

## Device-specific constraints

- MikroTik target reported by operator: RB750Gr3, RouterOS 7.25.3, local deployment. Confirm API-SSL certificate and trusted LAN connector host before live tests.
- HSGQ-G04R: exact firmware and official API/MIB/CLI documentation are still required. Do not invent endpoints, OIDs or commands.
- Mimosa and Zal Pro: exact model/API/credentials and permitted integration method are required before live status or account sync can be claimed.
- WireGuard: manage peers/configuration through a separately permissioned module; keep private keys server-side and never return them in API responses.

## Non-goals for this branch

- No production D1 writes, schema rebuilds, production deployment, live router/OLT commands, payment gateway activation or secret changes.
- No claims of production certification based solely on repository changes or mocked tests.
- No guessed provider APIs, device commands, credentials, customer data or telemetry.

## Definition of done

A feature is complete only when its schema/API/UI, authorization, audit trail, automated tests, operator configuration instructions and staging evidence all exist. Hardware-dependent items additionally require successful tests on the named lab hardware.