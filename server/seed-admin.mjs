import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { loadEnvFile } from './env.mjs';
import { createDatabaseBackup, runMigrations } from './migrate.mjs';
import { appendAuditLog, hashPasswordArgon2id } from './security.mjs';

export async function seedSuperAdmin({ db, username, password }) {
  const cleanUsername = String(username ?? '').trim();
  const cleanPassword = String(password ?? '');

  if (!cleanUsername || cleanUsername.length < 3) {
    throw new Error('ADMIN_USERNAME in .env is required (min 3 chars). No default username is allowed.');
  }
  if (!cleanPassword || cleanPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD in .env is required (min 8 chars). No default password is allowed.');
  }

  const usernameLower = cleanUsername.toLowerCase();
  const passwordHash = await hashPasswordArgon2id(cleanPassword);
  const now = Date.now();

  const existing = db.prepare('SELECT id, role FROM users WHERE username_lower = ?').get(usernameLower);
  if (existing) {
    db.prepare(
      `UPDATE users
       SET username = ?, password_hash = ?, role = 'super_admin', is_blocked = 0,
           must_change_password = 0, failed_attempts = 0, locked_until = NULL, updated_at = ?
       WHERE id = ?`,
    ).run(cleanUsername, passwordHash, now, existing.id);

    appendAuditLog(db, {
      actorUserId: existing.id,
      actorUsername: cleanUsername,
      actorRole: 'super_admin',
      action: 'SEED_SUPER_ADMIN_UPDATED',
      entityType: 'users',
      entityId: existing.id,
      oldValue: { role: existing.role },
      newValue: { username: cleanUsername, role: 'super_admin' },
    });
    return { id: existing.id, username: cleanUsername, created: false };
  }

  const id = `usr-${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO users (
      id, username, username_lower, full_name, phone, password_hash, role,
      department_id, ward_id, is_blocked, must_change_password, failed_attempts,
      locked_until, created_at, updated_at
    ) VALUES (?, ?, ?, ?, NULL, ?, 'super_admin', NULL, NULL, 0, 0, 0, NULL, ?, ?)`,
  ).run(id, cleanUsername, usernameLower, `${cleanUsername} (Super Admin)`, passwordHash, now, now);

  appendAuditLog(db, {
    actorUserId: id,
    actorUsername: cleanUsername,
    actorRole: 'super_admin',
    action: 'SEED_SUPER_ADMIN_CREATED',
    entityType: 'users',
    entityId: id,
    newValue: { username: cleanUsername, role: 'super_admin' },
  });
  return { id, username: cleanUsername, created: true };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  loadEnvFile();
  const dbPath = path.resolve(process.cwd(), 'server', 'tunga2.sqlite');
  createDatabaseBackup(dbPath);
  const db = new DatabaseSync(dbPath);
  runMigrations(db);
  const res = await seedSuperAdmin({
    db,
    username: process.env.ADMIN_USERNAME,
    password: process.env.ADMIN_PASSWORD,
  });
  console.log(
    res.created
      ? `Created first Super Admin "${res.username}" (${res.id})`
      : `Updated Super Admin "${res.username}" (${res.id})`,
  );
}
