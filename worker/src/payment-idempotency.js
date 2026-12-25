const MAX_IDEMPOTENCY_KEY_LENGTH = 120;
const SAFE_IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;

export function readPaymentIdempotencyKey(request, body = {}) {
  const header = request?.headers?.get?.("Idempotency-Key");
  const candidate = header ?? body.idempotency_key ?? body.idempotencyKey ?? "";
  if (typeof candidate !== "string") {
    return { key: null, error: "Idempotency-Key must be a string." };
  }
  const key = candidate.trim();
  if (!key) return { key: null, error: null };
  if (key.length > MAX_IDEMPOTENCY_KEY_LENGTH || !SAFE_IDEMPOTENCY_KEY.test(key)) {
    return {
      key: null,
      error: "Idempotency-Key must be 1–120 characters using letters, numbers, dot, underscore, colon or hyphen."
    };
  }
  return { key, error: null };
}

export async function hashPaymentIdempotencyKey(key) {
  if (typeof key !== "string" || !key) throw new TypeError("A non-empty idempotency key is required.");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function publicPayment(payment) {
  if (!payment || typeof payment !== "object") return payment;
  const { idempotency_key_hash: _internalIdempotencyHash, ...safe } = payment;
  return safe;
}
