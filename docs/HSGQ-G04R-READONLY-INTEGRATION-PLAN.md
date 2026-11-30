# HSGQ-G04R Read-Only Integration Plan

**Status:** Discovery complete; live hardware compatibility remains conditional.  
**Target OLT:** HSGQ-G04R  
**Reported firmware:** IGD_V1.0.18C_Rel.  
**Billing:** Out of scope.  
**Safety mode:** Read-only; no configuration writes or deployment.

## Findings

### NEXUS today

The existing `HsgqG04rAdapter` is deliberately inventory-only. It advertises no live status, optical levels, alarms, or configuration writes, and its connection/read methods fail closed until vendor protocol details are verified. Keep this behaviour as the default.

The hosted NEXUS release notes also say the network connector must remain disabled until real-device tests and security gates pass. The local SQLite app and Cloudflare Worker/D1 app are separate environments; do not assume their data or releases are interchangeable.

The local MikroTik API routes already include live PPPoE create/update/suspend/restore operations. This branch adds a fail-closed guard: those live writes return HTTP 423 unless `NEXUS_ROUTER_WRITES_ENABLED=true` is deliberately set by an operator. The example environment sets it to `false`. Read-only status and inventory routes are not disabled by this guard. Do not enable the flag for the production router during the current phase.

### KusumaVision HSGQ driver

The current KusumaVision source contains an HSGQ driver for genuine Shenzhen HS Fiber devices reporting enterprise OID `1.3.6.1.4.1.50224`. It has GPON and EPON table paths and is explicitly marked experimental / not verified on the maintainer's own test OLT.

The driver excludes HSGQ-labelled OEM units reporting enterprise `12170`. Its documented GPON OID examples are based largely on G02ID / G04ID firmware; the user's reported G04R firmware `IGD_V1.0.18C_Rel.` is not enough to establish that the same OID tables are present.

Important security restriction: do not walk the entire HSGQ enterprise tree or the sensitive `.3.1.1` / `.3.1.5` subtrees. The KusumaVision guide warns that credentials may be exposed through those tables. If an authorized read-only diagnostic is later performed, use only the exact documented scalar GETs and narrowly scoped ONU/optics table columns; never collect raw full walks or place credentials in logs/issues.

The KusumaVision web API path uses plain HTTP according to its own guide. Do not expose the OLT web interface publicly; use a private management VLAN or VPN. Do not enable its write actions for this integration phase.

## Compatibility decision

| Component | Current assessment |
|---|---|
| HSGQ-G04R hardware family | OLT supports management protocols, but this does not prove driver compatibility |
| Firmware IGD_V1.0.18C_Rel. | Exact match to tested driver firmware not established |
| KusumaVision HSGQ driver | Conditional candidate only if SNMP identity confirms enterprise 50224 and the expected tables respond |
| NEXUS HSGQ adapter | Inventory-only stub; live SNMP/API not implemented |
| Live ONU state / RX power / alarms | Not yet verified on this exact OLT |
| ONU reboot / rename / provisioning | Disabled and out of scope |

**Required identity evidence:** numeric SNMP `sysObjectID.0` and `sysDescr.0` values from the OLT. A cloud login URL is not an SNMP sysObjectID. Never ask the user to share SNMP community strings, passwords, tokens, or raw SNMP walks.

## Proposed integration boundary

1. Keep NEXUS as the system of record for tenants, customers, PPPoE records, and application permissions.
2. Keep KusumaVision as an optional, separate OLT/NMS service if it is later deployed on a supported Linux host. Do not merge its Laravel/PHP/PostgreSQL/Redis stack into the Node.js + SQLite NEXUS backend.
3. Add a NEXUS-side, server-only read-only connector only after the exact G04R identity and table layout are verified. Prefer a documented, authenticated private API boundary; if no safe API is available, implement a separately tested SNMP read adapter with explicit OID allow-lists.
4. First expose only OLT reachability, PON inventory/state, ONU identity/state, and RX levels. Store timestamps and provenance; treat unknown status as unknown, not offline.
5. Enforce tenant-scoped authorization, credential encryption, private network routing, request timeouts, rate limits, audit events, and redaction of secrets.
6. Keep all write methods absent or hard-disabled. Any later write capability must be a separate reviewed change with an explicit operator approval step and a test ONU.

## Release gates

- [ ] Confirm numeric `sysObjectID.0` and `sysDescr.0` (no secrets).
- [ ] Confirm actual PON technology and whether enterprise 50224 is reported.
- [ ] Verify the expected GPON table/optics columns on this exact firmware using a narrow, read-only test.
- [ ] Confirm results against the OLT web UI for one test ONU and one PON.
- [ ] Add automated parser/timeout/redaction/tenant-isolation tests.
- [ ] Run NEXUS backend checks and tests on the feature branch.
- [ ] Review backup and rollback plan before any deployment.
- [ ] Obtain separate approval before connecting to production OLT or enabling any write operation.

## Files inspected

- NEXUS `backend/src/services/olt-adapters.js`
- NEXUS `backend/src/routes/olt.routes.js`
- NEXUS `backend/src/services/genieacs-adapter.js`
- KusumaVision `app/Support/SmartOltSupport.php`
- KusumaVision `app/Services/Hsgq/HsgqSnmpService.php`
- KusumaVision `app/Services/Hsgq/HsgqWebClient.php`
- KusumaVision `docs/SMARTOLT_HSGQ_GUIDE.md`
- KusumaVision `docs/handbook/20-genieacs-tr069.md`

This is a source review and integration plan, not a live hardware certification. No customer records, router/OLT configuration, production database, or production deployment was changed.
