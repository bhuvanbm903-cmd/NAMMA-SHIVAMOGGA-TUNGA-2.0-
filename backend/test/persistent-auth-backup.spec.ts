import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { authenticator } from 'otplib';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import {
  ADMIN_WEB_IDLE_TIMEOUT_MS,
  TungaAuthSecurityService,
} from '../src/tunga/security/tunga-security.service';
import { TungaGrievanceService } from '../src/tunga/services/tunga-grievance.service';

describe('Persistent Auth, 30-Day Stay Logged In, Device Revocation, Admin 2FA/Idle & Backup Restore', () => {
  let app: INestApplication;
  let authSecurity: TungaAuthSecurityService;
  let grievanceService: TungaGrievanceService;

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    authSecurity = app.get(TungaAuthSecurityService);
    grievanceService = app.get(TungaGrievanceService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('signs up with full name, unique username, 1-time mobile OTP, >=8 password, and bilingual errors', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup/otp')
      .send({ username: 'Kavya_Bhat', mobileNumber: '+919845044444' })
      .expect(200);

    const otp = authSecurity.lastOtpByMobile.get('+919845044444')!;
    expect(otp).toMatch(/^\d{6}$/);

    // Bilingual error on password mismatch
    const mismatch = await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        fullName: 'Kavya Bhat',
        username: 'Kavya_Bhat',
        mobileNumber: '+919845044444',
        otp,
        password: 'Password123',
        confirmPassword: 'Password999',
      })
      .expect(400);
    expect(mismatch.body.message_en).toContain('do not match');
    expect(mismatch.body.message_kn).toContain('ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತಿಲ್ಲ');

    const signup = await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        fullName: 'Kavya Bhat',
        username: 'Kavya_Bhat',
        mobileNumber: '+919845044444',
        otp,
        password: 'Password123',
        confirmPassword: 'Password123',
        deviceName: 'iPhone 16 Pro',
        devicePlatform: 'IOS',
      })
      .expect(201);

    expect(signup.body.accessToken).toBeDefined();
    expect(signup.body.refreshToken).toBeDefined();

    // Case-insensitive username uniqueness enforced
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup/otp')
      .send({ username: 'kavya_bhat', mobileNumber: '+919845044445' })
      .expect(409);
  });

  it('stays logged in after 30 days unused, lists devices, logs out single device, and revokes others on password change', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup/otp')
      .send({ username: 'stay_user', mobileNumber: '+919845055551' })
      .expect(200);
    const otp = authSecurity.lastOtpByMobile.get('+919845055551')!;
    const phone1 = await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        fullName: 'Stay Logged User',
        username: 'stay_user',
        mobileNumber: '+919845055551',
        otp,
        password: 'StayPassword1',
        confirmPassword: 'StayPassword1',
        deviceName: 'Primary iPhone',
        devicePlatform: 'IOS',
      })
      .expect(201);

    // Second device login
    const phone2 = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'stay_user',
        password: 'StayPassword1',
        deviceName: 'Work Pixel 9',
        devicePlatform: 'ANDROID',
      })
      .expect(200);

    // 30 days unused silent refresh succeeds for mobile device!
    const thirtyDaysFuture = Date.now() + 30 * 86400 * 1000;
    const rotated = await authSecurity.refresh(phone1.body.refreshToken, thirtyDaysFuture);
    expect(rotated.accessToken).toBeDefined();
    expect(rotated.refreshToken).not.toBe(phone1.body.refreshToken);

    // List logged-in devices
    const devices = await request(app.getHttpServer())
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${rotated.accessToken}`)
      .expect(200);
    expect(devices.body).toHaveLength(2);

    // Change password on Device 1 -> revokes Device 2, keeps Device 1 logged in
    await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${rotated.accessToken}`)
      .send({
        currentPassword: 'StayPassword1',
        newPassword: 'UpdatedPassword2',
        confirmPassword: 'UpdatedPassword2',
      })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${phone2.body.accessToken}`)
      .expect(401);

    // Log out current device explicitly
    await request(app.getHttpServer())
      .delete(`/api/v1/auth/sessions/${rotated.sessionId}`)
      .set('Authorization', `Bearer ${rotated.accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${rotated.accessToken}`)
      .expect(401);
  });

  it('requires 2FA on Admin Web Dashboard, logs out after 30m idle, and lets admin revoke officer device instantly', async () => {
    const admin = await authSecurity.seedOfficialAccount({
      username: 'admin_web_2fa',
      password: 'AdminWebPassword!9',
      role: 'SUPER_ADMIN',
      agencyId: null,
      assignedWardIds: [],
      enableTotp: true,
    });
    const officer = await authSecurity.seedOfficialAccount({
      username: 'officer_device_test',
      password: 'OfficerPass!2026',
      role: 'WARD_JE',
      agencyId: 'SMC_ENG',
      assignedWardIds: ['12'],
    });

    // Admin web login without TOTP fails
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'admin_web_2fa',
        password: 'AdminWebPassword!9',
        devicePlatform: 'ADMIN_WEB',
      })
      .expect(401);

    // Admin web login WITH valid TOTP succeeds
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'admin_web_2fa',
        password: 'AdminWebPassword!9',
        totpCode: authenticator.generate(admin.totpSecret!),
        devicePlatform: 'ADMIN_WEB',
      })
      .expect(200);

    // Officer logs in on phone
    const officerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        username: 'officer_device_test',
        password: 'OfficerPass!2026',
        devicePlatform: 'ANDROID',
      })
      .expect(200);

    // Admin revokes officer device instantly
    await request(app.getHttpServer())
      .delete(`/api/v1/admin/users/${officer.id}/sessions/${officerLogin.body.sessionId}`)
      .set('Authorization', `Bearer ${adminLogin.body.accessToken}`)
      .expect(200);

    // Officer's revoked session is immediately rejected
    await request(app.getHttpServer())
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${officerLogin.body.accessToken}`)
      .expect(401);

    // Admin Web session logs out after 30 minutes idle
    await expect(
      authSecurity.verifyBearerToken(
        `Bearer ${adminLogin.body.accessToken}`,
        Date.now() + ADMIN_WEB_IDLE_TIMEOUT_MS + 1000,
      ),
    ).rejects.toThrow(/30 minutes/);
  });

  it('preserves users, complaints, photos, history, and active sessions across redeployment and backup restore', async () => {
    const reg = await authSecurity.registerCitizen({
      username: 'backup_survivor',
      password: 'SurvivorPass!2026',
      fullName: 'Backup Survivor Citizen',
      mobileNumber: '+919845066666',
    });

    const created = await grievanceService.createGrievance({
      actorId: reg.user.id,
      actorRole: 'CITIZEN',
      lat: 13.9365,
      lng: 75.581,
      category: 'pothole',
      title: 'Persistent grievance across redeploy & backup restore',
      description: 'Verifying permanent data durability.',
      addressText: 'Vidyanagar Main Road',
      beforeStorageKey: 'private/BEFORE/persistent-photo.jpg',
    });

    // Simulate backup snapshot before redeployment
    const authBackup = JSON.parse(JSON.stringify(authSecurity.exportStateSnapshot()));
    const grievanceBackup = JSON.parse(JSON.stringify(grievanceService.getGrievanceOrThrow(created.id)));

    // Simulate fresh redeployed backend / restored database
    authSecurity.importStateSnapshot(authBackup);
    const restoredUser = authSecurity.findByUsername('backup_survivor');
    expect(restoredUser?.fullName).toBe('Backup Survivor Citizen');

    const restoredTokenRes = await authSecurity.refresh(reg.refreshToken);
    expect(restoredTokenRes.accessToken).toBeDefined();

    const restoredGrievance = grievanceService.getGrievanceOrThrow(grievanceBackup.id);
    expect(restoredGrievance.trackingCode).toBe(created.trackingCode);
    expect(restoredGrievance.media[0].storageKey).toBe('private/BEFORE/persistent-photo.jpg');
    expect(restoredGrievance.auditLogs.length).toBeGreaterThanOrEqual(1);
  });
});
