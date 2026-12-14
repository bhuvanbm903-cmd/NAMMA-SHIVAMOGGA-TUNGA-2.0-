import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as fs from 'node:fs';
import * as path from 'node:path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { TUNGA_35_WARDS } from '../src/tunga/gis/shivamogga-gis.data';
import { ShivamoggaGisRouterService } from '../src/tunga/gis/shivamogga-gis.service';
import { TungaAuthSecurityService } from '../src/tunga/security/tunga-security.service';
import { TungaGrievanceService } from '../src/tunga/services/tunga-grievance.service';
import { IApnsAdapter, MockApnsAdapter } from '../src/tunga/workers/tunga-workers.service';

describe('Tunga 2.0 (Namma Shivamogga) Complete Backend Verification Suite', () => {
  let app: INestApplication;
  let authSecurity: TungaAuthSecurityService;
  let gisRouter: ShivamoggaGisRouterService;
  let grievanceService: TungaGrievanceService;
  let apnsMock: MockApnsAdapter;

  let citizenToken: string;
  let ward12JeToken: string;
  let ward17JeToken: string;
  let commissionerToken: string;

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    authSecurity = app.get(TungaAuthSecurityService);
    gisRouter = app.get(ShivamoggaGisRouterService);
    grievanceService = app.get(TungaGrievanceService);
    apnsMock = app.get(IApnsAdapter) as MockApnsAdapter;

    // Seed official accounts
    await authSecurity.seedOfficialAccount({
      username: 'je_ward12',
      password: 'JePassword!2026',
      role: 'WARD_JE',
      agencyId: 'SMC_ENG',
      assignedWardIds: ['12'],
    });
    await authSecurity.seedOfficialAccount({
      username: 'je_ward17',
      password: 'JePassword!2026',
      role: 'WARD_JE',
      agencyId: 'SMC_ENG',
      assignedWardIds: ['17'],
    });
    await authSecurity.seedOfficialAccount({
      username: 'commissioner_smg',
      password: 'CommPassword!2026',
      role: 'COMMISSIONER',
      agencyId: null,
      assignedWardIds: [],
    });

    // Register citizen
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ username: 'ananya_smg', password: 'CitizenPass!2026', preferredLocale: 'kn' })
      .expect(201);
    citizenToken = reg.body.accessToken;

    const l12 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'je_ward12', password: 'JePassword!2026' })
      .expect(200);
    ward12JeToken = l12.body.accessToken;

    const l17 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'je_ward17', password: 'JePassword!2026' })
      .expect(200);
    ward17JeToken = l17.body.accessToken;

    const lComm = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'commissioner_smg', password: 'CommPassword!2026' })
      .expect(200);
    commissionerToken = lComm.body.accessToken;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('seeds all 35 Shivamogga wards + SUDA peripheral layout and routes all 10 Shivamogga agencies', async () => {
    expect(TUNGA_35_WARDS.length).toBe(36); // 35 city wards + SUDA-EXT-1

    const wire = gisRouter.routeGrievance({
      lat: 13.9472,
      lng: 75.5565,
      category: 'electrical',
      title: 'Snapped live wire sparking near 100 Ft Rd',
      description: 'Urgent hazard in Vinoba Nagar',
    });
    expect(wire.agencyId).toBe('MESCOM_CSD');
    expect(wire.urgencyTier).toBe('P0_LIFE_SAFETY');
    expect(wire.slaHours).toBe(2);

    const water = gisRouter.routeGrievance({
      lat: 13.9085,
      lng: 75.561,
      category: 'water',
      title: 'Burst drinking water main near Mandli WTP',
      description: 'KUWSDB pipe leak',
    });
    expect(water.agencyId).toBe('KUWSDB_TUNGA');

    const sscl = gisRouter.routeGrievance({
      lat: 13.9235,
      lng: 75.5745,
      category: 'lighting',
      title: 'Smart LED streetlight outage in Gandhi Bazaar',
      description: 'SSCL smart pole dark',
    });
    expect(sscl.agencyId).toBe('SSCL_ICCC');

    const flood = gisRouter.routeGrievance({
      lat: 13.8965,
      lng: 75.552,
      category: 'flood',
      title: 'Tunga flood waterlogging in Urgadur',
      description: 'Gajanur outflow inundation',
    });
    expect(flood.agencyId).toBe('DC_DISASTER');
    expect(flood.urgencyTier).toBe('P0_LIFE_SAFETY');

    // Monsoon Mode halves SLA for monsoon-sensitive agencies
    await request(app.getHttpServer())
      .post('/api/v1/admin/monsoon-mode')
      .set('Authorization', `Bearer ${commissionerToken}`)
      .send({ enabled: true })
      .expect(200);
    const monsoonWire = gisRouter.routeGrievance({
      lat: 13.9472,
      lng: 75.5565,
      category: 'electrical',
      title: 'Live wire hazard',
      description: 'Snapped wire',
    });
    expect(monsoonWire.monsoonAdjusted).toBe(true);
    expect(monsoonWire.slaHours).toBe(1);
    await request(app.getHttpServer())
      .post('/api/v1/admin/monsoon-mode')
      .set('Authorization', `Bearer ${commissionerToken}`)
      .send({ enabled: false })
      .expect(200);
  });

  it('enforces 50m GPS proof-of-work lock, APNs Live Activity push, and 72h citizen reopen auto-escalation', async () => {
    // Register APNs Live Activity token
    await request(app.getHttpServer())
      .post('/api/v1/ios/live-activity-token')
      .set('Authorization', `Bearer ${ward12JeToken}`)
      .send({ apnsLiveActivityToken: 'apns-live-activity-token-iphone16' })
      .expect(200);

    // Citizen creates grievance in Ward 12 (Vidyanagar)
    const created = await request(app.getHttpServer())
      .post('/api/v1/grievances')
      .set('Authorization', `Bearer ${citizenToken}`)
      .set('Idempotency-Key', 'tunga2-proof-test-1')
      .send({
        lat: 13.9365,
        lng: 75.581,
        category: 'pothole',
        title: 'Deep pothole on Vidyanagar 3rd Cross',
        description: 'Pothole causing traffic hazard near stadium road',
        addressText: 'Vidyanagar 3rd Cross, Shivamogga',
        beforeStorageKey: 'private/BEFORE/sample-pothole.jpg',
        isAnonymous: true,
      })
      .expect(201);

    const gid = created.body.id;

    // Public feed anonymizes creatorId and serves blurredStorageKey
    const feedRes = await request(app.getHttpServer())
      .get('/api/v1/grievances/feed?wardId=12')
      .expect(200);
    const feedItem = feedRes.body.items.find((x: { id: string }) => x.id === gid);
    expect(feedItem.creatorId).toBeNull();
    expect(feedItem.media[0].blurredStorageKey).toContain('_blurred.jpg');

    // RBAC penetration: Citizen cannot alter official status -> 403
    await request(app.getHttpServer())
      .patch(`/api/v1/official/grievances/${gid}/status`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ status: 'IN_PROGRESS' })
      .expect(403);

    // RBAC penetration: Ward 17 JE cannot touch Ward 12 ticket -> 403
    await request(app.getHttpServer())
      .patch(`/api/v1/official/grievances/${gid}/status`)
      .set('Authorization', `Bearer ${ward17JeToken}`)
      .send({ status: 'IN_PROGRESS' })
      .expect(403);

    // Ward 12 JE moves to IN_PROGRESS
    await request(app.getHttpServer())
      .patch(`/api/v1/official/grievances/${gid}/status`)
      .set('Authorization', `Bearer ${ward12JeToken}`)
      .send({ status: 'IN_PROGRESS' })
      .expect(200);

    // Proof >50m away rejected with RFC 7807 HTTP 422 PROOF_LOCATION_MISMATCH
    const farProof = await request(app.getHttpServer())
      .post(`/api/v1/official/grievances/${gid}/submit-proof`)
      .set('Authorization', `Bearer ${ward12JeToken}`)
      .send({
        storageKey: 'private/AFTER_PROOF/far.jpg',
        exifLat: 13.938, // ~166m north
        exifLng: 75.581,
        exifCapturedAt: new Date(Date.now() + 1000).toISOString(),
        captureAttestationValid: true,
        remarks: 'Far away photo attempt',
      })
      .expect(422);
    expect(farProof.headers['content-type']).toContain('application/problem+json');
    expect(farProof.body.code).toBe('PROOF_LOCATION_MISMATCH');

    // Proof within 50m (~11m) accepted + APNs Live Activity update sent
    const okProof = await request(app.getHttpServer())
      .post(`/api/v1/official/grievances/${gid}/submit-proof`)
      .set('Authorization', `Bearer ${ward12JeToken}`)
      .send({
        storageKey: 'private/AFTER_PROOF/valid.jpg',
        exifLat: 13.93658,
        exifLng: 75.58105,
        exifCapturedAt: new Date(Date.now() + 2000).toISOString(),
        captureAttestationValid: true,
        remarks: 'Bitumen patch laid cleanly',
        apnsToken: 'apns-live-activity-token-iphone16',
      })
      .expect(200);
    expect(okProof.body.status).toBe('PROOF_SUBMITTED');
    expect(apnsMock.updates.length).toBeGreaterThanOrEqual(1);

    // Citizen reopens within 72h -> REOPENED + escalationTier bumped (1 -> 2)
    const reopened = await request(app.getHttpServer())
      .post(`/api/v1/grievances/${gid}/reopen`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ reason: 'Patch sunken after light rain' })
      .expect(200);
    expect(reopened.body.status).toBe('REOPENED');
    expect(reopened.body.escalationTier).toBe(2);
    expect(reopened.body.reopenCount).toBe(1);

    // Tamper-evident chained SHA-256 hash ledger verified
    const chain = reopened.body.auditLogs;
    expect(chain.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < chain.length; i++) {
      expect(chain[i].prevRowHash).toBe(chain[i - 1].rowHash);
    }
  });

  it('detects 150m spatial + semantic duplicates and supports offline batch sync idempotency', async () => {
    const precheck = await request(app.getHttpServer())
      .post('/api/v1/grievances/precheck')
      .send({
        lat: 13.93655,
        lng: 75.58102,
        category: 'pothole',
        title: 'Pothole on Vidyanagar 3rd Cross',
        description: 'Traffic hazard near stadium road',
      })
      .expect(200);
    expect(precheck.body.matches.length).toBeGreaterThanOrEqual(1);
    expect(precheck.body.prompt).toContain('Upvote (+1)');

    const syncPayload = {
      items: [
        {
          idempotencyKey: 'offline-sync-item-1',
          lat: 13.9365,
          lng: 75.581,
          category: 'garbage_missed',
          title: 'Missed auto tipper in Vidyanagar',
          description: 'Morning waste pickup skipped',
          addressText: 'Vidyanagar 5th Cross',
        },
      ],
    };

    const sync1 = await request(app.getHttpServer())
      .post('/api/v1/sync/batch')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send(syncPayload)
      .expect(200);
    const sync2 = await request(app.getHttpServer())
      .post('/api/v1/sync/batch')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send(syncPayload)
      .expect(200);
    expect(sync1.body.results[0].trackingCode).toBe(
      sync2.body.results[0].trackingCode,
    );
  });

  it('enforces 5-fail 15m auth lockout, refresh rotation reuse detection, and recovery key reset', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ username: 'lockout_user', password: 'InitialPass!2026' })
      .expect(201);

    const r1 = reg.body.refreshToken;
    const recoveryKey = reg.body.recoveryKey;

    // Rotate refresh token once, then replay old token -> reuse detection revokes family
    await request(app.getHttpServer())
      .post('/api/v1/auth/tunga-refresh')
      .send({ refreshToken: r1 })
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/auth/tunga-refresh')
      .send({ refreshToken: r1 })
      .expect(401);

    // 5 failed password attempts trigger 15m lockout
    for (let i = 0; i < 5; i++) {
      const fail = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ username: 'lockout_user', password: 'WrongPassword!' })
        .expect(401);
      expect(fail.body.message_en).toBe('Invalid username or password');
    }
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'lockout_user', password: 'InitialPass!2026' })
      .expect(429);

    // Recover using 12-char recovery key clears lockout
    await request(app.getHttpServer())
      .post('/api/v1/auth/recover')
      .send({
        username: 'lockout_user',
        recoveryKey,
        newPassword: 'RecoveredPass!2026',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'lockout_user', password: 'RecoveredPass!2026' })
      .expect(200);
  });

  it('exposes Prometheus metrics, OpenAPI /docs, immutable SQL trigger, and contains zero Bengaluru references', async () => {
    grievanceService.runSlaEscalationWorker(new Date(Date.now() + 10 * 86400_000));
    const metricsRes = await request(app.getHttpServer())
      .get('/api/v1/metrics')
      .expect(200);
    expect(metricsRes.text).toContain('tunga_sla_breach_total');
    expect(metricsRes.text).toContain('tunga_premature_closure_reopen_rate');

    await request(app.getHttpServer()).get('/docs-json').expect(200);

    const migration2 = fs.readFileSync(
      path.resolve(
        __dirname,
        '../prisma/migrations/202612140002_tunga2_pgvector_audit_chain/migration.sql',
      ),
      'utf8',
    );
    expect(migration2).toContain('CREATE EXTENSION IF NOT EXISTS vector');
    expect(migration2).toContain('trg_grievance_audit_logs_immutable');

    // Zero Bengaluru/BBMP/BESCOM/BWSSB/BMTC/BDA references across backend/src & backend/prisma
    const banned = ['bengaluru', 'bangalore', 'bbmp', 'bescom', 'bwssb', 'bmtc', /\bbda\b/i];
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (fs.statSync(full).isDirectory()) walk(full);
        else files.push(full);
      }
    };
    walk(path.resolve(__dirname, '../src'));
    walk(path.resolve(__dirname, '../prisma'));

    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      for (const pat of banned) {
        if (typeof pat === 'string') {
          expect(text.toLowerCase()).not.toContain(pat);
        } else {
          expect(text).not.toMatch(pat);
        }
      }
    }
  });
});
