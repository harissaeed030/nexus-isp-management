-- Migration 014: enforce tenant ownership for zone-finance references on insert and update.
-- Additive triggers only; existing records are not rewritten.
CREATE TRIGGER IF NOT EXISTS trg_customer_zone_tenant_insert
BEFORE INSERT ON customers
WHEN NEW.coverage_area_id IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM coverage_areas
    WHERE id=NEW.coverage_area_id AND tenant_id=NEW.tenant_id
  ) THEN RAISE(ABORT,'customer area tenant mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_zone_expense_tenant_update
BEFORE UPDATE OF tenant_id,coverage_area_id,actor_user_id ON zone_expenses
BEGIN
  SELECT CASE WHEN NEW.coverage_area_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM coverage_areas
    WHERE id=NEW.coverage_area_id AND tenant_id=NEW.tenant_id
  ) THEN RAISE(ABORT,'expense area tenant mismatch') END;
  SELECT CASE WHEN NEW.actor_user_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM users
    WHERE id=NEW.actor_user_id AND tenant_id=NEW.tenant_id
  ) THEN RAISE(ABORT,'expense actor tenant mismatch') END;
END;
