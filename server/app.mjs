import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { loadEnvFile } from './env.mjs';
import { createDatabaseBackup, runMigrations } from './migrate.mjs';
import { handleAuthRoutes } from './authRoutes.mjs';
import { handleAdminRoutes } from './adminRoutes.mjs';
import { handleComplaintRoutes } from './complaintRoutes.mjs';

export function createTungaApp({
  dbPath = path.resolve(process.cwd(), 'server', 'tunga2.sqlite'),
  uploadsDir = path.resolve(process.cwd(), 'server', 'uploads'),
  enableSlaWorker = true,
  enableAutoBackups = enableSlaWorker,
} = {}) {
  loadEnvFile();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });

  const db = new DatabaseSync(dbPath);
  runMigrations(db);

  function runAutomatedBackup() {
    try {
      const dbBackup = createDatabaseBackup(dbPath);
      const backupDir = path.join(path.dirname(dbPath), 'backups');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      if (fs.existsSync(uploadsDir)) {
        const uploadsBackup = path.join(backupDir, `uploads-${stamp}`);
        fs.cpSync(uploadsDir, uploadsBackup, { recursive: true });
      }
      return dbBackup;
    } catch {
      return null;
    }
  }

  let backupTimer = null;
  if (enableAutoBackups && dbPath !== ':memory:') {
    runAutomatedBackup();
    backupTimer = setInterval(runAutomatedBackup, 6 * 3600 * 1000);
    backupTimer.unref();
  }

  const allowedOrigin = process.env.DEMO_FRONTEND_ORIGIN?.trim();
  const originIsAllowed = (origin) => !origin || !allowedOrigin || origin === allowedOrigin;

  function sendJson(req, res, status, data, extraHeaders = {}) {
    const origin = req.headers.origin;
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      ...(originIsAllowed(origin) ? { 'Access-Control-Allow-Origin': origin ?? '*' } : {}),
      'Vary': 'Origin',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CSRF-Token, X-Client-Platform',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      ...extraHeaders,
    };
    res.writeHead(status, headers);
    res.end(JSON.stringify(data));
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let totalBytes = 0;
      req.on('data', (chunk) => {
        totalBytes += chunk.length;
        if (totalBytes > 25_000_000) {
          reject(new Error('Payload too large'));
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        try {
          const raw = Buffer.concat(chunks).toString('utf8');
          resolve(raw ? JSON.parse(raw) : {});
        } catch (err) {
          reject(err);
        }
      });
      req.on('error', reject);
    });
  }

  let slaTimer = null;
  if (enableSlaWorker) {
    slaTimer = setInterval(() => {
      const now = Date.now();
      const rows = db.prepare('SELECT ticketId, status, slaDeadlineEpoch, payloadJson FROM tickets').all();
      for (const row of rows) {
        if (
          ['SUBMITTED', 'ROUTED', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(row.status) &&
          now > row.slaDeadlineEpoch
        ) {
          const ticket = JSON.parse(row.payloadJson);
          const nextTier = Math.min(3, (ticket.escalationTier ?? 1) + 1);
          ticket.status = 'ESCALATED';
          ticket.escalationTier = nextTier;
          ticket.slaDeadlineEpoch = now + 12 * 3600 * 1000;
          ticket.updatedAtEpoch = now;
          ticket.auditTimeline.push({
            eventId: `EVT-${now}-SLA`,
            actorUid: 'SYSTEM_SLA_WORKER',
            actorName: 'Tunga SQLite SLA Worker',
            actorRole: 'system',
            actionType: 'SLA_BREACH_ESCALATED',
            timestampEpoch: now,
            notes: `Server SLA breach escalated ticket to Tier ${nextTier}.`,
          });
          db.prepare(
            'UPDATE tickets SET status = ?, slaDeadlineEpoch = ?, payloadJson = ? WHERE ticketId = ?',
          ).run(ticket.status, ticket.slaDeadlineEpoch, JSON.stringify(ticket), ticket.ticketId);
        }
      }
    }, 60_000);
    slaTimer.unref();
  }

  const server = http.createServer(async (req, res) => {
    if (!originIsAllowed(req.headers.origin)) {
      return sendJson(req, res, 403, { error: 'Origin not allowed' });
    }
    if (req.method === 'OPTIONS') {
      return sendJson(req, res, 204, {});
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    // Support both `/auth/*`, `/admin/*`, `/staff/*`, `/complaints/*` AND `/api/*` aliases
    const apiPath = url.pathname.replace(/^\/api(?=\/|$)/, '') || '/';

    if (req.method === 'GET' && apiPath === '/health') {
      return sendJson(req, res, 200, {
        service: 'Namma Shivamogga (Tunga 2.0) API',
        status: 'ok',
        ...(process.env.NODE_ENV !== 'production' ? { sqlite: dbPath, uploadsDir } : {}),
      });
    }

    try {
      const authResult = await handleAuthRoutes({ req, apiPath, db, uploadsDir, readBody });
      if (authResult) {
        return sendJson(req, res, authResult.status, authResult.data, authResult.headers);
      }

      const adminResult = await handleAdminRoutes({ req, apiPath, db, readBody });
      if (adminResult) {
        return sendJson(req, res, adminResult.status, adminResult.data, adminResult.headers);
      }

      const compResult = await handleComplaintRoutes({ req, res, apiPath, db, uploadsDir, readBody });
      if (compResult) {
        if (compResult.handled) return;
        return sendJson(req, res, compResult.status, compResult.data, compResult.headers);
      }

      return sendJson(req, res, 404, { error: 'Endpoint not found' });
    } catch (err) {
      return sendJson(req, res, 400, { error: err instanceof Error ? err.message : 'Bad request' });
    }
  });

  return {
    server,
    db,
    close: () =>
      new Promise((resolve) => {
        if (slaTimer) clearInterval(slaTimer);
        if (backupTimer) clearInterval(backupTimer);
        server.close(() => {
          db.close();
          resolve();
        });
      }),
  };
}

