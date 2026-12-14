import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function loadArgon2() {
  const candidates = [
    'argon2',
    path.resolve(process.cwd(), 'backend', 'node_modules', 'argon2'),
  ];
  for (const id of candidates) {
    try {
      return require(id);
    } catch {
      // try next path
    }
  }
  throw new Error('argon2 native package could not be loaded.');
}

const argon2 = loadArgon2();

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_SECONDS = 90 * 24 * 3600; // 90 days (long-lived mobile stay-logged-in)
export const VALID_ROLES = [
  'citizen',
  'field_worker',
  'ward_engineer',
  'department_head',
  'commissioner',
  'super_admin',
];

let cachedRuntimeSecret = null;

export function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  const secretFile = path.resolve(process.cwd(), 'server', '.jwt-secret.local');
  if (cachedRuntimeSecret) return cachedRuntimeSecret;
  if (fs.existsSync(secretFile)) {
    cachedRuntimeSecret = fs.readFileSync(secretFile, 'utf8').trim();
    if (cachedRuntimeSecret.length >= 32) return cachedRuntimeSecret;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.mkdirSync(path.dirname(secretFile), { recursive: true });
  fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  cachedRuntimeSecret = generated;
  return generated;
}

export async function hashPasswordArgon2id(plainPassword) {
  return argon2.hash(String(plainPassword), {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPasswordArgon2id(storedHash, candidatePassword) {
  try {
    return await argon2.verify(String(storedHash), String(candidatePassword));
  } catch {
    return false;
  }
}

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function generateOpaqueToken(bytes = 36) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function base64UrlEncode(objOrStr) {
  const buf = typeof objOrStr === 'string'
    ? Buffer.from(objOrStr, 'utf8')
    : Buffer.from(JSON.stringify(objOrStr), 'utf8');
  return buf.toString('base64url');
}

function base64UrlDecodeJson(part) {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

export function signAccessJwt(payload, ttlSeconds = ACCESS_TOKEN_TTL_SECONDS) {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const headerB64 = base64UrlEncode({ alg: 'HS256', typ: 'JWT' });
  const payloadB64 = base64UrlEncode(fullPayload);
  const signingInput = `${headerB64}.${payloadB64}`;
  const sigB64 = crypto
    .createHmac('sha256', getJwtSecret())
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${sigB64}`;
}

export function verifyAccessJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(signingInput)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = base64UrlDecodeJson(payloadB64);
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function appendAuditLog(db, entry) {
  const id = `AUD-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(
    `INSERT INTO audit_logs (
      id, actor_user_id, actor_username, actor_role, action, entity_type, entity_id,
      old_value_json, new_value_json, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    entry.actorUserId ?? null,
    entry.actorUsername ?? null,
    entry.actorRole ?? null,
    entry.action,
    entry.entityType,
    entry.entityId,
    entry.oldValue !== undefined ? JSON.stringify(entry.oldValue) : null,
    entry.newValue !== undefined ? JSON.stringify(entry.newValue) : null,
    entry.isDemo ? 1 : 0,
    Date.now(),
  );
  return id;
}
