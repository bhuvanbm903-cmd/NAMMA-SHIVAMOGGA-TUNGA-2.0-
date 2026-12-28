import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Git blob fingerprint of the retired, publicly exposed local key.
// A fingerprint is used only as a denylist identifier, not as a signing key.
const RETIRED_KEY_FINGERPRINTS = new Set(['70687385517fa1393b4948786f45ca3291e1632b']);
export const LOCAL_KEY_PATH = 'server/.jwt-secret.v2.local';

export function keyFingerprint(value) {
  const bytes = Buffer.from(value, 'utf8');
  return crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

export function validateJwtSecret(value, retired = RETIRED_KEY_FINGERPRINTS) {
  const secret = String(value ?? '').trim();
  if (secret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
  if (retired.has(keyFingerprint(secret))) {
    throw new Error('The retired JWT key is no longer accepted. Rotate it in the environment and restart the API.');
  }
  return secret;
}

export function resolveJwtSecret({ root = process.cwd(), env = process.env } = {}) {
  const configured = String(env.JWT_SECRET ?? '').trim();
  if (configured) return validateJwtSecret(configured);
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured in production.');
  }

  // Never read the original .jwt-secret.local file, even in old local clones.
  const filename = path.resolve(root, LOCAL_KEY_PATH);
  if (fs.existsSync(filename)) return validateJwtSecret(fs.readFileSync(filename, 'utf8'));
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  const generated = crypto.randomBytes(48).toString('hex');
  try {
    fs.writeFileSync(filename, generated, { mode: 0o600, flag: 'wx' });
    return generated;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    return validateJwtSecret(fs.readFileSync(filename, 'utf8'));
  }
}
