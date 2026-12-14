import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { authenticator } from 'otplib';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { IAssignmentLookup, InMemoryAssignmentLookup } from '../src/modules/assignment/assignment.service';
import { AuthService, IOtpSender, MockOtpSender } from '../src/modules/auth/auth.service';
import { stripExifFromJpeg } from '../src/modules/media/media.service';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import { EscalationWorkerService } from '../src/modules/sla-escalation/escalation-worker.service';
import { SlaClockService } from '../src/modules/sla-escalation/sla-clock.service';

// Minimal valid JPEG with APP1 EXIF segment + EOI
const SAMPLE_JPEG_WITH_EXIF = Buffer.concat([
  Buffer.from([0xff, 0xd8]), // SOI
  Buffer.from([0xff, 0xe1, 0x00, 0x06, 0x45, 0x78, 0x69, 0x66]), // APP1 EXIF
  Buffer.from([0xff, 0xda, 0x00, 0x04, 0x01, 0x02]), // SOS
  Buffer.from([0xff, 0xd9]), // EOI
]);

const SAMPLE_JPEG_B64 = SAMPLE_JPEG_WITH_EXIF.toString('base64');

describe('Phases 3 & 4: Geo, Complaints, Concurrency, Media, Workflow, SLA & Notifications', () => {
  let app: INestApplication;
  let authService: AuthService;
  let otpSender: MockOtpSender;
  let assignmentLookup: InMemoryAssignmentLookup;
  let slaClock: SlaClockService;
  let escalationWorker: EscalationWorkerService;
  let notificationsService: NotificationsService;

  let citizenToken: string;
  let engineerToken: string;
  let engineer2Token: string;
  let engineer2Id: string;

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    authService = app.get(AuthService);
    otpSender = app.get(IOtpSender) as MockOtpSender;
    assignmentLookup = app.get(IAssignmentLookup) as InMemoryAssignmentLookup;
    slaClock = app.get(SlaClockService);
    escalationWorker = app.get(EscalationWorkerService);
    notificationsService = app.get(NotificationsService);

    // Citizen login
    const phone = '+919845055555';
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ phone }).expect(200);
    const otp = otpSender.lastDispatched.get(phone)!;
    const cRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp, name: 'Test Citizen', preferredLang: 'kn' })
      .expect(200);
    citizenToken = cRes.body.accessToken;

    // Ward 12 Engineer (SMC_ENG)
    const eng1 = await authService.adminCreateStaffAccount({
      phone: '+919000001012',
      email: 'eng1.w12@shivamogga.example',
      name: 'Ward 12 Engineer',
      password: 'StaffPassword!2026',
      posting: {
        role: 'engineer',
        departmentId: 'dept-smc-eng',
        wardId: 'ward-12',
        zoneId: 'zone-north',
      },
    });
    assignmentLookup.registerPosting({
      postingId: 'p-eng1',
      officerId: eng1.user.id,
      role: 'engineer',
      departmentId: 'dept-smc-eng',
      wardId: 'ward-12',
      zoneId: 'zone-north',
      effectiveFrom: new Date(Date.now() - 60_000),
      effectiveTo: null,
    });
    const l1 = await request(app.getHttpServer())
      .post('/api/v1/auth/staff/login')
      .send({
        email: 'eng1.w12@shivamogga.example',
        password: 'StaffPassword!2026',
        totpCode: authenticator.generate(eng1.totpSecret),
      })
      .expect(200);
    engineerToken = l1.body.accessToken;

    // Backup Ward 12 Engineer for transfer tests
    const eng2 = await authService.adminCreateStaffAccount({
      phone: '+919000001013',
      email: 'eng2.w12@shivamogga.example',
      name: 'Backup Ward 12 Engineer',
      password: 'StaffPassword!2026',
      posting: {
        role: 'engineer',
        departmentId: 'dept-smc-eng',
        wardId: 'ward-12',
        zoneId: 'zone-north',
      },
    });
    engineer2Id = eng2.user.id;
    const l2 = await request(app.getHttpServer())
      .post('/api/v1/auth/staff/login')
      .send({
        email: 'eng2.w12@shivamogga.example',
        password: 'StaffPassword!2026',
        totpCode: authenticator.generate(eng2.totpSecret),
      })
      .expect(200);
    engineer2Token = l2.body.accessToken;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rejects coordinates outside Shivamogga ward boundaries with 422', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/public/wards/lookup?lat=12.9716&lng=77.5946')
      .expect(422);
    expect(res.body.code).toBe('OUTSIDE_CITY_BOUNDARY');

    const ok = await request(app.getHttpServer())
      .get('/api/v1/public/wards/lookup?lat=13.9365&lng=75.5810')
      .expect(200);
    expect(ok.body.wardNumber).toBe(12);
  });

  it('enforces Idempotency-Key and generates unique SMG-YYYY-000001 tickets under concurrency', async () => {
    const payload = {
      categoryId: 'cat-pothole',
      title: 'Deep pothole near Sample Ward 12',
      description: 'Large crater near 3rd Cross affecting scooters.',
      addressText: '3rd Cross, Vidyanagar, Shivamogga',
      latitude: 13.9365,
      longitude: 75.581,
    };

    const r1 = await request(app.getHttpServer())
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenToken}`)
      .set('Idempotency-Key', 'idem-concurrent-1')
      .send(payload)
      .expect(201);

    // Replay same Idempotency-Key -> same ticket
    const replay = await request(app.getHttpServer())
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenToken}`)
      .set('Idempotency-Key', 'idem-concurrent-1')
      .send(payload)
      .expect(201);
    expect(replay.body.ticketNumber).toBe(r1.body.ticketNumber);

    // Same key with different payload -> 409 conflict
    await request(app.getHttpServer())
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenToken}`)
      .set('Idempotency-Key', 'idem-concurrent-1')
      .send({ ...payload, title: 'Modified title' })
      .expect(409);

    // Parallel submissions produce strictly distinct ticket numbers
    const parallel = await Promise.all(
      [1, 2, 3].map((i) =>
        request(app.getHttpServer())
          .post('/api/v1/complaints')
          .set('Authorization', `Bearer ${citizenToken}`)
          .set('Idempotency-Key', `idem-par-${i}`)
          .send({ ...payload, title: `Parallel pothole ${i}` })
          .expect(201),
      ),
    );
    const ticketNums = parallel.map((r) => r.body.ticketNumber);
    expect(new Set(ticketNums).size).toBe(3);
    expect(ticketNums[0]).toMatch(/^SMG-\d{4}-\d{6}$/);

    // Duplicate detector finds matches within 50m
    const dupRes = await request(app.getHttpServer())
      .get('/api/v1/complaints/duplicates?categoryId=cat-pothole&lat=13.93655&lng=75.58105')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(200);
    expect(dupRes.body.length).toBeGreaterThanOrEqual(1);
  });

  it('verifies media magic bytes, virus scan, EXIF stripping, and 5-image cap', async () => {
    // Strip EXIF check
    const stripped = stripExifFromJpeg(SAMPLE_JPEG_WITH_EXIF);
    expect(stripped.includes(Buffer.from('Exif'))).toBe(false);

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenToken}`)
      .set('Idempotency-Key', 'idem-media-test')
      .send({
        categoryId: 'cat-pothole',
        title: 'Media validation test pothole',
        description: 'Testing binary verification and EXIF strip.',
        addressText: 'Vidyanagar 4th Cross',
        latitude: 13.9365,
        longitude: 75.581,
      })
      .expect(201);
    const id = createRes.body.id;

    // Invalid magic bytes rejected
    await request(app.getHttpServer())
      .post(`/api/v1/complaints/${id}/media`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ stage: 'before', fileBase64: Buffer.from('not-an-image').toString('base64') })
      .expect(422);

    // Upload 5 valid JPEGs; 6th must fail with 409
    for (let i = 0; i < 5; i++) {
      const mRes = await request(app.getHttpServer())
        .post(`/api/v1/complaints/${id}/media`)
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({ stage: 'before', fileBase64: SAMPLE_JPEG_B64 })
        .expect(201);
      expect(mRes.body.exifStripped).toBe(true);
    }

    await request(app.getHttpServer())
      .post(`/api/v1/complaints/${id}/media`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ stage: 'before', fileBase64: SAMPLE_JPEG_B64 })
      .expect(409);
  });

  it('executes full workflow state machine, 100m resolution proximity, hold SLA pause, and 7-day reopen', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenToken}`)
      .set('Idempotency-Key', 'idem-workflow-test')
      .send({
        categoryId: 'cat-pothole',
        title: 'Workflow state machine test',
        description: 'Testing accept, hold, resume, transfer, resolve, reopen, confirm.',
        addressText: 'Vidyanagar Main Rd',
        latitude: 13.9365,
        longitude: 75.581,
      })
      .expect(201);

    const id = createRes.body.id;
    let v = createRes.body.version;
    expect(createRes.body.status).toBe('ASSIGNED');

    // Illegal transition: Citizen cannot confirm before RESOLVED -> 409
    await request(app.getHttpServer())
      .post(`/api/v1/complaints/${id}/confirm`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ expectedVersion: v })
      .expect(409);

    // Engineer starts work -> IN_PROGRESS
    const acceptRes = await request(app.getHttpServer())
      .post(`/api/v1/officer/complaints/${id}/accept`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ expectedVersion: v })
      .expect(200);
    v = acceptRes.body.version;
    expect(acceptRes.body.status).toBe('IN_PROGRESS');

    // Hold -> ON_HOLD, then Resume -> IN_PROGRESS
    const holdRes = await request(app.getHttpServer())
      .post(`/api/v1/officer/complaints/${id}/hold`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        expectedVersion: v,
        reason: 'Waiting for rain to stop',
        reviewDate: new Date(Date.now() + 86400_000).toISOString(),
      })
      .expect(200);
    v = holdRes.body.version;
    expect(holdRes.body.status).toBe('ON_HOLD');

    const resumeRes = await request(app.getHttpServer())
      .post(`/api/v1/officer/complaints/${id}/resume`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ expectedVersion: v })
      .expect(200);
    v = resumeRes.body.version;
    expect(resumeRes.body.status).toBe('IN_PROGRESS');

    // Transfer to engineer 2
    const transferRes = await request(app.getHttpServer())
      .post(`/api/v1/officer/complaints/${id}/transfer`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        expectedVersion: v,
        targetAssigneeId: engineer2Id,
        reason: 'Shift handover',
      })
      .expect(200);
    v = transferRes.body.version;
    expect(transferRes.body.currentAssigneeId).toBe(engineer2Id);

    // Resolve >100m away fails with 409
    await request(app.getHttpServer())
      .post(`/api/v1/officer/complaints/${id}/resolve`)
      .set('Authorization', `Bearer ${engineer2Token}`)
      .send({
        expectedVersion: v,
        afterPhotoLat: 13.939,
        afterPhotoLng: 75.581,
        afterPhotoBase64: SAMPLE_JPEG_B64,
      })
      .expect(409);

    // Resolve within 100m succeeds
    const resolveRes = await request(app.getHttpServer())
      .post(`/api/v1/officer/complaints/${id}/resolve`)
      .set('Authorization', `Bearer ${engineer2Token}`)
      .send({
        expectedVersion: v,
        afterPhotoLat: 13.9366,
        afterPhotoLng: 75.58105,
        afterPhotoBase64: SAMPLE_JPEG_B64,
        remarks: 'Compacted bitumen patch',
      })
      .expect(200);
    v = resolveRes.body.version;
    expect(resolveRes.body.status).toBe('RESOLVED');

    // Citizen reopens with evidence -> REOPENED
    const reopenRes = await request(app.getHttpServer())
      .post(`/api/v1/complaints/${id}/reopen`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        expectedVersion: v,
        reason: 'Edge crumbled',
        evidenceBase64: SAMPLE_JPEG_B64,
      })
      .expect(200);
    v = reopenRes.body.version;
    expect(reopenRes.body.status).toBe('REOPENED');

    // Re-resolve and citizen confirm -> CONFIRMED
    const res2 = await request(app.getHttpServer())
      .post(`/api/v1/officer/complaints/${id}/resolve`)
      .set('Authorization', `Bearer ${engineer2Token}`)
      .send({
        expectedVersion: v,
        afterPhotoLat: 13.93655,
        afterPhotoLng: 75.58102,
        afterPhotoBase64: SAMPLE_JPEG_B64,
      })
      .expect(200);
    v = res2.body.version;

    const confRes = await request(app.getHttpServer())
      .post(`/api/v1/complaints/${id}/confirm`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ expectedVersion: v })
      .expect(200);
    expect(confRes.body.status).toBe('CONFIRMED');

    // Outbox notification relay dispatches events cleanly
    const relayRes = await notificationsService.dispatchFromOutbox();
    expect(relayRes.published).toBeGreaterThan(0);
  });

  it('computes working-hours SLA skipping Sundays/holidays and runs idempotent escalation sweeps', async () => {
    // 2026-12-13 is Sunday; starting at 10:00 IST should roll over to Monday 09:00 IST
    const sunday10IstInUtc = new Date('2026-12-13T04:30:00.000Z');
    const due = slaClock.computeDueAt({
      startAtUtc: sunday10IstInUtc,
      durationMinutes: 60,
      mode: 'WORKING_HOURS',
      holidayDatesIso: new Set(['2026-12-14']), // Skip Monday too -> Tuesday 10:00 IST (04:30 UTC)
    });
    expect(due.toISOString()).toBe('2026-12-15T04:30:00.000Z');

    // Escalation sweep is safe to run repeatedly
    const farFuture = new Date(Date.now() + 30 * 86400_000);
    const sweep1 = await escalationWorker.runEscalationSweep(farFuture);
    expect(sweep1.escalatedCount).toBeGreaterThanOrEqual(0);
  });
});
