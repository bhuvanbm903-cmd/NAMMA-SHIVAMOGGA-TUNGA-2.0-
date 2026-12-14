-- Tunga 2.0 (Namma Shivamogga) Distributed GIS, pgvector & Tamper-Evident Ledger Migration
-- Region: India (ap-south-1 / asia-south1 / Karnataka SDC) — DPDP Act 2023 compliant

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS citext;

-- Extend wards with Shivamogga multi-agency jurisdictions & water schedules
ALTER TABLE wards
  ADD COLUMN IF NOT EXISTS smc_zone TEXT,
  ADD COLUMN IF NOT EXISTS mescom_subdivision TEXT,
  ADD COLUMN IF NOT EXISTS water_zone TEXT,
  ADD COLUMN IF NOT EXISTS traffic_police_jurisdiction TEXT,
  ADD COLUMN IF NOT EXISTS water_schedule_json JSONB,
  ADD COLUMN IF NOT EXISTS nodal_officer_id UUID;

-- Extend users for Tunga 2.0 recovery keys, lockouts & locale (kn|en|hi)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS username CITEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS recovery_key_hash TEXT,
  ADD COLUMN IF NOT EXISTS preferred_locale TEXT NOT NULL DEFAULT 'kn',
  ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

-- Extend sessions for iOS APNs ActivityKit Live Activity tokens & device platform
ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS device_id TEXT,
  ADD COLUMN IF NOT EXISTS device_platform TEXT DEFAULT 'IOS',
  ADD COLUMN IF NOT EXISTS apns_live_activity_token TEXT,
  ADD COLUMN IF NOT EXISTS push_token TEXT,
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Tunga 2.0 Grievances table with Geography(Point,4326) & pgvector semantic embedding
CREATE TABLE IF NOT EXISTS grievances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code TEXT NOT NULL UNIQUE,
  creator_id UUID REFERENCES users(id),
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  agency_id TEXT NOT NULL,
  department_code TEXT NOT NULL,
  category TEXT NOT NULL,
  urgency_tier TEXT NOT NULL,
  status TEXT NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  ward_id TEXT NOT NULL,
  address_text TEXT NOT NULL,
  landmark TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  voice_transcript TEXT,
  detected_language TEXT DEFAULT 'en',
  embedding vector(128),
  duplicate_cluster_id UUID,
  upvote_count INT NOT NULL DEFAULT 1,
  priority_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  assigned_officer_id UUID REFERENCES users(id),
  escalation_tier INT NOT NULL DEFAULT 1,
  sla_deadline_at TIMESTAMPTZ NOT NULL,
  proof_submitted_at TIMESTAMPTZ,
  citizen_verify_deadline_at TIMESTAMPTZ,
  reopen_count INT NOT NULL DEFAULT 0,
  citizen_rating INT CHECK (citizen_rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_grievances_location_gist ON grievances USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_grievances_status_ward ON grievances(status, ward_id);
CREATE INDEX IF NOT EXISTS idx_grievances_agency_sla ON grievances(agency_id, sla_deadline_at);

CREATE TABLE IF NOT EXISTS grievance_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grievance_id UUID NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('BEFORE', 'AFTER_PROOF')),
  storage_key TEXT NOT NULL,
  blurred_storage_key TEXT,
  sha256_hash TEXT NOT NULL,
  exif_lat DOUBLE PRECISION,
  exif_lng DOUBLE PRECISION,
  exif_captured_at TIMESTAMPTZ,
  gps_distance_meters DOUBLE PRECISION,
  capture_attestation_valid BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tamper-Evident Append-Only Chained Hash Ledger
CREATE TABLE IF NOT EXISTS grievance_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grievance_id UUID NOT NULL REFERENCES grievances(id) ON DELETE CASCADE,
  actor_id TEXT,
  actor_role TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  action_type TEXT NOT NULL,
  metadata_json JSONB,
  prev_row_hash TEXT NOT NULL,
  row_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_grievance_audit_gid ON grievance_audit_logs(grievance_id, created_at);

CREATE TRIGGER trg_grievance_audit_logs_immutable
BEFORE UPDATE OR DELETE ON grievance_audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

CREATE TABLE IF NOT EXISTS broadcasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id TEXT NOT NULL,
  target_ward_ids TEXT[] NOT NULL DEFAULT '{}',
  severity TEXT NOT NULL CHECK (severity IN ('INFO', 'WARNING', 'FLOOD_ALERT', 'OUTAGE')),
  title_en TEXT NOT NULL,
  title_kn TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  body_en TEXT NOT NULL,
  body_kn TEXT NOT NULL,
  body_hi TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
