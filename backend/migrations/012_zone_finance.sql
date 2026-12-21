-- Migration 012: explicit customer zone assignment and zone expense tracking.
ALTER TABLE customers ADD COLUMN coverage_area_id TEXT REFERENCES coverage_areas(id);
CREATE INDEX IF NOT EXISTS idx_customers_tenant_zone ON customers(tenant_id,coverage_area_id);
CREATE TABLE IF NOT EXISTS zone_expenses(
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 coverage_area_id TEXT,
 amount_pkr INTEGER NOT NULL CHECK(amount_pkr>0),
 category TEXT NOT NULL,
 description TEXT NOT NULL,
 reference TEXT,
 incurred_at TEXT NOT NULL,
 actor_user_id TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(coverage_area_id) REFERENCES coverage_areas(id),
 FOREIGN KEY(actor_user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_zone_expenses_tenant_date ON zone_expenses(tenant_id,incurred_at);
CREATE INDEX IF NOT EXISTS idx_zone_expenses_tenant_area ON zone_expenses(tenant_id,coverage_area_id);
CREATE TRIGGER IF NOT EXISTS task12_zone_expense_tenant BEFORE INSERT ON zone_expenses BEGIN
 SELECT CASE WHEN NEW.coverage_area_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM coverage_areas WHERE id=NEW.coverage_area_id AND tenant_id=NEW.tenant_id) THEN RAISE(ABORT,'expense area tenant mismatch') END;
 SELECT CASE WHEN NEW.actor_user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.actor_user_id AND tenant_id=NEW.tenant_id) THEN RAISE(ABORT,'expense actor tenant mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS task12_customer_zone_tenant BEFORE UPDATE OF coverage_area_id ON customers WHEN NEW.coverage_area_id IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM coverage_areas WHERE id=NEW.coverage_area_id AND tenant_id=NEW.tenant_id) THEN RAISE(ABORT,'customer area tenant mismatch') END;
END;
