import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { appendAuditLog } from './security.mjs';

export const SEED_DEPARTMENTS = [
  { id: 'ENGINEERING_ROADS', code: 'ENGINEERING_ROADS', nameEn: 'Engineering/Roads', nameKn: 'ಇಂಜಿನಿಯರಿಂಗ್/ರಸ್ತೆಗಳು' },
  { id: 'SOLID_WASTE', code: 'SOLID_WASTE', nameEn: 'Solid Waste', nameKn: 'ಘನ ತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ' },
  { id: 'STREETLIGHTS', code: 'STREETLIGHTS', nameEn: 'Streetlights', nameKn: 'ಬೀದಿ ದೀಪಗಳು' },
  { id: 'WATER_SUPPLY_UGD', code: 'WATER_SUPPLY_UGD', nameEn: 'Water Supply and UGD', nameKn: 'ನೀರು ಸರಬರಾಜು ಮತ್ತು ಒಳಚರಂಡಿ' },
  { id: 'STORM_WATER', code: 'STORM_WATER', nameEn: 'Storm Water', nameKn: 'ಮಳೆನೀರು ಚರಂಡಿ' },
  { id: 'HEALTH', code: 'HEALTH', nameEn: 'Health', nameKn: 'ಆರೋಗ್ಯ ವಿಭಾಗ' },
  { id: 'ANIMAL_CONTROL', code: 'ANIMAL_CONTROL', nameEn: 'Animal Control', nameKn: 'ಪ್ರಾಣಿ ನಿಯಂತ್ರಣ' },
  { id: 'PARKS', code: 'PARKS', nameEn: 'Parks', nameKn: 'ಉದ್ಯಾನವನಗಳು' },
  { id: 'TOWN_PLANNING', code: 'TOWN_PLANNING', nameEn: 'Town Planning', nameKn: 'ನಗರ ಯೋಜನೆ' },
  { id: 'REVENUE', code: 'REVENUE', nameEn: 'Revenue', nameKn: 'ಕಂದಾಯ ವಿಭಾಗ' },
  { id: 'MESCOM', code: 'MESCOM', nameEn: 'MESCOM', nameKn: 'ಮೆಸ್ಕಾಂ (ವಿದ್ಯುತ್)' },
];

