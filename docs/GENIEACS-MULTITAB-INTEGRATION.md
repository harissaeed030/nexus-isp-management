# GenieACS Multitab integration — NEXUS

Status: architecture and integration baseline. This document does not claim a GenieACS server is installed, connected, or production-tested.

## Decision

Run GenieACS as a separate ACS service and integrate it with NEXUS through the authenticated NBI API. Do not copy GenieACS core/UI source into the proprietary NEXUS application, proxy the full GenieACS administrator UI as if it were a NEXUS page, or expose the NBI port directly to the public internet.

The upstream `s4lfanet/Genieacs-Multitab` repository is an MIT-licensed configuration/UI enhancement package for GenieACS 1.2.x. Its own README describes MongoDB-backed Config, Virtual Parameters and Provisions, with optional UI branding changes. GenieACS itself is a separate AGPLv3 project. Keep these components and their license notices separate; obtain legal review before distributing a combined or modified GenieACS deployment.

Upstream references:
- https://github.com/s4lfanet/Genieacs-Multitab
- https://github.com/genieacs/genieacs
- https://genieacs.readthedocs.io/en/stable/installation-guide.html

## Existing NEXUS integration (local backend)

The local Node.js/SQLite backend already has:
- `backend/migrations/005_tr069_genieacs.sql`: tenant-scoped ACS connections, TR-069 device inventory and audit records.
- `backend/src/services/genieacs-adapter.js`: server-side NBI client with timeout/retry limits, Basic/Bearer authentication, device listing, parameter reads, connection requests, reboot and parameter-write methods. Password-like parameter values are redacted when flattening device data.
- `backend/src/routes/tr069.routes.js`: tenant-scoped connection CRUD, connection test, inventory sync, parameter reads and device actions. ACS credentials are encrypted at rest using AES-256-GCM and `ACS_CREDENTIAL_KEY`.
- `backend/scripts/tr069-adapter.test.js`: adapter and default-off write-flag tests.

TR-069 mutating operations remain disabled unless `NEXUS_TR069_WRITES_ENABLED=true`. Do not enable this flag before lab acceptance. The local backend is a separate SQLite development/test application; it is not the Cloudflare production Worker or production D1 database.

## Current hosted Worker implementation

The Cloudflare D1 production Worker already contains the ACS/TR-069 API handlers and the `index.html` frontend already has a TR-069 / ACS page. The hosted routes include:
- `GET/POST /api/acs/connections`
- `POST /api/acs/connections/:id/test` and `/sync`
- `GET /api/tr069/devices`, `/api/tr069/devices/:id/parameters`, and `/api/tr069/audit-logs`
- `POST /api/tr069/devices/:id/diagnostics`, `/reboot`, and `/wifi`

Connection secrets are encrypted in D1 using the Worker secret-derived AES-GCM key. Device list output derives online/offline state from the last Inform timestamp; parameter trees redact password, token, secret, PSK and related values.

**Safety correction in this integration branch:** both staging and production Workers now use `NEXUS_TR069_WRITES_ENABLED` as an explicit server-side gate for mutating GenieACS tasks (`reboot`, `setParameterValues`, `addObject`, `deleteObject`, `factoryReset`, and `download`). The flag must be exactly `true`; missing, false or any other value blocks these tasks with HTTP 423. Read/refresh diagnostics remain available. Reboot now propagates the blocked response rather than returning a false success. The hosted Worker additionally restricts reboot and Wi-Fi changes to owner/admin roles, even if a technician has general TR-069 management permission. Keep the flag unset or set to `false` until a lab test and owner approval are complete.

The browser UI is an existing ACS management page, not yet a pixel-identical embedded GenieACS Multitab UI. GenieACS-Multitab is installed on the separate GenieACS UI service; NEXUS uses NBI for inventory and approved operations. A richer NEXUS device detail tab experience remains a frontend enhancement.

## Target topology

```
ONT / CPE -- CWMP (HTTPS where supported) --> GenieACS CWMP :7547
                                                |
                                                +--> MongoDB (private network only)
                                                |
NEXUS server-side adapter -- authenticated --> GenieACS NBI :7557
                                                |
                                                +--> GenieACS UI :3000 (operator-only access)
                                                +--> File service :7567 (only when firmware delivery is configured)
```

