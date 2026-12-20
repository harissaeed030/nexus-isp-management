-- WireGuard control-plane inventory. No existing RouterOS interfaces or peers are modified.
CREATE TABLE IF NOT EXISTS wireguard_sites (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
 endpoint_host TEXT NOT NULL, endpoint_port INTEGER NOT NULL DEFAULT 51820 CHECK(endpoint_port BETWEEN 1 AND 65535),
 server_public_key TEXT NOT NULL, address_pool TEXT NOT NULL DEFAULT '10.77.0.0/24',
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS wireguard_peers (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 site_id TEXT NOT NULL REFERENCES wireguard_sites(id) ON DELETE CASCADE,
 router_id TEXT REFERENCES routers(id) ON DELETE SET NULL, name TEXT NOT NULL,
 public_key TEXT NOT NULL, assigned_ip TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','online','offline','revoked')),
 provisioning_approved_at TEXT, last_handshake_at TEXT, last_endpoint TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(site_id,public_key), UNIQUE(site_id,assigned_ip)
);
CREATE TABLE IF NOT EXISTS wireguard_events (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 peer_id TEXT REFERENCES wireguard_peers(id) ON DELETE SET NULL,
 event_type TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_wg_peers_tenant ON wireguard_peers(tenant_id,status);
CREATE INDEX IF NOT EXISTS idx_wg_events_tenant ON wireguard_events(tenant_id,created_at);

-- The observer identifies a peer by public key alone; enforce unambiguous global identity.
CREATE UNIQUE INDEX IF NOT EXISTS idx_wg_peer_public_key_global ON wireguard_peers(public_key);
