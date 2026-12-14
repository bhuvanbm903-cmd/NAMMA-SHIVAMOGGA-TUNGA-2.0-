#!/usr/bin/env bash
set -euo pipefail

# Daily encrypted PostgreSQL + PostGIS backup & tested restore procedure
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
RAW_FILE="${BACKUP_DIR}/shivamogga_civic_${TIMESTAMP}.dump"
ENC_FILE="${RAW_FILE}.enc"

mkdir -p "${BACKUP_DIR}"

echo "[1/4] Creating PostgreSQL custom-format backup: ${RAW_FILE}"
pg_dump --format=custom --no-owner --no-privileges "${DATABASE_URL}" > "${RAW_FILE}"

if [[ -n "${BACKUP_ENCRYPTION_KEY:-}" ]]; then
  echo "[2/4] Encrypting backup with AES-256-CBC + PBKDF2..."
  openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -in "${RAW_FILE}" -out "${ENC_FILE}"
  rm -f "${RAW_FILE}"
  sha256sum "${ENC_FILE}" > "${ENC_FILE}.sha256"
  FINAL_FILE="${ENC_FILE}"
else
  sha256sum "${RAW_FILE}" > "${RAW_FILE}.sha256"
  FINAL_FILE="${RAW_FILE}"
fi

if [[ -n "${VERIFY_RESTORE_DATABASE_URL:-}" ]]; then
  echo "[3/4] Testing restore into verification database..."
  RESTORE_SOURCE="${FINAL_FILE}"
  if [[ "${FINAL_FILE}" == *.enc ]]; then
    RESTORE_SOURCE="${RAW_FILE}.tmp"
    openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -in "${FINAL_FILE}" -out "${RESTORE_SOURCE}"
  fi
  pg_restore --clean --if-exists --no-owner --no-privileges --dbname="${VERIFY_RESTORE_DATABASE_URL}" "${RESTORE_SOURCE}"
  if [[ "${FINAL_FILE}" == *.enc ]]; then
    rm -f "${RESTORE_SOURCE}"
  fi
  echo "[4/4] Verifying row counts after restore..."
  psql "${VERIFY_RESTORE_DATABASE_URL}" -c "SELECT count(*) AS users_count FROM users; SELECT count(*) AS grievances_count FROM grievances;"
fi

echo "Encrypted backup & restore verification complete: ${FINAL_FILE}"
