-- Persistent Auth, Mobile OTP Verification, Device Sessions & Admin 30-Min Idle Migration
-- Permanent data retention: zero auto-deletion or TTL purge on users, complaints, media, or history.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS mobile_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS mobile_hmac TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS blocked_reason TEXT;

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS device_name TEXT DEFAULT 'iPhone',
  ADD COLUMN IF NOT EXISTS revoked_reason TEXT,
  ADD COLUMN IF NOT EXISTS is_admin_web BOOLEAN NOT NULL DEFAULT FALSE;
