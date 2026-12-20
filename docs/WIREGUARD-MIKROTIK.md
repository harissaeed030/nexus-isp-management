# NEXUS WireGuard VPN — MikroTik RouterOS 7.25.3

## Architecture
NEXUS is hosted software and cannot open a TCP connection directly to a local router. Use a public VPS as the WireGuard endpoint. The MikroTik initiates an outbound tunnel to the VPS. A fixed read-only gateway runs on that same VPS, reaches the router's private WireGuard IP, and is exposed to the Cloudflare Worker only through an outbound Cloudflare Tunnel. The Worker never receives arbitrary RouterOS commands or private router credentials. Expose only the chosen WireGuard UDP port publicly; never expose RouterOS API, WinBox, SSH or WebFig.

## Hardware
MikroTik RB750Gr3, RouterOS 7.25.3.

## Safe manual provisioning
1. Back up the router. Inspect `/interface wireguard print`, `/interface wireguard peers print`, and `/ip address print`.
2. Generate a new interface key on the router and choose a unique interface name. The example below is only valid if `wg-nexus` does not already exist:
   ```routeros
   /interface wireguard add name=wg-nexus listen-port=51821 mtu=1420
   /interface wireguard print detail where name=wg-nexus
   ```
3. Copy the router's public key to NEXUS. Keep its private key on the router.
4. Review the NEXUS peer preview. It shows the assigned /32 address and VPS public peer information. It does not execute commands.
5. After explicit owner/admin approval, manually apply only the reviewed commands, changing interface/address values where needed. Stop if an interface, peer, key or address conflicts with existing configuration.
6. Configure the reciprocal VPS peer with the router public key and assigned IP. Add only the required routes and firewall forwarding. Do not open management ports publicly.
7. Verify `/interface wireguard peers print detail` and a recent `last-handshake`.

The UI approval records consent only; it does not silently provision RouterOS. The current integration deliberately leaves existing router configuration untouched.

## VPS gateway and handshake observer

The VPS service is implemented in [gateway/README.md](../gateway/README.md). It runs on the WireGuard VPS, binds to loopback, uses Cloudflare Tunnel for HTTPS ingress from the hosted Worker, and connects to the MikroTik only through its private WireGuard address using RouterOS API-SSL and a dedicated read-only account.

The gateway also polls `wg show wg0 dump` every 60 seconds. It discards the interface private key and peer preshared keys, then posts only each peer's public key, observed handshake timestamp and endpoint to the production Worker endpoint `/api/wireguard/agent/handshake`. Configure a separate random `NEXUS_WG_AGENT_TOKEN` in the Worker and VPS. The callback does not accept private keys or execute RouterOS commands.

For production, the Worker also requires `NEXUS_WG_GATEWAY_URL`, `NEXUS_WG_GATEWAY_TOKEN`, and `NEXUS_WG_GATEWAY_ROUTER_ID`. Keep production and staging values isolated. A dashboard status request is successful only after the VPS gateway makes a live read-only RouterOS connection through the private tunnel.

## Security and limitations
- NEXUS stores public keys only. Router and VPS private keys remain on their respective endpoints.
- WireGuard management endpoints are owner/admin only; changes and handshake observations are logged.
- Keep the observer token in the server secret manager, not source control.
- Restrict backend-to-router traffic to private tunnel routes and fixed source addresses.
- The backend cannot use a router's private VPN IP until its hosting environment has a route into the tunnel.
- An endpoint configured, peer created or peer approved is not proof of connectivity. Only an actual recent handshake is.
- Existing read-only MikroTik integration remains separate and unchanged.
