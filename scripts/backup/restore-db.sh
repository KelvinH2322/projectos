#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────
# ProjectOS — Database Restore Script
#
# Restores a pg_dump backup to the database.
#
# Usage:
#   ./scripts/backup/restore-db.sh <backup-file>
#
# Examples:
#   ./scripts/backup/restore-db.sh backups/daily/projectos_20260101_020000.sql.gz
#   ./scripts/backup/restore-db.sh backups/daily/projectos_20260101_020000.sql.gz.gpg
# ──────────────────────────────────────────────────────────────────

set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup-file>"
  echo ""
  echo "Available backups:"
  ls -lh backups/daily/ 2>/dev/null || echo "  (no daily backups)"
  ls -lh backups/weekly/ 2>/dev/null || echo "  (no weekly backups)"
  exit 1
fi

BACKUP_FILE="$1"
DB_CONTAINER="${DB_CONTAINER:-projectos-postgres}"
DB_NAME="${DB_NAME:-projectos}"
DB_USER="${DB_USER:-projectos}"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "ERROR: Backup file not found: $BACKUP_FILE"
  exit 1
fi

echo "━━━ ProjectOS Restore ━━━"
echo "  File: $BACKUP_FILE"
echo "  Size: $(du -h "$BACKUP_FILE" | cut -f1)"
echo ""

# ── Decrypt if encrypted ────────────────────────────────────────
RESTORE_FILE="$BACKUP_FILE"
if [[ "$BACKUP_FILE" == *.gpg ]]; then
  echo "→ Decrypting backup..."
  RESTORE_FILE="${BACKUP_FILE%.gpg}"
  gpg --batch --yes --decrypt \
    --passphrase "${BACKUP_ENCRYPT_KEY:-}" \
    --output "$RESTORE_FILE" \
    "$BACKUP_FILE"
  echo "✓ Decrypted to: $RESTORE_FILE"
fi

# ── Confirmation ─────────────────────────────────────────────────
echo ""
echo "⚠  WARNING: This will REPLACE all data in database '$DB_NAME'!"
echo "   Container: $DB_CONTAINER"
echo ""
read -p "Type 'RESTORE' to confirm: " CONFIRM
if [ "$CONFIRM" != "RESTORE" ]; then
  echo "Aborted."
  # Clean up decrypted file if we created it
  if [[ "$BACKUP_FILE" == *.gpg ]] && [ -f "$RESTORE_FILE" ]; then
    rm "$RESTORE_FILE"
  fi
  exit 1
fi

# ── Restore ──────────────────────────────────────────────────────
echo ""
echo "→ Dropping existing database..."
docker exec "$DB_CONTAINER" dropdb -U "$DB_USER" --if-exists "$DB_NAME"

echo "→ Creating fresh database..."
docker exec "$DB_CONTAINER" createdb -U "$DB_USER" "$DB_NAME"

echo "→ Restoring from backup..."
docker exec -i "$DB_CONTAINER" pg_restore \
  -U "$DB_USER" \
  -d "$DB_NAME" \
  --no-owner \
  --no-privileges \
  --verbose \
  < "$RESTORE_FILE"

# ── Clean up decrypted file ──────────────────────────────────────
if [[ "$BACKUP_FILE" == *.gpg ]] && [ -f "$RESTORE_FILE" ]; then
  rm "$RESTORE_FILE"
fi

echo ""
echo "━━━ Restore complete ━━━"
echo "  Database '$DB_NAME' restored from: $(basename "$BACKUP_FILE")"
echo ""
echo "→ Verify with: docker compose -f docker-compose.prod.yml exec app node -e \"fetch('http://localhost:3000/api/health').then(r=>r.json()).then(console.log)\""
