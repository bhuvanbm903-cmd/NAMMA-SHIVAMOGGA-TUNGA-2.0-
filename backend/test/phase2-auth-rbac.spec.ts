import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { authenticator } from 'otplib';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { ScopeService } from '../src/modules/auth/auth.guards';
import { AuthService, IOtpSender, MockOtpSender } from '../src/modules/auth/auth.service';
import { IAuthStore } from '../src/modules/auth/auth.store';
import { AuthenticatedActor } from '../src/modules/auth/auth.types';

describe('Phase 2: Auth, OTP/TOTP, Refresh Reuse Detection, and Role+Scope RBAC', () => {
  let app: INestApplication;
  let authService: AuthService;
  let otpSender: MockOtpSender;
  let authStore: IAuthStore;
  let scopeService: ScopeService;

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    process.env.OTP_RATE_LIMIT_PHONE_PER_HOUR = '4';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    authService = app.get(AuthService);
    otpSender = app.get(IOtpSender) as MockOtpSender;
    authStore = app.get(IAuthStore);
    scopeService = app.get(ScopeService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rejects unknown fields on auth endpoints via strict ValidationPipe', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ phone: '+919845012345', injectedAdmin: true })
      .expect(400);

    expect(res.body.code).toBe('HTTP_400');
  });

  it('completes citizen OTP flow, enforces 5 max attempts, and supports DPDP export & erasure', async () => {
    const phone = '+919845099881';
    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ phone })
      .expect(200);

    const otp = otpSender.lastDispatched.get(phone)!;
    expect(otp).toMatch(/^\d{6}$/);

    // 5 failed attempts lock out the OTP
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ phone, otp: '000000' })
        .expect(401);
    }

    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp })
      .expect(429);

    // Request fresh OTP and verify successfully
    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ phone })
      .expect(200);
    const freshOtp = otpSender.lastDispatched.get(phone)!;

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({
        phone,
        otp: freshOtp,
        name: 'Fictional Citizen',
        preferredLang: 'kn',
        dpdpConsentAccepted: true,
      })
      .expect(200);

    expect(verifyRes.body.accessToken).toBeDefined();
    expect(verifyRes.body.refreshToken).toBeDefined();
    expect(verifyRes.body.user.roles).toEqual(['citizen']);

    // DPDP Data Export
    const exportRes = await request(app.getHttpServer())
      .get('/api/v1/users/me/export')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`)
      .expect(200);
    expect(exportRes.body.profile.phone).toBe(phone);

    // DPDP Account Erasure
    await request(app.getHttpServer())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`)
      .expect(200);

    // Rate limit enforcement per phone (>4 requests/hr)
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ phone }).expect(200);
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ phone }).expect(200);
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ phone }).expect(429);
  });

  it('rotates refresh tokens and revokes entire token family on reuse detection', async () => {
    const phone = '+919845077661';
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ phone }).expect(200);
    const otp = otpSender.lastDispatched.get(phone)!;

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ phone, otp })
      .expect(200);

    const r1 = loginRes.body.refreshToken;
    const refresh1 = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: r1 })
      .expect(200);
    const r2 = refresh1.body.refreshToken;
    expect(r2).not.toBe(r1);

    // Replay r1 -> must detect reuse and revoke r2's family!
    const replayRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: r1 })
      .expect(401);
    expect(replayRes.body.code).toBe('REFRESH_TOKEN_REUSE_DETECTED');

    // Now r2 must also be revoked
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: r2 })
      .expect(401);
  });

  it('authenticates staff with Argon2id password + TOTP and enforces ward/zone/dept scope isolation', async () => {
    const deptSmc = 'dept-smc-eng';
    const zoneNorth = 'zone-north';
    const ward12 = 'ward-12';
    const ward17 = 'ward-17';

    const staff = await authService.adminCreateStaffAccount({
      phone: '+919000000012',
      email: 'eng.w12@shivamogga.example',
      name: 'Fictional Ward 12 Engineer',
      password: 'StrongStaffPassword!2026',
      posting: {
        role: 'engineer',
        departmentId: deptSmc,
        wardId: ward12,
        zoneId: zoneNorth,
      },
    });

    // Reject wrong TOTP
    await request(app.getHttpServer())
      .post('/api/v1/auth/staff/login')
      .send({
        email: 'eng.w12@shivamogga.example',
        password: 'StrongStaffPassword!2026',
        totpCode: '000000',
      })
      .expect(401);

    // Login with valid TOTP
    const validTotp = authenticator.generate(staff.totpSecret);
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/staff/login')
      .send({
        email: 'eng.w12@shivamogga.example',
        password: 'StrongStaffPassword!2026',
        totpCode: validTotp,
      })
      .expect(200);

    expect(loginRes.body.user.roles).toEqual(['engineer']);

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .expect(200);

    const engineerActor: AuthenticatedActor = {
      userId: staff.user.id,
      roles: meRes.body.roles,
      postings: await authStore.getActivePostings(staff.user.id),
      preferredLang: 'en',
      sessionId: 's1',
    };

    // Allowed: own ward (ward12) + own department
    expect(() =>
      scopeService.assertCanAccessComplaint(engineerActor, {
        citizenId: 'some-citizen',
        wardId: ward12,
        zoneId: zoneNorth,
        departmentId: deptSmc,
      }),
    ).not.toThrow();

    // Forbidden: another ward (ward17) -> 403 SCOPE_FORBIDDEN
    expect(() =>
      scopeService.assertCanAccessComplaint(engineerActor, {
        citizenId: 'some-citizen',
        wardId: ward17,
        zoneId: zoneNorth,
        departmentId: deptSmc,
      }),
    ).toThrow(/outside your assigned ward/);
  });
});
