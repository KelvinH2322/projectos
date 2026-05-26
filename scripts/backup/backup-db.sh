#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────
# ProjectOS — Database Backup Script
#
# Creates a compressed pg_dump backup with rotation:
#   - 7 daily backups retained
#   - 4 weekly backups retained (Sundays)
#
# Usage:
#   ./scripts/backup/backup-db.sh
#
# Designed to run via cron:
#   0 2 * * * /path/to/projectos/scripts/backup/backup-db.sh
#
# Environment variables (from .env.production or export):
#   POSTGRES_PASSWORD  — DB password
#   BACKUP_DIR         — Override backup directory (default: ./backups)
#   BACKUP_ENCRYPT_KEY — Optional: GPG symmetric key for encryption
# ──────────────────────────────────────────────────────────────────

set -euo pipefail

# ── Configuration ────────────────────────────────────────────────
BACKUP_DIR="${BACKUP_DIR:-$(dirname "$0")/../../backups}"
DB_CONTAINER="${DB_CONTAINER:-projectos-postgres}"
DB_NAME="${DB_NAME:-projectos}"
DB_USER="${DB_USER:-projectos}"
DAILY_RETENTION=7
WEEKLY_RETENTION=4
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DAY_OF_WEEK=$(date +%u) # 7 = Sunday

mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly"

echo "━━━ ProjectOS Backup — $TIMESTAMP ━━━"

# ── Create backup ────────────────────────────────────────────────
BACKUP_FILE="$BACKUP_DIR/daily/projectos_${TIMESTAMP}.sql.gz"

echo "→ Dumping database '$DB_NAME' from container '$DB_CONTAINER'..."
docker exec "$DB_CONTAINER" pg_dump \
  -U "$DB_USER" \
  -d "$DB_NAME" \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --verbose 2>/dev/null \
  > "$BACKUP_FILE"

BACKUP_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
echo "✓ Backup created: $BACKUP_FILE ($BACKUP_SIZE)"

# ── Optional encryption ─────────────────────────────────────────
if [ -n "${BACKUP_ENCRYPT_KEY:-}" ]; then
  echo "→ Encrypting backup..."
  gpg --batch --yes --symmetric \
    --cipher-algo AES256 \
    --passphrase "$BACKUP_ENCRYPT_KEY" \
    "$BACKUP_FILE"
  rm "$BACKUP_FILE"
  BACKUP_FILE="${BACKUP_FILE}.gpg"
  echo "✓ Encrypted: $BACKUP_FILE"
fi

# ── Weekly copy (Sundays) ───────────────────────────────────────
if [ "$DAY_OF_WEEK" = "7" ]; then
  WEEKLY_FILE="$BACKUP_DIR/weekly/projectos_weekly_${TIMESTAMP}$(basename "$BACKUP_FILE" | sed 's/projectos_[0-9_]*//')"
  cp "$BACKUP_FILE" "$WEEKLY_FILE"
  echo "✓ Weekly backup: $WEEKLY_FILE"
fi

# ── Rotation: remove old dailies ────────────────────────────────
echo "→ Rotating daily backups (keep last $DAILY_RETENTION)..."
ls -1t "$BACKUP_DIR/daily/"projectos_* 2>/dev/null | \
  tail -n +$((DAILY_RETENTION + 1)) | \
  xargs -r rm -v

# ── Rotation: remove old weeklies ────────────────────────────────
echo "→ Rotating weekly backups (keep last $WEEKLY_RETENTION)..."
ls -1t "$BACKUP_DIR/weekly/"projectos_weekly_* 2>/dev/null | \
  tail -n +$((WEEKLY_RETENTION + 1)) | \
  xargs -r rm -v

# ── Summary ──────────────────────────────────────────────────────
DAILY_COUNT=$(ls -1 "$BACKUP_DIR/daily/"projectos_* 2>/dev/null | wc -l)
WEEKLY_COUNT=$(ls -1 "$BACKUP_DIR/weekly/"projectos_weekly_* 2>/dev/null | wc -l)
echo ""
echo "━━━ Backup complete ━━━"
echo "  Daily backups:  $DAILY_COUNT / $DAILY_RETENTION"
echo "  Weekly backups: $WEEKLY_COUNT / $WEEKLY_RETENTION"
echo "  Total size:     $(du -sh "$BACKUP_DIR" | cut -f1)"
