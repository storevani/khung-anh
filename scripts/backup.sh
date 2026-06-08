#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="$ROOT_DIR/data"
BACKUP_DIR="$ROOT_DIR/backups"
TIMESTAMP="$(date +"%Y%m%d-%H%M%S")"
BACKUP_FILE="$BACKUP_DIR/digital-photo-frame-backup-$TIMESTAMP.tar.gz"
DB_FILE="$DATA_DIR/app.db"

if [[ ! -d "$DATA_DIR" ]]; then
  echo "Data directory not found: $DATA_DIR" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

if command -v sqlite3 &>/dev/null && [[ -f "$DB_FILE" ]]; then
  echo "SQLite3 detected — using hot backup..."
  STAGE_DIR="$(mktemp -d)"
  trap 'rm -rf "$STAGE_DIR"' EXIT
  mkdir -p "$STAGE_DIR/data"
  # Hot backup: safe snapshot even if DB has active writes
  sqlite3 "$DB_FILE" ".backup '$STAGE_DIR/data/app.db'"
  # Copy photos using hard links (fast, same filesystem)
  if [[ -d "$DATA_DIR/photos" ]]; then
    cp -al "$DATA_DIR/photos" "$STAGE_DIR/data/photos" 2>/dev/null || \
      cp -r "$DATA_DIR/photos" "$STAGE_DIR/data/photos"
  fi
  tar -czf "$BACKUP_FILE" -C "$STAGE_DIR" data
else
  echo "sqlite3 not found — using tar directly..."
  tar -czf "$BACKUP_FILE" -C "$ROOT_DIR" data
fi

echo "Backup created: $BACKUP_FILE"
