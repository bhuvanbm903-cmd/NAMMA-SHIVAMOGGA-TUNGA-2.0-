import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createDatabaseBackup, runMigrations, SEED_DEPARTMENTS } from './migrate.mjs';
import { appendAuditLog, hashPasswordArgon2id } from './security.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DB_PATH = path.join(__dirname, 'tunga2.sqlite');

/**
 * Seeds demo BHUVAN_BM accounts ONLY if they do not already exist for a (username_lower, role, department_id) key.
 * NEVER overwrites existing demo or real accounts.
 */
export async function seedDemoAccounts(dbOrPath = DEFAULT_DB_PATH) {
  let db;
  let shouldClose = false;
  if (typeof dbOrPath === 'string') {
    createDatabaseBackup(dbOrPath);
    db = new DatabaseSync(dbOrPath);
    runMigrations(db);
    shouldClose = true;
  } else {
    db = dbOrPath;
  }

  const now = Date.now();
  const demoPassHash = await hashPasswordArgon2id('12345678');

  const demoSpecs = [
    {
      username: 'BHUVAN_BM',
      usernameLower: 'bhuvan_bm',
      fullName: 'Bhuvan B M (Demo Citizen)',
      phone: '+919845000001',
      role: 'citizen',
      departmentId: null,
      wardId: 12,
    },
    {
      username: 'BHUVAN_BM',
      usernameLower: 'bhuvan_bm',
      fullName: 'Bhuvan B M (Demo Admin)',
      phone: '+919845000002',
      role: 'super_admin',
      departmentId: null,
      wardId: 0,
    },
    ...SEED_DEPARTMENTS.map((dept) => ({
      username: 'BHUVAN_BM',
      usernameLower: 'bhuvan_bm',
      fullName: `Bhuvan B M (${dept.nameEn} Demo)`,
      phone: '+919845000003',
      role: 'department_head',
      departmentId: dept.id,
      wardId: 12,
    })),
  ];

  let inserted = 0;
  let skipped = 0;

  for (const spec of demoSpecs) {
    const existing = db
      .prepare(
        `SELECT id FROM users
         WHERE username_lower = ? AND role = ? AND COALESCE(department_id, '') = COALESCE(?, '')`,
      )
      .get(spec.usernameLower, spec.role, spec.departmentId);

    if (existing) {
      skipped += 1;
      continue;
    }

    const id = `demo-${spec.role}-${spec.departmentId ?? 'root'}-${crypto.randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO users (
        id, username, username_lower, full_name, phone, password_hash, role,
        department_id, ward_id, is_demo, is_blocked, must_change_password, failed_attempts,
        locked_until, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0, 0, NULL, ?, ?)`,
    ).run(
      id,
      spec.username,
      spec.usernameLower,
      spec.fullName,
      spec.phone,
      demoPassHash,
      spec.role,
      spec.departmentId,
      spec.wardId,
      now,
      now,
    );
    appendAuditLog(db, {
      actorUserId: id,
      actorUsername: spec.username,
      actorRole: spec.role,
      isDemo: true,
      action: 'SEED_DEMO_ACCOUNT',
      entityType: 'users',
      entityId: id,
      newValue: { username: spec.username, role: spec.role, departmentId: spec.departmentId, isDemo: true },
    });
    inserted += 1;
  }

  if (shouldClose) db.close();
  return { inserted, skipped };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  seedDemoAccounts()
    .then((res) => {
      console.log('Seeded BHUVAN_BM demo login accounts (insert-only, never overwritten):', res);
    })
    .catch((err) => {
      console.error('Demo seed failed:', err);
      process.exit(1);
    });
}
