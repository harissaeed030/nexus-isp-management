-- NEXUS D1 migration 0027: support ticket assignment lifecycle metadata.
-- This is deliberately separate from the local SQLite migration 013.
-- Existing D1 fields assigned_to and resolution are retained for API compatibility.
-- Apply only after backup + disposable staging rehearsal; do not run against production directly.

ALTER TABLE support_tickets ADD COLUMN assigned_at TEXT;
ALTER TABLE support_tickets ADD COLUMN resolved_at TEXT;

CREATE INDEX IF NOT EXISTS idx_support_tickets_org_assignee_status
  ON support_tickets(organization_id,assigned_to,status,created_at);

CREATE TRIGGER IF NOT EXISTS trg_support_ticket_assignee_org_insert
BEFORE INSERT ON support_tickets
WHEN NEW.assigned_to IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM users
    WHERE id=NEW.assigned_to AND organization_id=NEW.organization_id
  ) THEN RAISE(ABORT,'support ticket assignee organization mismatch') END;
END;

CREATE TRIGGER IF NOT EXISTS trg_support_ticket_assignee_org_update
BEFORE UPDATE OF organization_id,assigned_to ON support_tickets
WHEN NEW.assigned_to IS NOT NULL
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM users
    WHERE id=NEW.assigned_to AND organization_id=NEW.organization_id
  ) THEN RAISE(ABORT,'support ticket assignee organization mismatch') END;
END;

INSERT OR IGNORE INTO schema_migrations(id,name,applied_at)
VALUES(27,'0027_support_ticket_assignment_lifecycle',datetime('now'));
