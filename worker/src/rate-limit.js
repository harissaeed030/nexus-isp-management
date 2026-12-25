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

  // D1 batch serializes the cleanup and conditional INSERT as one transaction.
  // The INSERT occurs only while both counters are below their limits, so
  // concurrent requests cannot overrun the threshold and blocked traffic
  // cannot grow the table with rejected-attempt rows.
  const results = await db.batch([
    db.prepare("DELETE FROM login_attempts WHERE attempted_at < datetime('now','-1 day')"),
    db.prepare(`INSERT INTO login_attempts(id,ip_address,email)
      SELECT ?,?,?
      WHERE (SELECT COUNT(*) FROM login_attempts WHERE ip_address=? AND attempted_at>=datetime('now',?)) < ?
        AND (SELECT COUNT(*) FROM login_attempts WHERE email=? AND attempted_at>=datetime('now',?)) < ?`)
      .bind(id, ipKey, identityKey, ipKey, ipWindow, ipLimit, identityKey, keyWindow, keyLimit)
  ]);

  const allowed = Number(results?.[1]?.meta?.changes || 0) === 1;
  return { id: allowed ? id : null, allowed };
}

export async function releaseRateLimitReservation(db, id) {
  if (typeof id !== "string" || !id) return;
  await db.batch([db.prepare("DELETE FROM login_attempts WHERE id=?").bind(id)]);
}
