-- Migration 013: support ticket ownership and resolution workflow.
-- Additive only; existing tickets remain open/unassigned and retain their history.
ALTER TABLE support_tickets ADD COLUMN assigned_to_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE support_tickets ADD COLUMN assigned_at TEXT;
ALTER TABLE support_tickets ADD COLUMN resolved_at TEXT;
ALTER TABLE support_tickets ADD COLUMN resolution_note TEXT;
CREATE INDEX IF NOT EXISTS idx_tickets_tenant_assignee_status
  ON support_tickets(tenant_id,assigned_to_user_id,status,created_at);
CREATE TRIGGER IF NOT EXISTS trg_ticket_assignee_tenant_insert
BEFORE INSERT ON support_tickets WHEN NEW.assigned_to_user_id IS NOT NULL BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM users WHERE id=NEW.assigned_to_user_id AND tenant_id=NEW.tenant_id AND status='active'
  ) THEN RAISE(ABORT,'ticket assignee tenant mismatch') END;
END;
CREATE TRIGGER IF NOT EXISTS trg_ticket_assignee_tenant_update
BEFORE UPDATE OF tenant_id,assigned_to_user_id ON support_tickets WHEN NEW.assigned_to_user_id IS NOT NULL BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM users WHERE id=NEW.assigned_to_user_id AND tenant_id=NEW.tenant_id AND status='active'
  ) THEN RAISE(ABORT,'ticket assignee tenant mismatch') END;
END;
