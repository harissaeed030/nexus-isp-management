# NEXUS WireGuard VPN — MikroTik RouterOS 7.25.3

## Architecture
NEXUS is hosted software and cannot reach a private tunnel address unless its backend runtime has a route into that VPN. Use a public VPS as the WireGuard endpoint. Attach the NEXUS backend runtime to that private network, or expose a tightly scoped private service gateway from the backend to the VPS. The MikroTik initiates an outbound tunnel. Expose only the chosen WireGuard UDP port publicly; never expose RouterOS API, WinBox, SSH or WebFig.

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

## VPS observer
For Cloudflare production, add the Worker secret with `npx wrangler secret put NEXUS_WG_AGENT_TOKEN` in the Worker environment (use separate production/staging values). A VPS-side observer can POST `/api/v1/wireguard/agent/handshake` with bearer token `NEXUS_WG_AGENT_TOKEN` (random, at least 32 characters) and JSON fields `publicKey`, `handshakeAt` (ISO-8601), and optional `endpoint`. Read handshake metadata locally from `wg show <interface> dump`; never send private keys. Use HTTPS outbound to NEXUS. The backend considers a peer online only when the observer reports a handshake less than three minutes old.

## Security and limitations
- NEXUS stores public keys only. Router and VPS private keys remain on their respective endpoints.
- WireGuard management endpoints are owner/admin only; changes and handshake observations are logged.
- Keep the observer token in the server secret manager, not source control.
- Restrict backend-to-router traffic to private tunnel routes and fixed source addresses.
- The backend cannot use a router's private VPN IP until its hosting environment has a route into the tunnel.
- An endpoint configured, peer created or peer approved is not proof of connectivity. Only an actual recent handshake is.
- Existing read-only MikroTik integration remains separate and unchanged.