export const SEED_CATEGORIES = [
  { id: 'pothole', departmentId: 'ENGINEERING_ROADS', code: 'pothole', nameEn: 'Potholes & Cratering', nameKn: 'ರಸ್ತೆ ಗುಂಡಿಗಳು', urgencyTier: 'P2', slaHours: 72 },
  { id: 'road_damage', departmentId: 'ENGINEERING_ROADS', code: 'road_damage', nameEn: 'Road Surface Damage', nameKn: 'ರಸ್ತೆ ಹಾನಿ', urgencyTier: 'P2', slaHours: 72 },
  { id: 'footpath_damage', departmentId: 'ENGINEERING_ROADS', code: 'footpath_damage', nameEn: 'Damaged Footpath', nameKn: 'ಪಾದಚಾರಿ ಮಾರ್ಗ ಹಾನಿ', urgencyTier: 'P3', slaHours: 96 },
  { id: 'garbage_missed', departmentId: 'SOLID_WASTE', code: 'garbage_missed', nameEn: 'Missed Garbage Auto-Tipper', nameKn: 'ಕಸ ಸಂಗ್ರಹ ತಪ್ಪಿದೆ', urgencyTier: 'P2', slaHours: 24 },
  { id: 'black_spot_dumping', departmentId: 'SOLID_WASTE', code: 'black_spot_dumping', nameEn: 'Black-Spot Garbage Dumping', nameKn: 'ಅಕ್ರಮ ಕಸ ಸುರಿಯುವಿಕೆ', urgencyTier: 'P1', slaHours: 12 },
  { id: 'open_burning', departmentId: 'SOLID_WASTE', code: 'open_burning', nameEn: 'Open Waste Burning', nameKn: 'ತೆರೆದ ಕಸ ಸುಡುವಿಕೆ', urgencyTier: 'P1', slaHours: 12 },
  { id: 'smart_streetlight', departmentId: 'STREETLIGHTS', code: 'smart_streetlight', nameEn: 'LED Streetlight Outage', nameKn: 'ಬೀದಿ ದೀಪ ಸಮಸ್ಯೆ', urgencyTier: 'P2', slaHours: 24 },
  { id: 'iccc_cctv', departmentId: 'STREETLIGHTS', code: 'iccc_cctv', nameEn: 'Smart Pole / CCTV Outage', nameKn: 'ಸ್ಮಾರ್ಟ್ ಪೋಲ್ / ಸಿಸಿಟಿವಿ', urgencyTier: 'P2', slaHours: 24 },
  { id: 'water_leak', departmentId: 'WATER_SUPPLY_UGD', code: 'water_leak', nameEn: 'Drinking Water Pipe Leak', nameKn: 'ಕುಡಿಯುವ ನೀರಿನ ಕೊಳವೆ ಸೋರಿಕೆ', urgencyTier: 'P1', slaHours: 12 },
  { id: 'water_supply_gap', departmentId: 'WATER_SUPPLY_UGD', code: 'water_supply_gap', nameEn: 'Water Supply Interruption', nameKn: 'ನೀರು ಪೂರೈಕೆ ವ್ಯತ್ಯಯ', urgencyTier: 'P2', slaHours: 24 },
  { id: 'contaminated_water', departmentId: 'WATER_SUPPLY_UGD', code: 'contaminated_water', nameEn: 'Contaminated / Turbid Water', nameKn: 'ಕಲುಷಿತ ನೀರು ಪೂರೈಕೆ', urgencyTier: 'P0', slaHours: 6 },
  { id: 'ugd_overflow', departmentId: 'WATER_SUPPLY_UGD', code: 'ugd_overflow', nameEn: 'UGD Manhole Overflow', nameKn: 'ಒಳಚರಂಡಿ ಮ್ಯಾನ್‌ಹೋಲ್ ತುಂಬಿದೆ', urgencyTier: 'P1', slaHours: 6 },
  { id: 'tunga_sewage', departmentId: 'WATER_SUPPLY_UGD', code: 'tunga_sewage', nameEn: 'Sewage Entering Tunga River', nameKn: 'ತುಂಗಾ ನದಿಗೆ ಕೊಳಚೆ ನೀರು', urgencyTier: 'P0', slaHours: 4 },
  { id: 'swd_drain', departmentId: 'STORM_WATER', code: 'swd_drain', nameEn: 'Storm Water Drain / Culvert Block', nameKn: 'ಮಳೆನೀರು ಚರಂಡಿ ತಡೆ', urgencyTier: 'P2', slaHours: 48 },
  { id: 'flood_waterlogging', departmentId: 'STORM_WATER', code: 'flood_waterlogging', nameEn: 'Flooding / Waterlogging', nameKn: 'ಪ್ರವಾಹ / ಜಲಾವೃತ', urgencyTier: 'P0', slaHours: 2 },
  { id: 'fogging_sanitation', departmentId: 'HEALTH', code: 'fogging_sanitation', nameEn: 'Mosquito Fogging & Sanitation', nameKn: 'ಸೊಳ್ಳೆ ಔಷಧಿ ಮತ್ತು ನೈರ್ಮಲ್ಯ', urgencyTier: 'P2', slaHours: 48 },
  { id: 'stray_animals', departmentId: 'ANIMAL_CONTROL', code: 'stray_animals', nameEn: 'Stray Dog / Cattle Menace', nameKn: 'ಬೀದಿ ನಾಯಿ / ಜಾನುವಾರು ಹಾವಳಿ', urgencyTier: 'P2', slaHours: 24 },
  { id: 'fallen_tree', departmentId: 'PARKS', code: 'fallen_tree', nameEn: 'Fallen Tree / Dangerous Branch', nameKn: 'ಬಿದ್ದ ಮರ / ಅಪಾಯಕಾರಿ ಕೊಂಬೆ', urgencyTier: 'P1', slaHours: 6 },
  { id: 'park_upkeep', departmentId: 'PARKS', code: 'park_upkeep', nameEn: 'Park / Riverfront Maintenance', nameKn: 'ಉದ್ಯಾನವನ ನಿರ್ವಹಣೆ', urgencyTier: 'P3', slaHours: 72 },
  { id: 'encroachment', departmentId: 'TOWN_PLANNING', code: 'encroachment', nameEn: 'Footpath / Layout Encroachment', nameKn: 'ಒತ್ತುವರಿ / ಅನಧಿಕೃತ ನಿರ್ಮಾಣ', urgencyTier: 'P2', slaHours: 72 },
  { id: 'suda_layout_issue', departmentId: 'TOWN_PLANNING', code: 'suda_layout_issue', nameEn: 'Layout Zoning / SUDA Works', nameKn: 'ಬಡಾವಣೆ ಯೋಜನೆ ಸಮಸ್ಯೆ', urgencyTier: 'P3', slaHours: 72 },
  { id: 'property_tax_sas', departmentId: 'REVENUE', code: 'property_tax_sas', nameEn: 'Property Tax / e-Khata Query', nameKn: 'ಆಸ್ತಿ ತೆರಿಗೆ / ಇ-ಖಾತಾ', urgencyTier: 'P3', slaHours: 72 },
  { id: 'live_wire', departmentId: 'MESCOM', code: 'live_wire', nameEn: 'Snapped / Live Electric Wire', nameKn: 'ತುಂಡಾದ ಜೀವಂತ ವಿದ್ಯುತ್ ತಂತಿ', urgencyTier: 'P0', slaHours: 2 },
  { id: 'power_outage', departmentId: 'MESCOM', code: 'power_outage', nameEn: 'MESCOM Power Outage', nameKn: 'ಮೆಸ್ಕಾಂ ವಿದ್ಯುತ್ ವ್ಯತ್ಯಯ', urgencyTier: 'P1', slaHours: 6 },
  { id: 'transformer_fault', departmentId: 'MESCOM', code: 'transformer_fault', nameEn: 'Transformer Spark / Fault', nameKn: 'ಟ್ರಾನ್ಸ್‌ಫಾರ್ಮರ್ ದೋಷ', urgencyTier: 'P0', slaHours: 2 },
  { id: 'tilted_pole', departmentId: 'MESCOM', code: 'tilted_pole', nameEn: 'Tilted / Damaged Electric Pole', nameKn: 'ವಾಲಿದ ವಿದ್ಯುತ್ ಕಂಬ', urgencyTier: 'P1', slaHours: 12 },
];

