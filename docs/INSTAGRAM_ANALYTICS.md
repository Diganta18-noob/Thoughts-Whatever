# Instagram Analytics (`@thoughts.whatever`)

Private Instagram analytics for the Thoughts Whatever admin portal (`/admin/instagram`), collected on Oracle and delivered via Ed25519-signed snapshots.

## Architecture

- **Collector (Oracle):** `/opt/thoughts-whatever/instagram-analytics` (`DynamicUser=true`, `User=tw-instagram-analytics`)
  - `tw-instagram-hub.timer` — Full report at 8:00 AM and 8:00 PM IST (`hub.py`)
  - `tw-instagram-pulse.timer` — Hourly total views/likes/comments (`hub.py --pulse`)
  - `tw-instagram-live.service` — Continuous 30s live view counter (`live.py`, slows to 120s at >= 50% Meta allowance)
  - The full report and the pulse share `run.lock` and start together at 8 AM and 8 PM. Whichever is second waits up to 240 seconds (`LOCK_WAIT_SECONDS` in `hub.py`) for the first to finish. If the lock is still busy then, the run logs `Skipped: another run was still working` and fails, so systemd shows it as failed. Until this fix, the second run gave up at once and reported success, which skipped both full reports on 31 Dec 2026.
- **History & Backups (Oracle):** `/var/lib/private/tw-instagram-analytics/`
  - `history.sqlite3` (permanent readings), `live.sqlite3` (3-day live window), `backups/tw-instagram-YYYY-MM-DD.sqlite3.gz`
- **Encrypted Credentials (Oracle):**
  - `/etc/credstore.encrypted/tw-instagram-meta.cred` (Meta System User token)
  - `/etc/credstore.encrypted/tw-instagram-signing.cred` (Ed25519 private key)
- **Website (Next.js + Supabase Postgres):**
  - `InstagramSnapshot` table (2 rows: `"report"` and `"live"`, marked `skipBackup: true` in `src/lib/system/backup/tables.ts`)
  - Signed intake routes: `POST /api/instagram/report` and `POST /api/instagram/live` (verified via `INSTAGRAM_PUBLIC_KEY` before JSON parsing)
  - Admin pages under `/admin/instagram` (protected by `requirePermission("analytics", "read")`)

## Operations

### Check status on Oracle
```bash
systemctl status tw-instagram-live.service tw-instagram-hub.timer tw-instagram-pulse.timer
journalctl -u tw-instagram-hub -u tw-instagram-pulse -u tw-instagram-live -n 30 --no-pager
```

### Pause / Resume collection
```bash
# Pause
sudo systemctl stop tw-instagram-live.service tw-instagram-hub.timer tw-instagram-pulse.timer
sudo systemctl disable tw-instagram-live.service tw-instagram-hub.timer tw-instagram-pulse.timer

# Resume
sudo systemctl enable --now tw-instagram-hub.timer tw-instagram-pulse.timer tw-instagram-live.service
```

### Verify or restore a backup
```bash
# Verify a compressed backup
sudo python3 -B /opt/thoughts-whatever/instagram-analytics/history.py /var/lib/private/tw-instagram-analytics/backups/tw-instagram-YYYY-MM-DD.sqlite3.gz

# Restore to a new file (refuses to overwrite an existing file)
sudo python3 -c "import sys; sys.path.append('/opt/thoughts-whatever/instagram-analytics'); import history; history.restore('/var/lib/private/tw-instagram-analytics/backups/tw-instagram-YYYY-MM-DD.sqlite3.gz', '/tmp/restored.sqlite3')"
```

### Remove completely
1. Stop & disable units on Oracle and delete `/etc/systemd/system/tw-instagram-*`, `/opt/thoughts-whatever/instagram-analytics`, `/var/lib/private/tw-instagram-analytics`, and `/etc/credstore.encrypted/tw-instagram-*.cred`, then `sudo systemctl daemon-reload`.
2. Remove `INSTAGRAM_PUBLIC_KEY` from the website environment, remove the `InstagramSnapshot` model, and drop the `InstagramSnapshot` table.
