import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { authenticator } from 'otplib';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { AuthService, IOtpSender, MockOtpSender } from '../src/modules/auth/auth.service';
import {
  IIpgrsAdapter,
  IJanahitaAdapter,
  IMescomAdapter,
  ISmsGatewayAdapter,
} from '../src/modules/integrations/integrations.module';

describe('Phases 5 & 6: Admin, Analytics, CSV/PDF Exports, Integrations & Full-Role E2E RBAC', () => {
  let app: INestApplication;
  let authService: AuthService;
  let otpSender: MockOtpSender;

  let citizenToken: string;
  let ward12EngineerToken: string;
  let ward17EngineerToken: string;
  let adminToken: string;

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

    // Citizen
    const phone = '+919845088888';
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ phone }).expect(200);
    const cRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp: otpSender.lastDispatched.get(phone)! })
      .expect(200);
    citizenToken = cRes.body.accessToken;

    // Super Admin
    const admin = await authService.adminCreateStaffAccount({
      phone: '+919000009999',
      email: 'commissioner@shivamogga.example',
      name: 'Fictional Commissioner',
      password: 'Commissioner!2026',
      posting: {
        role: 'commissioner',
        departmentId: 'dept-smc-eng',
        wardId: null,
        zoneId: null,
      },
    });
    const aRes = await request(app.getHttpServer())
      .post('/api/v1/auth/staff/login')
      .send({
        email: 'commissioner@shivamogga.example',
        password: 'Commissioner!2026',
        totpCode: authenticator.generate(admin.totpSecret),
      })
      .expect(200);
    adminToken = aRes.body.accessToken;

    // Create Ward 12 & Ward 17 engineers via Admin API!
    const w12 = await request(app.getHttpServer())
      .post('/api/v1/admin/users/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        phone: '+919000009012',
        email: 'eng12.e2e@shivamogga.example',
        name: 'Eng Ward 12',
        password: 'EngineerPass!2026',
        role: 'engineer',
        departmentId: 'dept-smc-eng',
        wardId: 'ward-12',
        zoneId: 'zone-north',
      })
      .expect(201);

    const w12Login = await request(app.getHttpServer())
      .post('/api/v1/auth/staff/login')
      .send({
        email: 'eng12.e2e@shivamogga.example',
        password: 'EngineerPass!2026',
        totpCode: authenticator.generate(w12.body.totpProvisioningSecret),
      })
      .expect(200);
    ward12EngineerToken = w12Login.body.accessToken;

    const w17 = await request(app.getHttpServer())
      .post('/api/v1/admin/users/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        phone: '+919000009017',
        email: 'eng17.e2e@shivamogga.example',
        name: 'Eng Ward 17',
        password: 'EngineerPass!2026',
        role: 'engineer',
        departmentId: 'dept-smc-eng',
        wardId: 'ward-17',
        zoneId: 'zone-central',
      })
      .expect(201);

    const w17Login = await request(app.getHttpServer())
      .post('/api/v1/auth/staff/login')
      .send({
        email: 'eng17.e2e@shivamogga.example',
        password: 'EngineerPass!2026',
        totpCode: authenticator.generate(w17.body.totpProvisioningSecret),
      })
      .expect(200);
    ward17EngineerToken = w17Login.body.accessToken;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('forbids citizens and ward engineers from accessing admin endpoints and cross-ward complaints', async () => {
    // Citizen cannot access admin analytics or officer queue -> 403
    await request(app.getHttpServer())
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/officer/complaints')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(403);

    // Citizen creates a complaint in Ward 12
    const cRes = await request(app.getHttpServer())
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${citizenToken}`)
      .set('Idempotency-Key', 'idem-crossward-1')
      .send({
        categoryId: 'cat-pothole',
        title: 'Ward 12 private road complaint',
        description: 'Testing strict cross-ward scope isolation.',
        addressText: 'Vidyanagar 2nd Cross',
        latitude: 13.9365,
        longitude: 75.581,
      })
      .expect(201);

    const complaintId = cRes.body.id;

    // Ward 12 Engineer CAN read it
    await request(app.getHttpServer())
      .get(`/api/v1/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${ward12EngineerToken}`)
      .expect(200);

    // Ward 17 Engineer CANNOT read Ward 12's complaint -> 403 SCOPE_FORBIDDEN
    const forbidden = await request(app.getHttpServer())
      .get(`/api/v1/complaints/${complaintId}`)
      .set('Authorization', `Bearer ${ward17EngineerToken}`)
      .expect(403);
    expect(forbidden.body.code).toBe('SCOPE_FORBIDDEN');
  });

  it('serves admin analytics, ward GeoJSON import, alerts, CSV/PDF exports, audit search, and integration adapters', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/admin/wards/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        wards: [
          {
            wardNumber: 14,
            zoneId: 'zone-central',
            nameEn: 'Durgigudi (Sample Ward 14)',
            nameKn: 'ದುರ್ಗಿಗುಡಿ (ಮಾದರಿ ವಾರ್ಡ್ 14)',
            ring: [
              [75.560, 13.930],
              [75.566, 13.930],
              [75.566, 13.935],
              [75.560, 13.935],
              [75.560, 13.930],
            ],
            centroidLat: 13.9325,
            centroidLng: 75.563,
          },
        ],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/admin/alerts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        severity: 'warning',
        titleEn: 'Sample Monsoon Advisory',
        titleKn: 'ಮಾದರಿ ಮುಂಗಾರು ಎಚ್ಚರಿಕೆ',
        bodyEn: 'Advisory details',
        bodyKn: 'ಎಚ್ಚರಿಕೆ ವಿವರಗಳು',
        expiresAt: new Date(Date.now() + 86400_000).toISOString(),
      })
      .expect(201);

    const analytics = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(analytics.body.totalComplaints).toBeGreaterThanOrEqual(1);

    const csv = await request(app.getHttpServer())
      .get('/api/v1/admin/exports/csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(csv.text).toContain('ticket_number,status,priority');

    const pdf = await request(app.getHttpServer())
      .get('/api/v1/admin/exports/pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pdf.body.toString('utf8')).toContain('%PDF-1.4');

    const audit = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(Array.isArray(audit.body)).toBe(true);

    // Mocked external adapters behind interfaces
    const sms = app.get(ISmsGatewayAdapter);
    const ipgrs = app.get(IIpgrsAdapter);
    const janahita = app.get(IJanahitaAdapter);
    const mescom = app.get(IMescomAdapter);

    expect((await sms.sendSms({ toPhone: '+919000000001', message: 'Test', language: 'kn' })).providerMessageId).toContain('MOCK-SMS');
    expect((await ipgrs.syncTicket({ ticketNumber: 'SMG-2026-000001', departmentCode: 'SMC_ENG', summary: 'Test' })).externalRefId).toContain('IPGRS-1902');
    expect((await janahita.forwardGrievance({ ticketNumber: 'SMG-2026-000001', wardNumber: 12, categoryCode: 'POTHOLE' })).janahitaAckId).toContain('JANAHITA');
    expect((await mescom.createOutageTicket({ ticketNumber: 'SMG-2026-000001', latitude: 13.93, longitude: 75.58, isLifeSafety: true })).mescomDocketId).toContain('MESCOM-1912');
  });
});