export const SEED_WARDS = [
  { wardNumber: 1, nameEn: 'Navule', nameKn: 'ನವುಲೆ', zone: 'North' },
  { wardNumber: 2, nameEn: 'Bommanakatte', nameKn: 'ಬೊಮ್ಮನಕಟ್ಟೆ', zone: 'North' },
  { wardNumber: 3, nameEn: 'Kashipura', nameKn: 'ಕಾಶೀಪುರ', zone: 'North' },
  { wardNumber: 4, nameEn: 'Sominkoppa', nameKn: 'ಸೋಮಿನಕೊಪ್ಪ', zone: 'North' },
  { wardNumber: 5, nameEn: 'Gadikoppa', nameKn: 'ಗಾಡಿಕೊಪ್ಪ', zone: 'North' },
  { wardNumber: 6, nameEn: 'Alkola', nameKn: 'ಆಲ್ಕೊಳ', zone: 'North' },
  { wardNumber: 7, nameEn: 'Vinoba Nagar', nameKn: 'ವಿನೋಬಾ ನಗರ', zone: 'North' },
  { wardNumber: 8, nameEn: 'Gopala', nameKn: 'ಗೋಪಾಳ', zone: 'Central' },
  { wardNumber: 9, nameEn: 'Kuvempu Nagar', nameKn: 'ಕುವೆಂಪು ನಗರ', zone: 'North' },
  { wardNumber: 10, nameEn: 'Savalanga Road', nameKn: 'ಸವಳಂಗ ರಸ್ತೆ', zone: 'Central' },
  { wardNumber: 11, nameEn: 'Jayanagar', nameKn: 'ಜಯನಗರ', zone: 'Central' },
  { wardNumber: 12, nameEn: 'Vidyanagar', nameKn: 'ವಿದ್ಯಾನಗರ', zone: 'East' },
  { wardNumber: 13, nameEn: 'Basavanagudi', nameKn: 'ಬಸವನಗುಡಿ', zone: 'Central' },
  { wardNumber: 14, nameEn: 'Durgigudi', nameKn: 'ದುರ್ಗಿಗುಡಿ', zone: 'Central' },
  { wardNumber: 15, nameEn: 'Jail Road', nameKn: 'ಜೈಲು ರಸ್ತೆ', zone: 'Central' },
  { wardNumber: 16, nameEn: 'Tilak Nagar', nameKn: 'ತಿಲಕ್ ನಗರ', zone: 'Central' },
  { wardNumber: 17, nameEn: 'Gopi Circle & B.H. Road', nameKn: 'ಗೋಪಿ ವೃತ್ತ ಮತ್ತು ಬಿ.ಎಚ್. ರಸ್ತೆ', zone: 'Central' },
  { wardNumber: 18, nameEn: 'Nehru Road & Amir Ahmed Circle', nameKn: 'ನೆಹರು ರಸ್ತೆ ಮತ್ತು ಅಮೀರ್ ಅಹ್ಮದ್ ವೃತ್ತ', zone: 'Central' },
  { wardNumber: 19, nameEn: 'Gandhi Bazaar', nameKn: 'ಗಾಂಧಿ ಬಜಾರ್', zone: 'Central' },
  { wardNumber: 20, nameEn: 'Lashkar Mohalla', nameKn: 'ಲಷ್ಕರ್ ಮೊಹಲ್ಲಾ', zone: 'South' },
  { wardNumber: 21, nameEn: 'Mission Compound', nameKn: 'ಮಿಷನ್ ಕಾಂಪೌಂಡ್', zone: 'Central' },
  { wardNumber: 22, nameEn: 'Rajarajeshwari Nagar', nameKn: 'ರಾಜರಾಜೇಶ್ವರಿ ನಗರ', zone: 'Central' },
  { wardNumber: 23, nameEn: 'RML Nagar', nameKn: 'ಆರ್.ಎಂ.ಎಲ್. ನಗರ', zone: 'South' },
  { wardNumber: 24, nameEn: 'Millaghatta', nameKn: 'ಮಿಲ್ಲಘಟ್ಟ', zone: 'South' },
  { wardNumber: 25, nameEn: 'Kote', nameKn: 'ಕೋಟೆ', zone: 'South' },
  { wardNumber: 26, nameEn: 'Shivappa Nayaka Nagar', nameKn: 'ಶಿವಪ್ಪ ನಾಯಕ ನಗರ', zone: 'East' },
  { wardNumber: 27, nameEn: 'Hosamane', nameKn: 'ಹೊಸಮನೆ', zone: 'South' },
  { wardNumber: 28, nameEn: 'Mandli', nameKn: 'ಮಂಡ್ಲಿ', zone: 'South' },
  { wardNumber: 29, nameEn: 'Urgadur', nameKn: 'ಉರ್ಗದೂರು', zone: 'South' },
  { wardNumber: 30, nameEn: 'Ragigudda', nameKn: 'ರಾಗಿಗುಡ್ಡ', zone: 'East' },
  { wardNumber: 31, nameEn: 'Ravindra Nagar', nameKn: 'ರವೀಂದ್ರ ನಗರ', zone: 'East' },
  { wardNumber: 32, nameEn: 'Sharavathi Nagar', nameKn: 'ಶರಾವತಿ ನಗರ', zone: 'East' },
  { wardNumber: 33, nameEn: 'Vinayaka Nagar', nameKn: 'ವಿನಾಯಕ ನಗರ', zone: 'East' },
  { wardNumber: 34, nameEn: 'Seegehatti & Holehonnur Rd', nameKn: 'ಸೀಗೆಹಟ್ಟಿ ಮತ್ತು ಹೊಳೆಹೊನ್ನೂರು ರಸ್ತೆ', zone: 'East' },
  { wardNumber: 35, nameEn: 'Harige & Malleshwara Nagar', nameKn: 'ಹರಿಗೆ ಮತ್ತು ಮಲ್ಲೇಶ್ವರ ನಗರ', zone: 'East' },
];

