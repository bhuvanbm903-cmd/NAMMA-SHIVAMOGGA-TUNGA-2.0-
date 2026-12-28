import { loadEnvFile } from './env.mjs';
import { createTungaApp } from './app.mjs';
import { getJwtSecret } from './security.mjs';

loadEnvFile();
// Fail safely at startup rather than accepting a retired or weak signing key.
getJwtSecret();
const PORT = Number(process.env.PORT ?? 8787);
const { server } = createTungaApp();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Namma Shivamogga (Tunga 2.0) API listening on http://0.0.0.0:${PORT}`);
});
