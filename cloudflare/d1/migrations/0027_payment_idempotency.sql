-- Additive payment request idempotency.
-- Existing payment rows are preserved; legacy rows retain a NULL key hash.
ALTER TABLE payments ADD COLUMN idempotency_key_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_org_idempotency
  ON payments(organization_id, idempotency_key_hash)
  WHERE idempotency_key_hash IS NOT NULL AND idempotency_key_hash <> '';
