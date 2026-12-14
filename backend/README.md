# Shivamogga Civic Grievance Platform — Production Backend (NestJS + PostGIS)

Modular-monolith backend serving the Flutter citizen/officer app and Next.js admin dashboard for Shivamogga City, Karnataka.

## One Command to Run Everything
```bash
docker compose up --build
```
Services started:
- **PostgreSQL 16 + PostGIS 3.4** (`localhost:5432`)
- **Redis 7** (`localhost:6379`)
- **MinIO S3 Storage** (`localhost:9000`, console `localhost:9001`)
- **NestJS API (`/api/v1`, Swagger `/api/docs`)** (`localhost:3000`)

## Local Verification Without Docker
```bash
npm install
npx prisma validate
npx prisma generate
npm run typecheck
npm run build
npm test
```

## Module Map (Modular Monolith)
`auth`, `users`, `roles`, `geo`, `departments`, `categories`, `complaints`, `media`, `workflow`, `assignment`, `sla-escalation`, `notifications`, `alerts`, `feedback`, `analytics`, `integrations`, `audit`, `admin`