- Keep MongoDB and NBI private; do not publish ports 27017 or 7557 directly.
- Place a TLS reverse proxy/VPN in front of the operator UI and device-facing endpoints as appropriate.
- NBI access must be restricted to the NEXUS server or a private management network, with a dedicated least-privilege account and strong credentials.
- Never place NBI credentials, CWMP credentials, UI JWT secrets or bot tokens in browser code, Android builds, logs or Git.
- Do not use the upstream Android/NBI proxy setup as a substitute for NEXUS tenant authorization. The upstream docs warn that an unguarded NBI `/users` endpoint can disclose UI password hashes; verify the installed GenieACS version and deny that endpoint at the network/proxy boundary.

## Multitab package installation policy

Before installing on a live ACS:
1. Provision a separate staging GenieACS 1.2.x instance and isolated MongoDB database.
2. Pin and record the exact upstream commit; review its MIT LICENSE and the separate GenieACS AGPLv3 obligations.
3. Run `bash scripts/install.sh --dry-run` first on the staging host.
4. Back up MongoDB collections `config`, `virtualParameters`, `provisions` and `presets`; retain a tested restore path.
5. Review all proposed Config/VP/Provision/Preset changes. The upstream installer changes GenieACS UI Config and can replace existing `ui.*` customization. Do not use `--overwrite` on an existing service without an explicit reviewed diff.
6. Keep ONT-changing provisions and presets disabled. In particular, do not install ACS URL/credentials, remote-web, forced-admin-password, bridge, uplink or PPPoE provisions globally.
7. Install on staging, confirm the GenieACS UI is healthy, then test with one lab ONT per supported vendor/model/firmware.
8. Only schedule a production rollout after backup restore and device acceptance pass.

Do not execute the upstream installer from a NEXUS build, Cloudflare Worker, browser request, or customer portal.

## NEXUS data and action boundaries

- Map each ACS connection and device to one NEXUS tenant and one NEXUS customer/ONU inventory record. Serial number alone is not a sufficient authorization boundary; verify uniqueness within the tenant and ACS connection.
- Use NEXUS server-side routes only. Never call NBI directly from customer browsers.
- Keep customer portal access read-only by default and restrict a customer to their own linked ONT.
- Treat `lastInformAt` as a freshness timestamp; an old Inform must show stale/offline, not live/online.
- A queued GenieACS task is not proof the ONT applied the change. Verify a later Inform/readback and expose queued, completed, failed and timed-out states distinctly.
- Redact PPPoE/Wi-Fi/admin passwords and secrets from parameter snapshots, API responses, audit logs, exports and AI context.
- Require owner approval and a fresh confirmation for reboot, Wi-Fi credential changes, firmware upgrades, factory reset, WAN/PPPoE and ACS credential changes. Factory reset and remote-web exposure should remain unavailable by default.
- Preserve tenant checks and permission checks on every device, task and parameter endpoint; test cross-tenant IDs explicitly.

## Acceptance checklist

- [ ] GenieACS 1.2.x staging service installed with TLS, private MongoDB, rotated UI JWT secret and service account.
- [ ] NBI reachable only from the NEXUS server/private management network.
- [ ] `/users` and all unneeded NBI endpoints denied at the proxy boundary.
- [ ] Multitab installer dry-run reviewed; backup and restore tested.
- [ ] UI, Virtual Parameters and default read-only provisions installed on staging.
- [ ] Huawei, ZTE, FiberHome and Nokia model/firmware paths verified against lab devices; do not infer universal parameter support from brand alone.
- [ ] NEXUS connection test and device inventory sync pass with sanitized fixtures and a real staging ACS.
- [ ] Device-to-customer mapping and tenant-isolation tests pass.
- [ ] RX optical power, uptime, WAN/PPPoE, SSID and client counts are read from verified vendor-specific parameters.
- [ ] Reboot/Wi-Fi writes remain disabled until explicit owner-approved lab sign-off.
- [ ] Task completion is verified by device readback, not merely HTTP 200 or task enqueue.
- [ ] Production rollout has a maintenance window, backup, rollback and operator acceptance.

## Environment configuration

Set secrets only in the relevant server secret store. Example variable names for the local backend:

- `ACS_CREDENTIAL_KEY`: random 32-byte hex key used for AES-256-GCM encryption of stored ACS credentials.
- `NEXUS_TR069_WRITES_ENABLED=false`: keep mutating operations disabled in both hosted Worker and local backend.
- ACS NBI URL and dedicated account credentials: configure through the authenticated NEXUS ACS connection screen/API, never commit them.

The ACS server address, domain, TLS certificate, test ONT model/firmware and deployment host have not yet been provided. Therefore no live connection, installation, device control or deployment is claimed by this integration baseline.
