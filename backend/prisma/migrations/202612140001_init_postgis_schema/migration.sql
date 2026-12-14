-- Shivamogga Civic Grievance Platform — Initial PostgreSQL + PostGIS Schema
-- All timestamps stored in UTC (timestamptz); application displays Asia/Kolkata.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enums
CREATE TYPE role_code AS ENUM (
  'citizen',
  'field_worker',
  'engineer',
  'zonal_officer',
  'dept_head',
  'commissioner',
  'operator',
  'super_admin'
);

CREATE TYPE language_code AS ENUM ('kn', 'en');
CREATE TYPE priority_level AS ENUM ('P0', 'P1', 'P2', 'P3');
CREATE TYPE complaint_status AS ENUM (
  'SUBMITTED',
  'ACKNOWLEDGED',
  'ASSIGNED',
  'IN_PROGRESS',
  'ON_HOLD',
  'REJECTED',
  'RESOLVED',
  'CONFIRMED',
  'REOPENED',
  'CLOSED'
);
CREATE TYPE media_stage AS ENUM ('before', 'after', 'evidence', 'voice_note');
CREATE TYPE media_kind AS ENUM ('image', 'video', 'audio');
CREATE TYPE virus_scan_status AS ENUM ('pending', 'clean', 'infected');
CREATE TYPE sla_calendar_mode AS ENUM ('CALENDAR_HOURS', 'WORKING_HOURS');
CREATE TYPE notification_channel AS ENUM ('push', 'sms', 'in_app');
CREATE TYPE notification_status AS ENUM ('queued', 'sent', 'failed', 'dead_letter');
CREATE TYPE alert_severity AS ENUM ('info', 'warning', 'critical');

-- Users & Auth
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_encrypted TEXT NOT NULL,
  phone_hmac TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  name TEXT NOT NULL,
  preferred_lang language_code NOT NULL DEFAULT 'kn',
  password_hash TEXT,
  totp_secret_encrypted TEXT,
  totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  dpdp_consent_version TEXT,
  dpdp_consented_at TIMESTAMPTZ,
  erasure_requested_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  token_family_id UUID NOT NULL,
  replaced_by_id UUID,
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_family ON sessions(token_family_id);

CREATE TABLE otp_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_hmac TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'login',
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  ip_address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_otp_phone_created ON otp_requests(phone_hmac, created_at);

CREATE TABLE devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fcm_token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL,
  app_version TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_devices_user ON devices(user_id);

-- Roles & Master Data (bilingual + soft delete)
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code role_code NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL,
  description TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL,
  helpline TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID NOT NULL REFERENCES departments(id),
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL,
  default_priority priority_level NOT NULL DEFAULT 'P2',
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_categories_dept ON categories(department_id);

CREATE TABLE zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE wards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ward_number INT NOT NULL UNIQUE,
  zone_id UUID NOT NULL REFERENCES zones(id),
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL,
  boundary geometry(MultiPolygon, 4326),
  centroid_lat DOUBLE PRECISION NOT NULL,
  centroid_lng DOUBLE PRECISION NOT NULL,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_wards_zone ON wards(zone_id);
CREATE INDEX idx_wards_boundary_gist ON wards USING GIST (boundary);

CREATE TABLE officer_postings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  officer_id UUID NOT NULL REFERENCES users(id),
  role_id UUID NOT NULL REFERENCES roles(id),
  department_id UUID NOT NULL REFERENCES departments(id),
  ward_id UUID REFERENCES wards(id),
  zone_id UUID REFERENCES zones(id),
  effective_from TIMESTAMPTZ NOT NULL,
  effective_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_posting_dates CHECK (effective_to IS NULL OR effective_to > effective_from)
);
CREATE INDEX idx_postings_officer_dates ON officer_postings(officer_id, effective_from, effective_to);
CREATE INDEX idx_postings_scope ON officer_postings(department_id, ward_id, zone_id);

-- Complaints & Media
CREATE TABLE complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  citizen_id UUID NOT NULL REFERENCES users(id),
  category_id UUID NOT NULL REFERENCES categories(id),
  department_id UUID NOT NULL REFERENCES departments(id),
  zone_id UUID NOT NULL REFERENCES zones(id),
  ward_id UUID NOT NULL REFERENCES wards(id),
  current_assignee_id UUID REFERENCES users(id),
  status complaint_status NOT NULL DEFAULT 'SUBMITTED',
  priority priority_level NOT NULL DEFAULT 'P2',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  address_text TEXT NOT NULL,
  location geometry(Point, 4326),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  version INT NOT NULL DEFAULT 1,
  due_at TIMESTAMPTZ NOT NULL,
  sla_paused_at TIMESTAMPTZ,
  hold_review_at TIMESTAMPTZ,
  total_hold_minutes INT NOT NULL DEFAULT 0,
  resolved_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  reopen_count INT NOT NULL DEFAULT 0,
  support_count INT NOT NULL DEFAULT 0,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_complaints_status ON complaints(status);
