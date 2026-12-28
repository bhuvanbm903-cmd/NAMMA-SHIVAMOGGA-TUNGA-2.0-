import { loadEnvFile } from './env.mjs';
import { createTungaApp } from './app.mjs';
import { getJwtSecret } from './security.mjs';
import { seedSuperAdmin } from './seed-admin.mjs';

loadEnvFile();
// Fail safely at startup rather than accepting a retired or weak signing key.
getJwtSecret();
const PORT = Number(process.env.PORT ?? 8787);
const { server, db } = createTungaApp();

// Re-provision the private hosted-demo administrator on an empty ephemeral database.
// Never promote an existing account and never log credentials.
if (process.env.NODE_ENV === 'production' && process.env.DEMO_FRONTEND_ORIGIN && process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
  const username = process.env.ADMIN_USERNAME.trim();
  const existing = db.prepare('SELECT role FROM users WHERE username_lower = ?').get(username.toLowerCase());
  if (!existing) {
    await seedSuperAdmin({ db, username, password: process.env.ADMIN_PASSWORD });
    console.log('Private hosted-demo administrator initialized.');
  } else if (existing.role !== 'super_admin') {
    throw new Error('Configured administrator username is already in use; choose a different private username.');
  }
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Namma Shivamogga (Tunga 2.0) API listening on http://0.0.0.0:${PORT}`);
});

