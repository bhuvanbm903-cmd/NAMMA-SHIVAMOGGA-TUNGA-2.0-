import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as fs from 'node:fs';
import * as path from 'node:path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';

describe('Phase 1: Schema, Migrations, and NestJS Modular Monolith Skeleton', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('registers all 18 domain modules in AppModule', () => {
    const appModuleSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/app.module.ts'),
      'utf8',
    );
    const expectedModules = [
      'AuthModule',
      'UsersModule',
      'RolesModule',
      'GeoModule',
      'DepartmentsModule',
      'CategoriesModule',
      'ComplaintsModule',
      'MediaModule',
      'WorkflowModule',
      'AssignmentModule',
      'SlaEscalationModule',
      'NotificationsModule',
      'AlertsModule',
      'FeedbackModule',
      'AnalyticsModule',
      'IntegrationsModule',
      'AuditModule',
      'AdminModule',
    ];
    for (const mod of expectedModules) {
      expect(appModuleSrc).toContain(mod);
    }
  });

  it('defines all 26 tables, PostGIS MultiPolygon SRID 4326, GiST indexes, and append-only triggers in SQL migration', () => {
    const migrationSql = fs.readFileSync(
      path.resolve(
        __dirname,
        '../prisma/migrations/202612140001_init_postgis_schema/migration.sql',
      ),
      'utf8',
    );

    const requiredTables = [
      'users',
      'sessions',
      'otp_requests',
      'devices',
      'roles',
      'officer_postings',
      'departments',
      'categories',
      'zones',
      'wards',
      'complaints',
      'complaint_media',
      'status_history',
      'assignments',
      'escalations',
      'sla_policies',
      'holidays',
      'supports',
      'comments',
      'feedback',
      'alerts',
      'notifications',
      'outbox',
      'idempotency_keys',
      'audit_logs',
      'ticket_sequences',
    ];
    for (const table of requiredTables) {
      expect(migrationSql).toContain(`CREATE TABLE ${table}`);
    }

    expect(migrationSql).toContain('CREATE EXTENSION IF NOT EXISTS postgis');
    expect(migrationSql).toContain('geometry(MultiPolygon, 4326)');
    expect(migrationSql).toContain('USING GIST (boundary)');
    expect(migrationSql).toContain('USING GIST (location)');
    expect(migrationSql).toContain('next_smg_ticket_number');
    expect(migrationSql).toContain('trg_audit_logs_immutable');
    expect(migrationSql).toContain('trg_status_history_immutable');
    expect(migrationSql).toContain('name_en TEXT NOT NULL');
    expect(migrationSql).toContain('name_kn TEXT NOT NULL');
    expect(migrationSql).toContain('deleted_at TIMESTAMPTZ');
  });

  it('serves /api/v1/health and /api/v1/health/ready with x-request-id and security headers', async () => {
    const liveRes = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(liveRes.body.status).toBe('ok');
    expect(liveRes.body.timezone).toBe('Asia/Kolkata');
    expect(liveRes.headers['x-request-id']).toBeDefined();
    expect(liveRes.headers['x-content-type-options']).toBe('nosniff');

    const readyRes = await request(app.getHttpServer())
      .get('/api/v1/health/ready')
      .expect(200);
    expect(readyRes.body.status).toBe('ready');
  });

  it('returns consistent bilingual error envelope with requestId on unknown routes', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/nonexistent-endpoint')
      .set('x-request-id', 'test-req-123')
      .expect(404);

    expect(res.body).toMatchObject({
      code: 'HTTP_404',
      requestId: 'test-req-123',
      fieldErrors: [],
    });
    expect(typeof res.body.message_en).toBe('string');
    expect(typeof res.body.message_kn).toBe('string');
  });
});
