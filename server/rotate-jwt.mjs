import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { LOCAL_KEY_PATH } from './jwt-key.mjs';

// Local developer utility. Stop the API before running, then restart it.
if (process.env.JWT_SECRET?.trim()) {
  console.error('JWT_SECRET is supplied by your shell or hosting platform. Rotate it there, then restart the API.');
  process.exitCode = 1;
} else if (process.env.NODE_ENV === 'production') {
  console.error('For production, rotate JWT_SECRET through your hosting secret manager, then restart all instances.');
  process.exitCode = 1;
} else {
  const filename = path.resolve(process.cwd(), '.env');
  const current = fs.existsSync(filename) ? fs.readFileSync(filename, 'utf8') : '';
  const lines = current.split(/\r?\n/).filter(line => !/^\s*JWT_SECRET\s*=/.test(line));
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  const next = [...lines, 'JWT_SECRET=' + crypto.randomBytes(48).toString('hex'), ''].join('\n');
  const temp = filename + '.rotate-' + crypto.randomUUID();
  try {
    fs.writeFileSync(temp, next, { mode: 0o600, flag: 'wx' });
    fs.renameSync(temp, filename);
    // The local fallback should not retain a stale, previously used key.
    const fallback = path.resolve(process.cwd(), LOCAL_KEY_PATH);
    if (fs.existsSync(fallback)) fs.unlinkSync(fallback);
    console.log('Local JWT signing key rotated in the ignored .env file. Restart the API. Old access tokens will fail.');
    console.log('Existing refresh sessions may remain valid; revoke them separately if they might be compromised.');
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}
