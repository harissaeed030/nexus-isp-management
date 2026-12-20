# Pakistan ISP completion plan — NEXUS

Status: implementation baseline and acceptance plan, 2026-12-16.

## Scope and existing baseline

Preserve the existing multi-tenant application, customer/subscription/billing workflows, OLT/ONU inventory, MikroTik adapter, and GenieACS adapter. This branch is an additive hardening branch; it does not alter production D1 data, Cloudflare bindings, Worker deployments, or live network devices.

Target operator environment:
- Country: Pakistan
- Currency: PKR (existing billing fields store integer rupees)
- Business timezone: Asia/Karachi
- OLT: HSGQ-G04R, four GPON PON ports
- Router: MikroTik RouterOS; exact model/version to be confirmed
- ACS: GenieACS NBI; exact deployment URL and test CPE/ONT to be supplied

## Work completed in this branch

- Created a separate branch from main so existing production code and data remain untouched.
- MikroTik provisioning writes now require `NEXUS_ROUTER_WRITES_ENABLED=true`; default is disabled.
- TR-069 connection-request, reboot and Wi-Fi parameter-write actions now require `NEXUS_TR069_WRITES_ENABLED=true`; default is disabled.
- Live MikroTik adapter selection is explicit: `NEXUS_ROUTER_ADAPTER=live`. Any other value disables live RouterOS access.
- Added unit tests for the default-off feature flags.
- HSGQ-G04R adapter remains intentionally read/write disabled until firmware-specific API/CLI/SNMP details are supplied and tested.

## Module completion sequence

### 1. HSGQ-G04R OLT / ONU
- Keep inventory and 4-PON mapping available.
- Obtain the exact firmware version and official local Open API reference or SNMP MIB/OIDs from HSGQ.
- Verify authentication, endpoint paths, TLS requirements, pagination and rate limits.
- Implement read-only connection test, PON status, ONU discovery/registration, Rx optical power and alarms against a lab OLT.
- Add fixture-based tests using sanitized real device responses.
- Only after read-only acceptance, design separately permissioned ONU authorization/reboot/service-profile writes with audit logs and explicit confirmation.

No HSGQ live API endpoint, OID, CLI syntax or authentication method is guessed in this project.

### 2. MikroTik RouterOS
- Use the LAN-side connector topology described in MIKROTIK-ROUTEROS-CONNECTOR.md; do not expose API-SSL to the public internet.
- Confirm exact RouterOS version, router model, API-SSL certificate and trusted LAN host.
- Complete read-only connection, identity/resource and PPPoE active-session acceptance first.
- Add idempotent PPPoE provisioning/suspend/restore only after lab acceptance, feature flag and audit review.
- Keep customer status freshness timestamps; stale reads must not be presented as current online state.

### 3. Billing and Pakistan payments
- Retain current tenant-scoped packages, subscriptions, invoices, payments, reversals and audit trail.
- Validate billing dates in Asia/Karachi and retain PKR integer amounts consistently.
- Manual payment recording can label cash, bank, JazzCash and Easypaisa; this is not proof of gateway integration.
- A live JazzCash/Easypaisa checkout or webhook requires the operator's merchant account, current provider API documentation, sandbox credentials and signature-validation tests. Never place merchant secrets in Git or browser code.
- Add provider-specific adapters only after the merchant onboarding details are available; verify idempotency, callback signatures, amount/currency matching, duplicate callbacks and refund/reconciliation flows.

### 4. TR-069 / GenieACS
- Configure a reachable GenieACS NBI URL and dedicated least-privilege credentials.
- Test ACS reachability and inventory sync with a lab ONU/CPE that has its CWMP Inform URL configured.
- Verify manufacturer/model-specific parameter paths before exposing Wi-Fi or reboot actions.
- Check ACS task queue acceptance separately from device completion; only a subsequent Inform/readback confirms completion.
- Keep device write actions disabled until the test device passes the acceptance checklist.

## Release gates

Do not enable live network writes or call the platform production-certified until all applicable gates pass:
1. Unit and integration test suite passes on this branch.
2. Tenant-isolation and permission tests pass for all connector routes.
3. HSGQ-G04R firmware-specific read-only lab tests pass.
4. MikroTik read-only connector acceptance passes on a non-production router.
5. GenieACS read/sync and task-completion verification pass on a test CPE.
6. Payment-provider sandbox and webhook signature/idempotency tests pass for each selected provider.
7. Staging migration rehearsal, backup/restore, Android acceptance and independent security review are complete.

## Operator information still required

- HSGQ-G04R firmware version and official API/MIB/CLI documentation.
- MikroTik model, RouterOS version and whether an always-on Linux host is available on the router LAN.
- GenieACS NBI base URL and the test ONT/CPE make, model and firmware.
- Which payment provider(s) have an active merchant account: JazzCash, Easypaisa, bank transfer, or another provider.

Never send passwords, API tokens, private keys, merchant secrets or public IP management credentials in chat or commit them to Git. Configure secrets directly in the relevant server secret store.
