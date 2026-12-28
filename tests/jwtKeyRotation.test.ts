import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error Node ESM helper is intentionally JavaScript
import { keyFingerprint, LOCAL_KEY_PATH, resolveJwtSecret, validateJwtSecret } from '../server/jwt-key.mjs';
// @ts-expect-error Node ESM module is intentionally JavaScript
import { signAccessJwt, verifyAccessJwt } from '../server/security.mjs';

const roots: string[] = [];
function tempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tunga-key-test-'));
  roots.push(root);
  return root;
}
afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe('JWT signing-key rotation', () => {
  it('never reads the legacy tracked key and creates a fresh persistent local key', () => {
    const root = tempRoot();
    fs.mkdirSync(path.join(root, 'server'));
    const old = 'legacy-test-key-'.repeat(6);
    fs.writeFileSync(path.join(root, 'server', '.jwt-secret.local'), old);
    const rotated = resolveJwtSecret({ root, env: {} });
    expect(rotated).not.toBe(old);
    expect(rotated).toMatch(/^[a-f0-9]{96}$/);
    expect(fs.readFileSync(path.join(root, LOCAL_KEY_PATH), 'utf8')).toBe(rotated);
    expect(resolveJwtSecret({ root, env: {} })).toBe(rotated);
  });

  it('rejects a denylisted fingerprint and short configured keys', () => {
    const fixture = 'retired-fixture-'.repeat(5);
    expect(() => validateJwtSecret(fixture, new Set([keyFingerprint(fixture)]))).toThrow(/retired/);
    expect(() => resolveJwtSecret({ env: { JWT_SECRET: 'short' } })).toThrow(/32 characters/);
  });

  it('requires a secret in production and accepts a strong configured key', () => {
    expect(() => resolveJwtSecret({ env: { NODE_ENV: 'production' } })).toThrow(/production/);
    const fixture = 'test-only-'.repeat(8);
    expect(resolveJwtSecret({ env: { NODE_ENV: 'production', JWT_SECRET: fixture } })).toBe(fixture);
  });

  it('rejects access tokens signed before a configured-key rotation', () => {
    const prior = process.env.JWT_SECRET;
    try {
      process.env.JWT_SECRET = 'old-test-only-'.repeat(6);
      const oldToken = signAccessJwt({ sub: 'test-user' });
      expect(verifyAccessJwt(oldToken)?.sub).toBe('test-user');
      process.env.JWT_SECRET = 'new-test-only-'.repeat(6);
      expect(verifyAccessJwt(oldToken)).toBeNull();
      const newToken = signAccessJwt({ sub: 'test-user' });
      expect(verifyAccessJwt(newToken)?.sub).toBe('test-user');
    } finally {
      if (prior === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prior;
    }
  });
});