CREATE INDEX idx_complaints_ward ON complaints(ward_id);
CREATE INDEX idx_complaints_dept ON complaints(department_id);
CREATE INDEX idx_complaints_assignee ON complaints(current_assignee_id);
CREATE INDEX idx_complaints_due_at ON complaints(due_at);
CREATE INDEX idx_complaints_location_gist ON complaints USING GIST (location);

CREATE TABLE complaint_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  uploaded_by_id UUID NOT NULL REFERENCES users(id),
  stage media_stage NOT NULL,
  media_kind media_kind NOT NULL,
  object_key_original TEXT NOT NULL,
  object_key_public TEXT,
  object_key_thumb TEXT,
  mime_type TEXT NOT NULL,
  size_bytes INT NOT NULL,
  duration_sec INT,
  sha256 TEXT NOT NULL,
  exif_stripped BOOLEAN NOT NULL DEFAULT FALSE,
  virus_scan_status virus_scan_status NOT NULL DEFAULT 'pending',
  capture_lat DOUBLE PRECISION,
  capture_lng DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_media_complaint_stage ON complaint_media(complaint_id, stage);

-- Workflow, Assignments, Escalations, SLA
CREATE TABLE status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  from_status complaint_status,
  to_status complaint_status NOT NULL,
  changed_by_id UUID,
  actor_role TEXT NOT NULL,
  reason TEXT,
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_status_history_complaint ON status_history(complaint_id, created_at);

CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  assignee_id UUID REFERENCES users(id),
  assigned_by_id UUID REFERENCES users(id),
  posting_id UUID REFERENCES officer_postings(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  reason TEXT,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);
CREATE INDEX idx_assignments_active ON assignments(complaint_id, is_active);

CREATE TABLE escalations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  level INT NOT NULL,
  target_role_code role_code NOT NULL,
  from_officer_id UUID,
  to_officer_id UUID,
  reason TEXT NOT NULL,
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_escalation_level UNIQUE (complaint_id, level)
);
CREATE INDEX idx_escalations_triggered ON escalations(triggered_at);

CREATE TABLE sla_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id),
  priority priority_level NOT NULL,
  calendar_mode sla_calendar_mode NOT NULL DEFAULT 'CALENDAR_HOURS',
  acknowledge_minutes INT NOT NULL,
  resolve_minutes INT NOT NULL,
  max_hold_days INT NOT NULL DEFAULT 14,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_sla_cat_priority UNIQUE (category_id, priority)
);

CREATE TABLE holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date DATE NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_kn TEXT NOT NULL,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Participation, Alerts, Notifications, Outbox, Idempotency, Audit
CREATE TABLE supports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_support_complaint_user UNIQUE (complaint_id, user_id)
);

CREATE TABLE comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_comments_complaint ON comments(complaint_id, created_at);

CREATE TABLE feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL UNIQUE REFERENCES complaints(id) ON DELETE CASCADE,
  citizen_id UUID NOT NULL REFERENCES users(id),
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID REFERENCES departments(id),
  zone_id UUID REFERENCES zones(id),
  ward_id UUID REFERENCES wards(id),
  severity alert_severity NOT NULL DEFAULT 'info',
  title_en TEXT NOT NULL,
  title_kn TEXT NOT NULL,
  body_en TEXT NOT NULL,
  body_kn TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_alerts_expires ON alerts(expires_at);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  complaint_id UUID,
  channel notification_channel NOT NULL,
  language language_code NOT NULL DEFAULT 'kn',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  status notification_status NOT NULL DEFAULT 'queued',
  retry_count INT NOT NULL DEFAULT 0,
  last_error TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user_status ON notifications(user_id, status);

CREATE TABLE outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  published_at TIMESTAMPTZ,
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_outbox_unpublished ON outbox(published_at, created_at);

CREATE TABLE idempotency_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  actor_id TEXT NOT NULL,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status_code INT NOT NULL,
  response_body JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_idempotency_expires ON idempotency_keys(expires_at);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id TEXT NOT NULL,
  actor_id UUID,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  before_json JSONB,
  after_json JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at);

CREATE TABLE ticket_sequences (
  year INT PRIMARY KEY,
  last_value INT NOT NULL DEFAULT 0
);

-- Concurrency-safe human ticket generator: SMG-YYYY-000001
CREATE OR REPLACE FUNCTION next_smg_ticket_number(p_year INT DEFAULT EXTRACT(YEAR FROM NOW() AT TIME ZONE 'Asia/Kolkata')::INT)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_next INT;
BEGIN
  INSERT INTO ticket_sequences(year, last_value)
  VALUES (p_year, 1)
  ON CONFLICT (year)
  DO UPDATE SET last_value = ticket_sequences.last_value + 1
  RETURNING last_value INTO v_next;

  RETURN 'SMG-' || p_year::TEXT || '-' || LPAD(v_next::TEXT, 6, '0');
END;
$$;

-- Append-only enforcement triggers on audit_logs and status_history
CREATE OR REPLACE FUNCTION prevent_append_only_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; % operations are prohibited.', TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

CREATE TRIGGER trg_status_history_immutable
BEFORE UPDATE OR DELETE ON status_history
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();