export function resolveDepartmentForCategoryOrAgency(category, agencyId) {
  const cat = SEED_CATEGORIES.find((c) => c.code === category);
  if (cat) return cat.departmentId;
  if (agencyId === 'MESCOM') return 'MESCOM';
  if (agencyId === 'SSCL') return 'STREETLIGHTS';
  if (agencyId === 'KUWSDB') return 'WATER_SUPPLY_UGD';
  if (agencyId === 'SUDA') return 'TOWN_PLANNING';
  if (agencyId === 'DISASTER_CELL') return 'STORM_WATER';
  return 'ENGINEERING_ROADS';
}

export function createDatabaseBackup(dbPath) {
  if (!fs.existsSync(dbPath)) return null;
  const backupDir = path.join(path.dirname(dbPath), 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `tunga2-auto-backup-${stamp}.sqlite`);
  fs.copyFileSync(dbPath, backupPath);
  return backupPath;
}

export function runMigrations(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tickets (
      ticketId TEXT PRIMARY KEY,
      wardId INTEGER NOT NULL,
      agencyId TEXT NOT NULL,
      status TEXT NOT NULL,
      urgencyTier TEXT NOT NULL,
      slaDeadlineEpoch INTEGER NOT NULL,
      payloadJson TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS broadcasts (
      broadcastId TEXT PRIMARY KEY,
      issuedAtEpoch INTEGER NOT NULL,
      payloadJson TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      username_lower TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      department_id TEXT,
      ward_id INTEGER,
      is_demo INTEGER NOT NULL DEFAULT 0,
      is_blocked INTEGER NOT NULL DEFAULT 0,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_role_dept_ward ON users(role, department_id, ward_id);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      refresh_token_hash TEXT NOT NULL,
      family_id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      device_name TEXT NOT NULL,
      platform TEXT NOT NULL,
      is_admin_web INTEGER NOT NULL DEFAULT 0,
      revoked_at INTEGER,
      reuse_detected_at INTEGER,
      last_active_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS used_refresh_tokens (
      token_hash TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      family_id TEXT NOT NULL,
      used_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      id TEXT PRIMARY KEY,
      phone_or_user TEXT NOT NULL,
      purpose TEXT NOT NULL,
      otp_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER NOT NULL,
      consumed_at INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL,
      head_user_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      department_id TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL,
      urgency_tier TEXT NOT NULL DEFAULT 'P2',
      sla_hours INTEGER NOT NULL DEFAULT 48,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS wards (
      ward_number INTEGER PRIMARY KEY,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL,
      zone TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaint_comments (
      id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_comments_ticket ON complaint_comments(ticket_id);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      actor_username TEXT,
      actor_role TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      old_value_json TEXT,
      new_value_json TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);

    CREATE TRIGGER IF NOT EXISTS audit_logs_no_update
    BEFORE UPDATE ON audit_logs
    BEGIN
      SELECT RAISE(ABORT, 'Audit logs are append-only and cannot be modified');
    END;

    CREATE TRIGGER IF NOT EXISTS audit_logs_no_delete
    BEFORE DELETE ON audit_logs
    BEGIN
      SELECT RAISE(ABORT, 'Audit logs are append-only and cannot be deleted');
    END;
  `);

  // Additive non-destructive upgrade to composite (username_lower, role, department_id) identity + is_demo isolation
  const usersTableMeta = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get();
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (usersTableMeta && /username_lower TEXT NOT NULL UNIQUE/i.test(usersTableMeta.sql || '')) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(`
        CREATE TABLE users_v2 (
          id TEXT PRIMARY KEY,
          username TEXT NOT NULL,
          username_lower TEXT NOT NULL,
          full_name TEXT NOT NULL,
          phone TEXT,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL,
          department_id TEXT,
          ward_id INTEGER,
          is_demo INTEGER NOT NULL DEFAULT 0,
          is_blocked INTEGER NOT NULL DEFAULT 0,
          must_change_password INTEGER NOT NULL DEFAULT 0,
          failed_attempts INTEGER NOT NULL DEFAULT 0,
          locked_until INTEGER,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
      const selectIsDemo = userCols.includes('is_demo') ? 'COALESCE(is_demo, 0)' : '0';
      db.exec(`
        INSERT INTO users_v2 (
          id, username, username_lower, full_name, phone, password_hash, role,
          department_id, ward_id, is_demo, is_blocked, must_change_password, failed_attempts,
          locked_until, created_at, updated_at
        )
        SELECT id, username, username_lower, full_name, phone, password_hash, role,
               department_id, ward_id, ${selectIsDemo}, is_blocked, must_change_password, failed_attempts,
               locked_until, created_at, updated_at
        FROM users;
      `);
      db.exec('DROP TABLE users; ALTER TABLE users_v2 RENAME TO users;');
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  } else if (!userCols.includes('is_demo')) {
    db.exec('ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_users_role_dept_ward ON users(role, department_id, ward_id);');
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_identity ON users(username_lower, role, COALESCE(department_id, ''));");

  // Additive columns on tickets, broadcasts, complaint_comments, audit_logs (never drop/reset user data!)
  const ticketCols = db.prepare('PRAGMA table_info(tickets)').all().map((c) => c.name);
  if (!ticketCols.includes('department_id')) {
    db.exec('ALTER TABLE tickets ADD COLUMN department_id TEXT;');
  }
  if (!ticketCols.includes('category_id')) {
    db.exec('ALTER TABLE tickets ADD COLUMN category_id TEXT;');
  }
  if (!ticketCols.includes('owner_id')) {
    db.exec('ALTER TABLE tickets ADD COLUMN owner_id TEXT;');
  }
  if (!ticketCols.includes('assigned_worker_id')) {
    db.exec('ALTER TABLE tickets ADD COLUMN assigned_worker_id TEXT;');
  }
  const hadTicketDemoCol = ticketCols.includes('is_demo');
  if (!hadTicketDemoCol) {
    db.exec('ALTER TABLE tickets ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_tickets_scope ON tickets(is_demo, department_id, wardId, owner_id, assigned_worker_id);');

  const broadcastCols = db.prepare('PRAGMA table_info(broadcasts)').all().map((c) => c.name);
  const hadBroadcastDemoCol = broadcastCols.includes('is_demo');
  if (!hadBroadcastDemoCol) {
    db.exec('ALTER TABLE broadcasts ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;');
  }

  const commentCols = db.prepare('PRAGMA table_info(complaint_comments)').all().map((c) => c.name);
  if (!commentCols.includes('is_demo')) {
    db.exec('ALTER TABLE complaint_comments ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;');
  }

  const auditCols = db.prepare('PRAGMA table_info(audit_logs)').all().map((c) => c.name);
  if (!auditCols.includes('is_demo')) {
    db.exec('ALTER TABLE audit_logs ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0;');
  }

  const now = Date.now();
  const insertDept = db.prepare(
    `INSERT OR IGNORE INTO departments (id, code, name_en, name_kn, head_user_id, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, NULL, 1, ?, ?)`,
  );
  for (const d of SEED_DEPARTMENTS) {
    insertDept.run(d.id, d.code, d.nameEn, d.nameKn, now, now);
  }

  const insertCat = db.prepare(
    `INSERT OR IGNORE INTO categories (id, department_id, code, name_en, name_kn, urgency_tier, sla_hours, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  );
  for (const c of SEED_CATEGORIES) {
    insertCat.run(c.id, c.departmentId, c.code, c.nameEn, c.nameKn, c.urgencyTier, c.slaHours, now, now);
  }

  const insertWard = db.prepare(
    `INSERT OR IGNORE INTO wards (ward_number, name_en, name_kn, zone, is_active, updated_at)
     VALUES (?, ?, ?, ?, 1, ?)`,
  );
  for (const w of SEED_WARDS) {
    insertWard.run(w.wardNumber, w.nameEn, w.nameKn, w.zone, now);
  }

  // Backfill scope columns on any pre-existing ticket rows without altering payload data
  const existingRows = db
    .prepare('SELECT ticketId, agencyId, department_id, category_id, owner_id, payloadJson FROM tickets')
    .all();
  const updateTicketScope = db.prepare(
    'UPDATE tickets SET department_id = ?, category_id = ?, owner_id = ?, assigned_worker_id = COALESCE(assigned_worker_id, ?) WHERE ticketId = ?',
  );
  for (const row of existingRows) {
    if (!row.department_id || !row.category_id || !row.owner_id) {
      let parsed = {};
      try {
        parsed = JSON.parse(row.payloadJson);
      } catch {
        parsed = {};
      }
      const catId = row.category_id || parsed.category || 'pothole';
      const deptId = row.department_id || parsed.departmentId || resolveDepartmentForCategoryOrAgency(catId, row.agencyId);
      const ownerId = row.owner_id || parsed.creatorUid || null;
      const assignedWorkerId = parsed.assignedWorkerId ?? null;
      updateTicketScope.run(deptId, catId, ownerId, assignedWorkerId, row.ticketId);
    }
  }

  // Clean up any legacy synthetic demo aliases without losing tickets (tickets don't belong to them)
  db.prepare("DELETE FROM users WHERE username_lower IN ('bhuvan_bm_admin', 'bhuvan_bm_dept')").run();
  db.prepare("UPDATE users SET is_demo = 1 WHERE username_lower = 'bhuvan_bm' AND role = 'citizen' AND department_id IS NULL").run();

  if (!hadTicketDemoCol) {
    db.prepare('UPDATE tickets SET is_demo = 1 WHERE owner_id IS NULL').run();
  }
  if (!hadBroadcastDemoCol) {
    db.prepare("UPDATE broadcasts SET is_demo = 1 WHERE broadcastId LIKE 'BRC-SMG-%'").run();
  }

  const applied = db.prepare("SELECT version FROM schema_migrations WHERE version = '002_identity_and_demo_isolation'").get();
  if (!applied) {
    db.prepare("INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES ('001_rbac_and_catalog', ?)").run(now);
    db.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES ('002_identity_and_demo_isolation', ?)").run(now);
    appendAuditLog(db, {
      actorUserId: null,
      actorUsername: 'system',
      actorRole: 'system',
      action: 'MIGRATION_APPLIED',
      entityType: 'schema_migrations',
      entityId: '002_identity_and_demo_isolation',
      newValue: { departments: SEED_DEPARTMENTS.length, categories: SEED_CATEGORIES.length, wards: SEED_WARDS.length },
    });
  }
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const dbPath = path.resolve(process.cwd(), 'server', 'tunga2.sqlite');
  const backup = createDatabaseBackup(dbPath);
  if (backup) console.log(`Database backed up to ${backup}`);
  const db = new DatabaseSync(dbPath);
  runMigrations(db);
  const counts = {
    tickets: db.prepare('SELECT COUNT(*) as c FROM tickets').get().c,
    departments: db.prepare('SELECT COUNT(*) as c FROM departments').get().c,
    categories: db.prepare('SELECT COUNT(*) as c FROM categories').get().c,
    wards: db.prepare('SELECT COUNT(*) as c FROM wards').get().c,
  };
  console.log('Additive migration complete:', counts);
}
