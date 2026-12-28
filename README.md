# Namma Shivamogga — Tunga 2.0

A student-developed civic grievance and municipal-service prototype for Shivamogga, Karnataka. It explores how citizens can report local issues, track resolution progress, and communicate with municipal departments through one application.

**Project status:** Academic prototype under development. This is not an official municipal service; real-world deployment or adoption by government departments has not been independently verified.

- [Web demo](https://namma-shivamogga-tunga-2-0.vercel.app)
- [Hosted API health check](https://namma-shivamogga-tunga-api.onrender.com/api/health)
- [Report a bug or suggest an improvement](https://github.com/bhuvanbm903-cmd/NAMMA-SHIVAMOGGA-TUNGA-2.0-/issues)
- [Contribution guide](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [MIT license](LICENSE)

## Features

- Citizen dashboard, complaint reporting, ticket details and status tracking.
- Department staff work queues and map views.
- Administrative dashboard and role-based access control.
- Localized application interface and light/dark themes.
- SQLite-backed local API, session handling and complaint persistence.
- Capacitor Android project for mobile development.

## Architecture

| Directory | Purpose |
| --- | --- |
| `src/` | React 19, TypeScript and Vite frontend |
| `server/` | Node.js HTTP API and SQLite data storage |
| `backend/` | Separate NestJS/PostGIS backend implementation; see its [documentation](backend/README.md) |
| `android/` | Capacitor Android project |
| `tests/` | Vitest frontend, domain and local API tests |

## Run locally

Use Node.js 22.13+ (the local API requires the built-in SQLite module), npm, and Git.

```bash
git clone https://github.com/bhuvanbm903-cmd/NAMMA-SHIVAMOGGA-TUNGA-2.0-.git
cd NAMMA-SHIVAMOGGA-TUNGA-2.0-
npm ci
npm ci --prefix backend
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`. The backend dependency installation supplies the native Argon2 package used by the local server. Set a private `JWT_SECRET` in `.env` for local development; never commit the value. For example, generate a random value locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.

Start the API and frontend in separate terminals:

```bash
npm run server
```

```bash
npm run dev
```

Open http://localhost:5173. The Vite development server proxies API requests to port 8787. Use synthetic test data only; do not enter real civic complaints or private contact details into the academic demo.

### Rotate your local JWT signing key

After updating an existing checkout, stop the local API, run `npm run security:rotate-jwt`, and restart `npm run server`. The key is generated locally, stored in ignored `.env`, and never printed. See [security policy](SECURITY.md) for externally configured keys and hosted instances.

### Tests and build

```bash
npm test
npm run build
```

The existing tests cover complaint routing, session persistence, server-side security and UI flows. See [Actions](https://github.com/bhuvanbm903-cmd/NAMMA-SHIVAMOGGA-TUNGA-2.0-/actions) for actual CI results. For the separate NestJS service, see [backend/README.md](backend/README.md).

## Hosted academic demo (Render + Vercel)

The Node.js SQLite API is deployed on Render's free web-service plan, in Singapore. Vercel forwards `/api/*` requests to the API using `vercel.json`. The hosted database and uploads are separate from local development and can be erased on inactivity, restart, or redeploy. Use only invented test names, contact details, complaints, and files. The first request after inactivity can be slow. Do not use the hosted demo for official civic services, real personal data, or durable storage.

Render settings: repository root, branch `main`, Node.js 24.24.0, build `npm ci --prefix backend --omit=dev`, start `npm run server`, health path `/api/health`. Set `NODE_ENV=production`, `DEMO_FRONTEND_ORIGIN` to the web demo origin, and a privately generated `JWT_SECRET` in Render's environment settings. No signing key belongs in Git.

Hosted users start with a fresh database. Sign up a synthetic citizen account with a unique password; existing offline/local accounts are not imported. SMS OTP and password reset are unavailable until a real, verified SMS provider is integrated. Public privileged demo credentials are not seeded on the hosted service. Admin and department demonstration accounts require deliberate secure provisioning.

## Demo and screenshots

The screenshots below were captured from the deployed academic web demo on 28 December 2026. The dashboard shows demonstration data, not verified municipal statistics or evidence of actual adoption.

### Login screen

![Deployed demo login screen](demo-login.jpg)

### Citizen dashboard

![Deployed demo citizen dashboard showing sample data](demo-citizen-dashboard.jpg)

If you contribute screenshots, use demo data only and remove personal information.

## Feedback and contribution

Try the local prototype with synthetic data and share reproducible feedback via [GitHub Issues](https://github.com/bhuvanbm903-cmd/NAMMA-SHIVAMOGGA-TUNGA-2.0-/issues/new/choose). Useful feedback includes usability problems, accessibility improvements, incorrect routing or status handling, and installation difficulties. Please distinguish real testing from proposed features.

## License

Original project software is licensed under the [MIT License](LICENSE). Third-party dependencies, assets and other material retain their applicable licenses. The license does not imply municipal endorsement or authorization.

