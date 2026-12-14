import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error ESM server modules
import { createTungaApp } from '../server/app.mjs';
// @ts-expect-error ESM seed module
import { seedSuperAdmin } from '../server/seed-admin.mjs';
// @ts-expect-error ESM demo seed module
import { seedDemoAccounts } from '../server/seed-demo.mjs';
// @ts-expect-error ESM migrate module
import { SEED_DEPARTMENTS } from '../server/migrate.mjs';

let baseUrl = '';
let tempDir = '';
let dbPath = '';
let uploadsDir = '';
let appInstance: Awaited<ReturnType<typeof createTungaApp>>;

async function api(
  urlPath: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers ?? {}),
  };
  if (opts.token) {
    headers.Authorization = `Bearer ${opts.token}`;
  }
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, json: json as Record<string, unknown> };
}

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tunga-sec-test-'));
  dbPath = path.join(tempDir, 'test.sqlite');
  uploadsDir = path.join(tempDir, 'uploads');

  appInstance = createTungaApp({ dbPath, uploadsDir, enableSlaWorker: false });
  await seedSuperAdmin({
    db: appInstance.db,
    username: 'root_super_admin',
    password: 'StrongTestPassword!99',
  });
  await new Promise<void>((resolve) => {
    appInstance.server.listen(0, '127.0.0.1', () => {
      const addr = appInstance.server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  if (appInstance) {
    await appInstance.close();
  }
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('Server Auth, Argon2id, RBAC, DB Scope Isolation & Persistence', () => {
  it('forces citizen role on signup even when role: super_admin or admin is sent', async () => {
    const signup = await api('/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Privilege Escalator',
        username: 'SneakyUser',
        phone: '+919845000011',
        password: 'Password!123',
        role: 'super_admin',
        departmentId: 'ENGINEERING_ROADS',
        wardId: 12,
        platform: 'ANDROID',
      },
    });
    expect(signup.status).toBe(201);
    const user = signup.json.user as Record<string, unknown>;
    expect(user.role).toBe('citizen');
    expect(user.departmentId).toBeNull();

    // Case-insensitive duplicate username rejected
    const dup = await api('/auth/signup', {
      method: 'POST',
      body: {
        fullName: 'Dup',
        username: 'sneakyuser',
        password: 'Password!123',
      },
    });
    expect(dup.status).toBe(409);

    // Citizen receives 403 on ANY admin or staff endpoint
    const token = String(signup.json.accessToken);
    expect((await api('/admin/dashboard', { token })).status).toBe(403);
    expect((await api('/admin/users', { token })).status).toBe(403);
    expect((await api('/admin/audit', { token })).status).toBe(403);
    expect((await api('/staff/complaints', { token })).status).toBe(403);
    expect((await api('/staff/team', { token })).status).toBe(403);
  });

  it('prevents one citizen from reading or mutating another citizen complaint (404)', async () => {
    const cA = await api('/auth/signup', {
      method: 'POST',
      body: { fullName: 'Citizen A', username: 'citizen_a', password: 'Password!123', platform: 'ANDROID' },
    });
    const cB = await api('/auth/signup', {
      method: 'POST',
      body: { fullName: 'Citizen B', username: 'citizen_b', password: 'Password!123', platform: 'ANDROID' },
    });
    const tokenA = String(cA.json.accessToken);
    const tokenB = String(cB.json.accessToken);

    const created = await api('/complaints', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Water pipe burst in Vidyanagar',
        description: 'Major leak',
        category: 'water_leak',
        wardId: 12,
        mediaBefore: [],
      },
    });
    expect(created.status).toBe(201);
    const ticketId = String(created.json.ticketId);

    // Citizen B cannot see it in list or fetch by ID (404)
    const listB = await api('/complaints', { token: tokenB });
    expect(listB.status).toBe(200);
    expect((listB.json as unknown as unknown[]).length).toBe(0);

    const readB = await api(`/complaints/${ticketId}`, { token: tokenB });
    expect(readB.status).toBe(404);
    expect((await api(`/complaints/${ticketId}/comments`, { method: 'POST', token: tokenB, body: { body: 'hi' } })).status).toBe(404);
  });

  it('enforces department + ward scope: Water Engineer cannot read or alter Streetlight complaint', async () => {
    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: { username: 'ROOT_SUPER_ADMIN', password: 'StrongTestPassword!99', platform: 'WEB' },
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = String(adminLogin.json.accessToken);

    // Super Admin creates Water Ward Engineer (Ward 12) + Streetlight Citizen report
    const createWaterEng = await api('/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        username: 'water_w12_eng',
        fullName: 'Water Engineer W12',
        temporaryPassword: 'TempWater!123',
        role: 'ward_engineer',
        departmentId: 'WATER_SUPPLY_UGD',
        wardId: 12,
      },
    });
    expect(createWaterEng.status).toBe(201);

    // Must change temporary password on first login
    const engLogin = await api('/auth/login', {
      method: 'POST',
      body: { username: 'water_w12_eng', password: 'TempWater!123', platform: 'ANDROID' },
    });
    expect(engLogin.status).toBe(200);
    let engToken = String(engLogin.json.accessToken);
    expect((engLogin.json.user as Record<string, unknown>).mustChangePassword).toBe(true);

    // Blocked from regular routes until temporary password is changed
    expect((await api('/staff/complaints', { token: engToken })).status).toBe(403);

    const changed = await api('/auth/change-password', {
      method: 'POST',
      token: engToken,
      body: { currentPassword: 'TempWater!123', newPassword: 'FinalWater!987' },
    });
    expect(changed.status).toBe(200);

    // Login again with new password
    const engLogin2 = await api('/auth/login', {
      method: 'POST',
      body: { username: 'water_w12_eng', password: 'FinalWater!987', platform: 'ANDROID' },
    });
    engToken = String(engLogin2.json.accessToken);

    // Citizen files one Streetlight complaint (Ward 12) & one Water complaint (Ward 12)
    const citLogin = await api('/auth/login', {
      method: 'POST',
      body: { username: 'citizen_a', password: 'Password!123', platform: 'ANDROID' },
    });
    const citToken = String(citLogin.json.accessToken);

    const streetlight = await api('/complaints', {
      method: 'POST',
      token: citToken,
      body: { title: 'LED Streetlight dark', category: 'smart_streetlight', wardId: 12, mediaBefore: [] },
    });
    const water = await api('/complaints', {
      method: 'POST',
      token: citToken,
      body: { title: 'Water valve leaking', category: 'water_leak', wardId: 12, mediaBefore: [] },
    });

    const slId = String(streetlight.json.ticketId);
    const wId = String(water.json.ticketId);

    // Water Engineer sees ONLY Water Ward 12 complaint, NOT Streetlight complaint
    const queue = await api('/staff/complaints', { token: engToken });
    const ids = (queue.json as unknown as { ticketId: string }[]).map((t) => t.ticketId);
    expect(ids).toContain(wId);
    expect(ids).not.toContain(slId);

    // Direct access or mutation on Streetlight complaint returns 404
    expect((await api(`/staff/complaints/${slId}`, { token: engToken })).status).toBe(404);
    expect(
      (await api(`/staff/complaints/${slId}/status`, { method: 'POST', token: engToken, body: { status: 'IN_PROGRESS' } })).status,
    ).toBe(404);

    // Mutating Water Ward 12 complaint succeeds
    const updatedWater = await api(`/staff/complaints/${wId}/status`, {
      method: 'POST',
      token: engToken,
      body: { status: 'IN_PROGRESS', notes: 'Crew dispatched' },
    });
    expect(updatedWater.status).toBe(200);
    expect(updatedWater.json.status).toBe('IN_PROGRESS');
  });

  it('immediately revokes access on user block, protects last super_admin, and revokes family on refresh reuse', async () => {
    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: { username: 'root_super_admin', password: 'StrongTestPassword!99', platform: 'WEB' },
    });
    const adminToken = String(adminLogin.json.accessToken);
    const adminUser = adminLogin.json.user as { id: string };

    // Last active super_admin cannot be blocked or demoted
    expect(
      (await api(`/admin/users/${adminUser.id}`, {
        method: 'PATCH',
        token: adminToken,
        body: { isBlocked: true },
      })).status,
    ).toBe(409);
    expect(
      (await api(`/admin/users/${adminUser.id}`, {
        method: 'PATCH',
        token: adminToken,
        body: { role: 'citizen' },
      })).status,
    ).toBe(409);

    // Create normal user & verify token works, then block -> next request fails 403 immediately
    const cRes = await api('/auth/signup', {
      method: 'POST',
      body: { fullName: 'Block Me', username: 'block_target', password: 'Password!123', platform: 'ANDROID' },
    });
    const victimToken = String(cRes.json.accessToken);
    const victimId = String((cRes.json.user as { id: string }).id);
    expect((await api('/complaints', { token: victimToken })).status).toBe(200);

    await api(`/admin/users/${victimId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { isBlocked: true },
    });
    expect((await api('/complaints', { token: victimToken })).status).toBe(403);

    // Refresh token rotation & reuse detection
    const rUser = await api('/auth/signup', {
      method: 'POST',
      body: { fullName: 'Token User', username: 'reuse_tester', password: 'Password!123', platform: 'ANDROID' },
    });
    const rt1 = String(rUser.json.refreshToken);
    const refresh1 = await api('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt1 },
    });
    expect(refresh1.status).toBe(200);
    const rt2 = String(refresh1.json.refreshToken);
    expect(rt2).not.toBe(rt1);

    // Reusing old rt1 triggers full session revocation!
    const reuseAttempt = await api('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt1 },
    });
    expect(reuseAttempt.status).toBe(401);
    expect(reuseAttempt.json.code).toBe('TOKEN_REUSE_DETECTED');

    // Now even rt2 is revoked!
    const rt2Attempt = await api('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt2 },
    });
    expect(rt2Attempt.status).toBe(401);

    // Audit logs cannot be deleted or updated (trigger enforcement)
    expect(() => appInstance.db.prepare('DELETE FROM audit_logs').run()).toThrow(/append-only/i);
  });

  it('preserves sessions and complaint data across full server restarts', async () => {
    const login = await api('/auth/login', {
      method: 'POST',
      body: { username: 'citizen_a', password: 'Password!123', platform: 'ANDROID' },
    });
    const rt = String(login.json.refreshToken);
    const beforeRestartList = await api('/complaints', { token: String(login.json.accessToken) });
    const countBefore = (beforeRestartList.json as unknown as unknown[]).length;
    expect(countBefore).toBeGreaterThanOrEqual(2);

    // Shut down server & open brand new instance pointing to exact same SQLite DB
    await appInstance.close();
    appInstance = createTungaApp({ dbPath, uploadsDir, enableSlaWorker: false });
    await new Promise<void>((resolve) => {
      appInstance.server.listen(0, '127.0.0.1', () => {
        const addr = appInstance.server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // Previous refresh token still works after server restart (stay logged in!)
    const refreshed = await api('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt },
    });
    expect(refreshed.status).toBe(200);

    const afterRestartList = await api('/complaints', { token: String(refreshed.json.accessToken) });
    expect(afterRestartList.status).toBe(200);
    expect((afterRestartList.json as unknown as unknown[]).length).toBe(countBefore);
  });

  it('sets HttpOnly SameSite cookies on WEB login and enforces double-submit CSRF on mutations', async () => {
    const webRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'citizen_a', password: 'Password!123', platform: 'WEB' }),
    });
    expect(webRes.status).toBe(200);

    const setCookies = webRes.headers.getSetCookie ? webRes.headers.getSetCookie() : [webRes.headers.get('set-cookie') ?? ''];
    const joined = setCookies.join('\n');
    expect(joined).toContain('tunga_access=');
    expect(joined).toContain('HttpOnly');
    expect(joined).toContain('SameSite=Lax');
    expect(joined).toContain('tunga_csrf=');

    const accessMatch = /tunga_access=([^;]+)/.exec(joined);
    const csrfMatch = /tunga_csrf=([^;]+)/.exec(joined);
    expect(accessMatch).not.toBeNull();
    expect(csrfMatch).not.toBeNull();

    const cookieHeader = `tunga_access=${accessMatch![1]}; tunga_csrf=${csrfMatch![1]}`;

    // Cookie mutation without X-CSRF-Token must fail 403 CSRF_INVALID
    const noCsrf = await fetch(`${baseUrl}/api/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ title: 'No CSRF', category: 'pothole', wardId: 12 }),
    });
    expect(noCsrf.status).toBe(403);
    expect((await noCsrf.json()).code).toBe('CSRF_INVALID');

    // Cookie mutation with valid X-CSRF-Token succeeds 201
    const withCsrf = await fetch(`${baseUrl}/api/complaints`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        'X-CSRF-Token': decodeURIComponent(csrfMatch![1]),
      },
      body: JSON.stringify({ title: 'Valid CSRF complaint', category: 'pothole', wardId: 12 }),
    });
    expect(withCsrf.status).toBe(201);
  });

  it('seeds BHUVAN_BM across Citizen, Admin, and all 11 Departments without overwriting, isolates demo vs real data, and supports owner-only Delete my data', async () => {
    const firstSeed = await seedDemoAccounts(appInstance.db);
    expect(firstSeed.inserted).toBe(2 + SEED_DEPARTMENTS.length);
    // Re-running demo seed never overwrites or duplicates existing accounts
    const secondSeed = await seedDemoAccounts(appInstance.db);
    expect(secondSeed.inserted).toBe(0);
    expect(secondSeed.skipped).toBe(2 + SEED_DEPARTMENTS.length);

    // 1. Log in as Demo Citizen, Demo Admin, and all 11 Demo Departments using BHUVAN_BM / 12345678
    const demoCitLogin = await api('/auth/login', {
      method: 'POST',
      body: { username: 'BHUVAN_BM', password: '12345678', portalTab: 'citizen', platform: 'WEB' },
    });
    expect(demoCitLogin.status).toBe(200);
    expect((demoCitLogin.json.user as { role: string; isDemo: boolean }).role).toBe('citizen');
    expect((demoCitLogin.json.user as { isDemo: boolean }).isDemo).toBe(true);
    const demoCitToken = String(demoCitLogin.json.accessToken);

    const demoAdminLogin = await api('/auth/login', {
      method: 'POST',
      body: { username: 'BHUVAN_BM', password: '12345678', portalTab: 'admin', platform: 'WEB' },
    });
    expect(demoAdminLogin.status).toBe(200);
    expect((demoAdminLogin.json.user as { role: string; isDemo: boolean }).role).toBe('super_admin');
    expect((demoAdminLogin.json.user as { isDemo: boolean }).isDemo).toBe(true);
    const demoAdminToken = String(demoAdminLogin.json.accessToken);

    for (const dept of SEED_DEPARTMENTS) {
      const deptLogin = await api('/auth/login', {
        method: 'POST',
        body: {
          username: 'BHUVAN_BM',
          password: '12345678',
          portalTab: 'department',
          departmentId: dept.id,
          platform: 'WEB',
        },
      });
      expect(deptLogin.status).toBe(200);
      expect((deptLogin.json.user as { role: string; departmentId: string; isDemo: boolean })).toMatchObject({
        role: 'department_head',
        departmentId: dept.id,
        isDemo: true,
      });
    }

    // 2. Demo vs Real Data Separation: Demo Citizen files a demo complaint, Real Citizen files a real complaint with uploaded file
    const demoTicket = await api('/complaints', {
      method: 'POST',
      token: demoCitToken,
      body: { title: 'Demo Pothole Only', category: 'pothole', wardId: 12, mediaBefore: [] },
    });
    expect(demoTicket.status).toBe(201);
    const demoTicketId = String(demoTicket.json.ticketId);

    const realOwnerSignup = await api('/auth/signup', {
      method: 'POST',
      body: { fullName: 'Real Owner', username: 'real_erasure_user', password: 'RealPass!2026', platform: 'ANDROID' },
    });
    expect(realOwnerSignup.status).toBe(201);
    const realToken = String(realOwnerSignup.json.accessToken);
    const realUid = String((realOwnerSignup.json.user as { id: string }).id);

    const realTicket = await api('/complaints', {
      method: 'POST',
      token: realToken,
      body: {
        title: 'Real Pothole Photo',
        category: 'pothole',
        wardId: 12,
        mediaBefore: [
          {
            id: 'med-real-1',
            kind: 'photo',
            dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            mimeType: 'image/png',
            sizeBytes: 68,
            sha256: 'a'.repeat(64),
          },
        ],
      },
    });
    expect(realTicket.status).toBe(201);
    const realTicketId = String(realTicket.json.ticketId);
    const uploadedFolder = path.join(uploadsDir, realTicketId.replace(/[^a-zA-Z0-9_-]/g, '_'));
    expect(fs.existsSync(uploadedFolder)).toBe(true);

    // Demo Admin sees ONLY demo data, NEVER real ticket or real user!
    const demoAdminComplaints = await api('/admin/complaints', { token: demoAdminToken });
    const demoAdminIds = (demoAdminComplaints.json as unknown as { ticketId: string }[]).map((t) => t.ticketId);
    expect(demoAdminIds).toContain(demoTicketId);
    expect(demoAdminIds).not.toContain(realTicketId);

    const demoAdminUsers = await api('/admin/users', { token: demoAdminToken });
    const demoUserIds = (demoAdminUsers.json as unknown as { id: string }[]).map((u) => u.id);
    expect(demoUserIds).not.toContain(realUid);
    // Demo Admin cannot block/alter real user -> 404
    expect(
      (await api(`/admin/users/${realUid}`, { method: 'PATCH', token: demoAdminToken, body: { isBlocked: true } })).status,
    ).toBe(404);

    // Real Admin sees ONLY real data, NEVER demo ticket!
    const realAdminLogin = await api('/auth/login', {
      method: 'POST',
      body: { username: 'ROOT_SUPER_ADMIN', password: 'StrongTestPassword!99', portalTab: 'admin', platform: 'WEB' },
    });
    const realAdminToken = String(realAdminLogin.json.accessToken);
    const realAdminComplaints = await api('/admin/complaints', { token: realAdminToken });
    const realAdminIds = (realAdminComplaints.json as unknown as { ticketId: string }[]).map((t) => t.ticketId);
    expect(realAdminIds).toContain(realTicketId);
    expect(realAdminIds).not.toContain(demoTicketId);

    // 3. Owner-only Delete my data requires password confirmation and removes DB rows + uploaded files
    const wrongDelete = await api('/auth/delete-my-data', {
      method: 'POST',
      token: realToken,
      body: { password: 'WrongPassword!' },
    });
    expect(wrongDelete.status).toBe(403);
    expect(fs.existsSync(uploadedFolder)).toBe(true);

    const rightDelete = await api('/auth/delete-my-data', {
      method: 'POST',
      token: realToken,
      body: { password: 'RealPass!2026' },
    });
    expect(rightDelete.status).toBe(200);
    expect(rightDelete.json.deletedTickets).toBe(1);
    expect(fs.existsSync(uploadedFolder)).toBe(false);

    // Owner session is now gone; demo ticket untouched
    expect((await api('/auth/me', { token: realToken })).status).toBe(401);
    const demoCheck = await api(`/complaints/${demoTicketId}`, { token: demoCitToken });
    expect(demoCheck.status).toBe(200);
  });
});
