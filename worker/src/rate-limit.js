// Atomic D1-backed rate-limit reservations shared by Worker authentication flows.
function windowModifier(minutes) {
  const value = Math.max(1, Math.min(43200, Math.floor(Number(minutes) || 15)));
  return "-" + value + " minutes";
}

export async function reserveRateLimit(db, {
  ip = "unknown",
  key = "unknown",
  namespace = "auth",
  ipLimit = 30,
  keyLimit = 10,
  ipWindowMinutes = 15,
  keyWindowMinutes = 15
} = {}) {
  const id = crypto.randomUUID();
  const ipKey = namespace + ":" + String(ip || "unknown").slice(0, 128);
  const identityKey = namespace + ":" + String(key || "unknown").slice(0, 254);
  const ipWindow = windowModifier(ipWindowMinutes);
  const keyWindow = windowModifier(keyWindowMinutes);

  // D1 batch runs these statements atomically. The inserted reservation is
  // visible to both count queries before any password hashing or DB lookup.
  const results = await db.batch([
    db.prepare("DELETE FROM login_attempts WHERE attempted_at < datetime('now','-1 day')"),
    db.prepare("INSERT INTO login_attempts(id,ip_address,email) VALUES(?,?,?)").bind(id, ipKey, identityKey),
    db.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE ip_address=? AND attempted_at>=datetime('now',?)").bind(ipKey, ipWindow),
    db.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE email=? AND attempted_at>=datetime('now',?)").bind(identityKey, keyWindow)
  ]);

  const ipCount = Number(results?.[2]?.results?.[0]?.n || 0);
  const keyCount = Number(results?.[3]?.results?.[0]?.n || 0);
  return { id, allowed: ipCount <= ipLimit && keyCount <= keyLimit, ipCount, keyCount };
}

export async function releaseRateLimitReservation(db, id) {
  if (typeof id !== "string" || !id) return;
  await db.prepare("DELETE FROM login_attempts WHERE id=?").bind(id).run();
}
