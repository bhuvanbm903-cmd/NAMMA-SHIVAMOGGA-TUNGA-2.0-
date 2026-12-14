import { loadEnvFile } from './env.mjs';
import { createTungaApp } from './app.mjs';

loadEnvFile();
const PORT = Number(process.env.PORT ?? 8787);
const { server } = createTungaApp();

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Namma Shivamogga (Tunga 2.0) API listening on http://0.0.0.0:${PORT}`);
});
