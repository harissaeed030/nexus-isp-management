# NEXUS private WireGuard router gateway

This service is an optional, read-only bridge for the hosted Cloudflare Worker. It runs on the same VPS that terminates the WireGuard tunnel. The MikroTik RB750Gr3 initiates the WireGuard tunnel outbound; the gateway reaches the router using its private tunnel address. The Cloudflare Worker calls the gateway over a Cloudflare Tunnel HTTPS hostname. No MikroTik API/Winbox/SSH port is exposed publicly, and no always-on connector is required at the ISP premises.

## Security model

- The gateway binds to `127.0.0.1` by default. Cloudflare Tunnel makes an outbound connection from the VPS to Cloudflare; do not publish TCP 8728/8729 or the gateway listener directly.
- The gateway accepts only authenticated GET requests for `/health` and `/v1/router/status`. It has no arbitrary RouterOS command, host, port, or path proxy.
- Use a dedicated RouterOS account with read-only policy. Use RouterOS API over TLS (8729), validate the router certificate, and restrict the account to the gateway's WireGuard source address.
- Keep the gateway bearer token, RouterOS password and private keys in VPS/Cloudflare secret stores, never in Git or frontend configuration.
- The Cloudflare Worker route is owner/admin-only and checks that the requested router ID belongs to the authenticated organization and matches `NEXUS_WG_GATEWAY_ROUTER_ID`.
- Status response contains public keys, endpoint metadata, interface metadata and handshake timestamps only. No private key or RouterOS credential is returned.
- The gateway does not create, modify, or delete RouterOS interfaces, addresses, peers, firewall rules, users, or routes.

## VPS setup

Requirements: Node.js 22.13+, WireGuard installed and active, sudo, a WireGuard peer for the MikroTik, and a Cloudflare Tunnel connector (`cloudflared`) already authenticated.

1. Clone the NEXUS repository on the VPS and install no additional npm dependencies for the gateway.
2. Configure a dedicated read-only RouterOS user and API-SSL access manually after reviewing the current RB750Gr3 configuration. Do not enable plaintext API 8728.
3. Generate separate random URL-safe secrets with `openssl rand -hex 32` and create a root-owned environment file outside the repository. Example variable names (replace values locally; do not commit them):

```sh
BIND_HOST=127.0.0.1
PORT=8787
NEXUS_WG_GATEWAY_TOKEN=<random-secret-at-least-32-characters>
MIKROTIK_WG_HOST=10.77.0.2
MIKROTIK_WG_API_PORT=8729
MIKROTIK_WG_USERNAME=nexus-readonly
MIKROTIK_WG_PASSWORD=<routeros-read-only-password>
WG_INTERFACE=wg0
NEXUS_WG_AGENT_URL=https://nexus-saas-api.harissaeed030.workers.dev/api/wireguard/agent/handshake
NEXUS_WG_AGENT_TOKEN=<separate-random-observer-token>
```

4. On the MikroTik, first inspect `/ip service print detail`, certificates, users and firewall input rules. After explicit approval, provision a dedicated RouterOS group with only read/API permissions and a dedicated account restricted to the VPS WireGuard address. Use API-SSL on TCP 8729 with a certificate whose SAN matches the private VPN IP. Do not enable plaintext API 8728 or replace existing service settings. If any required object/name already exists, stop and review rather than overwrite it.
5. Allow the gateway service account to execute only the read-only WireGuard query. Confirm the path with `command -v wg`, then create a sudoers drop-in with `visudo -f /etc/sudoers.d/nexus-wg-gateway` containing exactly (replace the account name if needed): `nexus-wg-gateway ALL=(root) NOPASSWD: /usr/bin/wg show wg0 dump`. Do not grant general sudo or allow `wg set`. If you change the interface name, update the exact sudoers command and the `WG_INTERFACE` setting together.
6. Run `cd gateway && node server.js` under that dedicated unprivileged system user and a process supervisor. Restrict file permissions on the environment file.
7. Configure Cloudflare Tunnel ingress for a dedicated hostname to `http://127.0.0.1:8787`; retain a final 404 rule. Do not add a public VPS firewall rule for 8787 or RouterOS ports.
8. Test `GET https://<gateway-host>/health` with the bearer token, then `GET /v1/router/status`. A successful response verifies a live read-only RouterOS API connection through the private tunnel; it does not by itself verify the WireGuard handshake.
9. The VPS gateway polls `wg show wg0 dump` every 60 seconds, strips the interface private key and peer preshared keys from memory/output, and posts only public-key/handshake metadata to the Worker observer endpoint. The observer endpoint token must match `NEXUS_WG_AGENT_TOKEN`; it is separate from the gateway request token.
10. Configure Worker secrets/vars separately in production and staging:
   - `NEXUS_WG_GATEWAY_URL`: HTTPS Cloudflare Tunnel hostname.
   - `NEXUS_WG_GATEWAY_TOKEN`: same random gateway token.
   - `NEXUS_WG_GATEWAY_ROUTER_ID`: exact D1 `network_devices.id` for the router assigned to this gateway.
   Never copy production secrets to staging. Set `NEXUS_WG_AGENT_TOKEN` on each Worker to the corresponding gateway observer token.

## Tests

From `backend/`, run `npm run gateway:check` and `npm run gateway:test`. Tests use a fake RouterOS adapter; they do not contact or change the live router.

## Operational limitation

This is a one-router gateway instance configured by VPS environment variables. Deploy a separate isolated gateway/token per router or implement an explicit, audited router registry before supporting multiple routers. Do not route arbitrary tenant-supplied hosts through this service. Production gateway operation is not active until the VPS, WireGuard tunnel, Cloudflare Tunnel, secrets, and RB750Gr3 read-only API account are configured and a live status check succeeds.
