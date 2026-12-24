# Backup and disaster recovery

## Status
| Item | State |
|---|---|
| Local SQLite backup/restore | Automated drill with dummy data (`backend/scripts/backup-drill.test.js`) |
| D1 export/import | Rehearsed on **local** D1 only (`python3 worker/scripts/d1-restore-drill.py`) |
| Restore on Cloudflare's hosted D1 | **Not tested** |
| Scheduled D1 backup | Script tested against **local** D1 (`python3 worker/scripts/d1-backup-test.py`). Not yet run against hosted D1, not yet scheduled |

## Targets (proposed, owner to approve)
| Scenario | RPO (data you may lose) | RTO (time to recover) | Basis |
|---|---|---|---|
| D1 bad write, within Time Travel window | minutes | 1 hour | Time Travel; 7 days on Free. Unrehearsed |
| D1 database lost, using an export | 24 hours | 4 hours | Needs the daily D1 job below. Not met until it is scheduled |
| Local SQLite | 24 hours | 1 hour | Needs the daily cron job below and an off-device copy |

## Local SQLite
Daily at 02:00 (from `backend/`): `0 2 * * * cd /path/to/backend && npm run db:backup:scheduled`
Settings: `BACKUP_DIR`, `BACKUP_RETENTION` (default 14), `BACKUP_ALERT_WEBHOOK` (optional). Check `last-status.json`.
A job that never runs sends no alert, so check the date in that file weekly.
Keep a copy on a second device, including each `.manifest.json`.

Restore: **stop the server**, then `npm run db:restore -- ./backups/FILE.sqlite`. A damaged live file is kept as `*.damaged-*`.

## D1
Daily job, from the repository root on your own computer after `npx wrangler@4.40.0 login`:
`0 3 * * * cd /path/to/repo && python3 worker/scripts/d1-backup.py --database nexus-saas-db --config worker/wrangler.production.toml --out ~/nexus-d1-backups`
Run it once by hand first. It exports, imports the copy into a temporary local database, writes a SHA-256 and keeps 14. Set `BACKUP_ALERT_WEBHOOK` for failure alerts. The computer must be on at that time.

Manual restore:
1. Point-in-time (changes the live database; get approval first): `wrangler d1 time-travel info DB`, record the current bookmark, then `wrangler d1 time-travel restore DB --timestamp=...`.
2. Export (read-only, can briefly block queries): `wrangler d1 export nexus-saas-db --remote --output=export.sql`
3. Reorder: `python3 worker/scripts/d1-reorder-dump.py export.sql restore.sql` (a raw export failed to import into an empty database in the drill).
4. Create a **new** database (`wrangler d1 create nexus-restore-test`), then `wrangler d1 execute nexus-restore-test --remote --file=restore.sql`. Never import into production.
5. Compare row counts and run `PRAGMA foreign_key_check`.

Exports contain customer data. **Never commit them or upload them as GitHub Actions artifacts: this repository is public.** Record a SHA-256 of each export; a file cut at a statement boundary is not otherwise detectable.
