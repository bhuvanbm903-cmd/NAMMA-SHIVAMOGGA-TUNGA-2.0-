import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  appendAuditLog,
  generateOpaqueToken,
  hashPasswordArgon2id,
  REFRESH_TOKEN_TTL_SECONDS,
  sha256Hex,
  signAccessJwt,
  verifyPasswordArgon2id,
} from './security.mjs';
import { authenticateRequest, parseCookies } from './rbac.mjs';

function buildAuthCookies({ accessToken, refreshToken, csrfToken, clear = false }) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  if (clear) {
    return [
      `tunga_access=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
      `tunga_refresh=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
      `tunga_csrf=; SameSite=Lax; Path=/; Max-Age=0${secure}`,
    ];
  }
  return [
    `tunga_access=${encodeURIComponent(accessToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${ACCESS_TOKEN_TTL_SECONDS}${secure}`,
    `tunga_refresh=${encodeURIComponent(refreshToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${REFRESH_TOKEN_TTL_SECONDS}${secure}`,
    `tunga_csrf=${encodeURIComponent(csrfToken)}; SameSite=Lax; Path=/; Max-Age=${REFRESH_TOKEN_TTL_SECONDS}${secure}`,
  ];
}

function sanitizeUser(row) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    phone: row.phone ?? null,
    role: row.role,
    departmentId: row.department_id ?? null,
    wardId: row.ward_id ?? null,
    isDemo: row.is_demo === 1,
    mustChangePassword: row.must_change_password === 1,
    isBlocked: row.is_blocked === 1,
  };
}

function issueSessionAndTokens(db, user, meta = {}) {
  const now = Date.now();
  const sessionId = `sess-${crypto.randomUUID()}`;
  const familyId = `fam-${crypto.randomUUID()}`;
  const refreshToken = generateOpaqueToken(36);
  const csrfToken = generateOpaqueToken(24);
  const expiresAt = now + REFRESH_TOKEN_TTL_SECONDS * 1000;
  const platform = String(meta.platform ?? 'WEB').toUpperCase();
  const isAdminWeb =
    platform === 'ADMIN_WEB' ||
    (platform === 'WEB' && ['super_admin', 'commissioner'].includes(user.role))
      ? 1
      : 0;

  db.prepare(
    `INSERT INTO sessions (
      id, user_id, refresh_token_hash, family_id, device_id, device_name, platform,
      is_admin_web, revoked_at, reuse_detected_at, last_active_at, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?)`,
  ).run(
    sessionId,
    user.id,
    sha256Hex(refreshToken),
    familyId,
    String(meta.deviceId ?? 'dev-default').slice(0, 80),
    String(meta.deviceName ?? (platform === 'ANDROID' ? 'Android Device' : 'Web Browser')).slice(0, 80),
    platform,
    isAdminWeb,
    now,
    expiresAt,
    now,
  );

  const accessToken = signAccessJwt({
    sub: user.id,
    sid: sessionId,
    username: user.username,
  });

  return {
    sessionId,
    accessToken,
    refreshToken,
    csrfToken,
    accessExpiresAtEpoch: now + ACCESS_TOKEN_TTL_SECONDS * 1000,
    adminIdleTimeoutMinutes: Number(process.env.ADMIN_IDLE_TIMEOUT_MINUTES ?? 30),
    user: sanitizeUser(user),
  };
}

export async function handleAuthRoutes({ req, apiPath, db, uploadsDir, readBody }) {
  // The built-in mock OTP is local-only; it cannot deliver an SMS.
  if (process.env.NODE_ENV === 'production' && apiPath.startsWith('/auth/otp/')) {
    return { status: 503, data: { error: 'SMS verification is not configured for this hosted demo.' } };
  }
  // POST /auth/otp/request
  if (req.method === 'POST' && apiPath === '/auth/otp/request') {
    const body = await readBody(req);
    const target = String(body.phoneOrUser ?? body.phone ?? '').trim();
    const purpose = String(body.purpose ?? 'signup');
    if (!target || !['signup', 'reset_password', 'verify_phone'].includes(purpose)) {
      return { status: 400, data: { error: 'Valid phoneOrUser and purpose required.' } };
    }
    const code = String(crypto.randomInt(100000, 999999));
    const now = Date.now();
    db.prepare(
      `INSERT INTO otp_codes (id, phone_or_user, purpose, otp_hash, attempts, expires_at, consumed_at, created_at)
       VALUES (?, ?, ?, ?, 0, ?, NULL, ?)`,
    ).run(`otp-${crypto.randomUUID()}`, target.toLowerCase(), purpose, sha256Hex(`${target.toLowerCase()}:${code}`), now + 5 * 60_000, now);

    // Mock OTP output strictly to server console (never exposed to browser response!)
    console.log(`[MOCK OTP] purpose=${purpose} target=${target} code=${code}`);
    return { status: 200, data: { sent: true, expiresInSeconds: 300 } };
  }

  // POST /auth/signup — ALWAYS creates citizen, ignores any role/scope in body!
  if (req.method === 'POST' && apiPath === '/auth/signup') {
    const body = await readBody(req);
    const fullName = String(body.fullName ?? '').trim();
    const username = String(body.username ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const password = String(body.password ?? '');
    const wardId = Number.isInteger(Number(body.wardId)) ? Number(body.wardId) : 12;

    if (fullName.length < 2) {
      return { status: 400, data: { error: 'Full name is required (min 2 chars).' } };
    }
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      return { status: 400, data: { error: 'Username must be 3-32 chars (letters, numbers, _, ., -).' } };
    }
    if (password.length < 8) {
      return { status: 400, data: { error: 'Password must be at least 8 characters.' } };
    }

    const usernameLower = username.toLowerCase();
    const dup = db
      .prepare("SELECT id FROM users WHERE username_lower = ? AND role = 'citizen' AND COALESCE(department_id, '') = ''")
      .get(usernameLower);
    if (dup) {
      return { status: 409, data: { error: 'Username is already taken.' } };
    }

    if (body.otp) {
      const targetKey = phone.toLowerCase();
      const otpRow = db
        .prepare(
          `SELECT * FROM otp_codes
           WHERE phone_or_user = ? AND consumed_at IS NULL AND expires_at >= ?
           ORDER BY created_at DESC LIMIT 1`,
        )
        .get(targetKey, Date.now());
      if (!otpRow || otpRow.otp_hash !== sha256Hex(`${targetKey}:${String(body.otp).trim()}`)) {
        return { status: 401, data: { error: 'Invalid or expired OTP.' } };
      }
      db.prepare('UPDATE otp_codes SET consumed_at = ? WHERE id = ?').run(Date.now(), otpRow.id);
    }

    const now = Date.now();
    const userId = `usr-${crypto.randomUUID()}`;
    const passwordHash = await hashPasswordArgon2id(password);

    // SECURITY INVARIANT: hardcode role='citizen', department_id=NULL, is_demo=0 regardless of request body
    db.prepare(
      `INSERT INTO users (
        id, username, username_lower, full_name, phone, password_hash, role,
        department_id, ward_id, is_demo, is_blocked, must_change_password, failed_attempts,
        locked_until, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'citizen', NULL, ?, 0, 0, 0, 0, NULL, ?, ?)`,
    ).run(userId, username, usernameLower, fullName, phone || null, passwordHash, wardId, now, now);

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const issued = issueSessionAndTokens(db, created, body);

    appendAuditLog(db, {
      actorUserId: userId,
      actorUsername: username,
      actorRole: 'citizen',
      isDemo: false,
      action: 'CITIZEN_SIGNUP',
      entityType: 'users',
      entityId: userId,
      newValue: { username, role: 'citizen', isDemo: false, ignoredRequestedRole: body.role ?? null },
    });

    const isWeb = String(body.platform ?? 'WEB').toUpperCase().includes('WEB');
    return {
      status: 201,
      headers: isWeb ? { 'Set-Cookie': buildAuthCookies(issued) } : undefined,
      data: issued,
    };
  }

  // POST /auth/login — resolves unique account by (username_lower, role, department_id)
  if (req.method === 'POST' && apiPath === '/auth/login') {
    const body = await readBody(req);
    const username = String(body.username ?? '').trim();
    const password = String(body.password ?? '');
    if (!username || !password) {
      return { status: 400, data: { error: 'Username and password are required.' } };
    }

    const portalTab = String(body.portalTab ?? '').trim().toLowerCase();
    const requestedRole = String(body.role ?? '').trim();
    const departmentId = body.departmentId ? String(body.departmentId).trim() : '';
    const rawUserLower = username.toLowerCase();
    const now = Date.now();

    let candidates = [];
    if (portalTab === 'citizen') {
      candidates = db
        .prepare("SELECT * FROM users WHERE username_lower = ? AND role = 'citizen' ORDER BY is_demo ASC")
        .all(rawUserLower);
    } else if (portalTab === 'admin') {
      candidates = db
        .prepare("SELECT * FROM users WHERE username_lower = ? AND role IN ('super_admin', 'commissioner') ORDER BY is_demo ASC")
        .all(rawUserLower);
    } else if (portalTab === 'department') {
      if (departmentId) {
        candidates = db
          .prepare(
            "SELECT * FROM users WHERE username_lower = ? AND role IN ('department_head', 'ward_engineer', 'field_worker') AND department_id = ? ORDER BY is_demo ASC",
          )
          .all(rawUserLower, departmentId);
      } else {
        candidates = db
          .prepare(
            "SELECT * FROM users WHERE username_lower = ? AND role IN ('department_head', 'ward_engineer', 'field_worker') ORDER BY is_demo ASC",
          )
          .all(rawUserLower);
      }
    } else if (requestedRole) {
      candidates = departmentId
        ? db
            .prepare('SELECT * FROM users WHERE username_lower = ? AND role = ? AND department_id = ? ORDER BY is_demo ASC')
            .all(rawUserLower, requestedRole, departmentId)
        : db
            .prepare('SELECT * FROM users WHERE username_lower = ? AND role = ? ORDER BY is_demo ASC')
            .all(rawUserLower, requestedRole);
    } else {
      candidates = db
        .prepare('SELECT * FROM users WHERE username_lower = ? ORDER BY is_demo ASC')
        .all(rawUserLower);
    }

    if (candidates.length === 0) {
      return { status: 401, data: { error: 'Invalid username or password.' } };
    }
    if (candidates.length > 1 && !portalTab && !requestedRole) {
      return { status: 400, data: { error: 'Select Citizen, Admin, or Department role before signing in.' } };
    }

    // Match the candidate whose Argon2id password verifies (safe if same role has multiple depts/scopes)
    let user = null;
    for (const c of candidates) {
      if (c.is_blocked === 1) continue;
      if (c.locked_until && c.locked_until > now) continue;
      if (await verifyPasswordArgon2id(c.password_hash, password)) {
        user = c;
        break;
      }
    }

    if (!user) {
      const target = candidates[0];
      if (target.is_blocked === 1) {
        return { status: 403, data: { code: 'ACCOUNT_BLOCKED', error: 'Account is blocked by administrator.' } };
      }
      if (target.locked_until && target.locked_until > now) {
        const retryAfterSeconds = Math.ceil((target.locked_until - now) / 1000);
        return {
          status: 429,
          data: {
            code: 'LOGIN_BACKOFF',
            retryAfterSeconds,
            error: `Too many failed attempts. Retry in ${retryAfterSeconds}s.`,
          },
        };
      }
      const nextAttempts = (target.failed_attempts ?? 0) + 1;
      const lockedUntil =
        nextAttempts >= 5
          ? now + Math.min(3600, 30 * Math.pow(2, nextAttempts - 5)) * 1000
          : null;
      db.prepare('UPDATE users SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE id = ?').run(
        nextAttempts,
        lockedUntil,
        now,
        target.id,
      );
      appendAuditLog(db, {
        actorUserId: target.id,
        actorUsername: target.username,
        actorRole: target.role,
        isDemo: target.is_demo === 1,
        action: 'LOGIN_FAILED',
        entityType: 'users',
        entityId: target.id,
        newValue: { failedAttempts: nextAttempts, lockedUntil },
      });
      return { status: 401, data: { error: 'Invalid username or password.' } };
    }

    db.prepare('UPDATE users SET failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?').run(now, user.id);
    const issued = issueSessionAndTokens(db, user, body);

    appendAuditLog(db, {
      actorUserId: user.id,
      actorUsername: user.username,
      actorRole: user.role,
      isDemo: user.is_demo === 1,
      action: 'LOGIN_SUCCESS',
      entityType: 'sessions',
      entityId: issued.sessionId,
      newValue: { platform: body.platform ?? 'WEB', portalTab: portalTab || user.role, isDemo: user.is_demo === 1 },
    });

    const isWeb = String(body.platform ?? 'WEB').toUpperCase().includes('WEB');
    return {
      status: 200,
      headers: isWeb ? { 'Set-Cookie': buildAuthCookies(issued) } : undefined,
      data: issued,
    };
  }

  // POST /auth/refresh — rotating refresh token with reuse detection!
  if (req.method === 'POST' && apiPath === '/auth/refresh') {
    const body = await readBody(req);
    const cookies = parseCookies(req);
    const fromCookie = !body.refreshToken && Boolean(cookies.tunga_refresh);
    if (fromCookie) {
      const csrfHeader = req.headers['x-csrf-token'];
      if (!cookies.tunga_csrf || !csrfHeader || csrfHeader !== cookies.tunga_csrf) {
        return { status: 403, data: { code: 'CSRF_INVALID', error: 'Invalid CSRF token.' } };
      }
    }

    const rawRefresh = String(body.refreshToken ?? cookies.tunga_refresh ?? '').trim();
    if (!rawRefresh) {
      return { status: 401, data: { error: 'Refresh token is required.' } };
    }

    const now = Date.now();
    const tokenHash = sha256Hex(rawRefresh);

    // 1. Reuse detection: if token was previously rotated, revoke entire session family immediately!
    const reused = db.prepare('SELECT * FROM used_refresh_tokens WHERE token_hash = ?').get(tokenHash);
    if (reused) {
      db.prepare('UPDATE sessions SET revoked_at = ?, reuse_detected_at = ? WHERE family_id = ?').run(
        now,
        now,
        reused.family_id,
      );
      appendAuditLog(db, {
        actorUserId: null,
        actorUsername: 'security_guard',
        actorRole: 'system',
        action: 'REFRESH_TOKEN_REUSE_REVOKED',
        entityType: 'sessions',
        entityId: reused.session_id,
        newValue: { familyId: reused.family_id },
      });
      return {
        status: 401,
        headers: fromCookie ? { 'Set-Cookie': buildAuthCookies({ clear: true }) } : undefined,
        data: { code: 'TOKEN_REUSE_DETECTED', error: 'Refresh token reuse detected. Session revoked.' },
      };
    }

    const session = db.prepare('SELECT * FROM sessions WHERE refresh_token_hash = ?').get(tokenHash);
    if (!session || session.revoked_at !== null || session.expires_at < now) {
      return {
        status: 401,
        headers: fromCookie ? { 'Set-Cookie': buildAuthCookies({ clear: true }) } : undefined,
        data: { error: 'Invalid or revoked refresh token.' },
      };
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id);
    if (!user || user.is_blocked === 1) {
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(now, session.id);
      return {
        status: 403,
        headers: fromCookie ? { 'Set-Cookie': buildAuthCookies({ clear: true }) } : undefined,
        data: { code: 'ACCOUNT_BLOCKED', error: 'Account is blocked.' },
      };
    }

    // Rotate refresh token atomically & archive used token hash
    const nextRefresh = generateOpaqueToken(36);
    const nextCsrf = generateOpaqueToken(24);
    db.prepare('INSERT OR IGNORE INTO used_refresh_tokens (token_hash, session_id, family_id, used_at) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      session.id,
      session.family_id,
      now,
    );
    db.prepare('UPDATE sessions SET refresh_token_hash = ?, last_active_at = ? WHERE id = ?').run(
      sha256Hex(nextRefresh),
      now,
      session.id,
    );

    const accessToken = signAccessJwt({
      sub: user.id,
      sid: session.id,
      username: user.username,
    });

    const payload = {
      sessionId: session.id,
      accessToken,
      refreshToken: nextRefresh,
      csrfToken: nextCsrf,
      accessExpiresAtEpoch: now + ACCESS_TOKEN_TTL_SECONDS * 1000,
      adminIdleTimeoutMinutes: Number(process.env.ADMIN_IDLE_TIMEOUT_MINUTES ?? 30),
      user: sanitizeUser(user),
    };

    return {
      status: 200,
      headers: fromCookie ? { 'Set-Cookie': buildAuthCookies(payload) } : undefined,
      data: payload,
    };
  }

  // POST /auth/otp/reset-password
  if (req.method === 'POST' && apiPath === '/auth/otp/reset-password') {
    const body = await readBody(req);
    const usernameOrPhone = String(body.usernameOrPhone ?? '').trim().toLowerCase();
    const otp = String(body.otp ?? '').trim();
    const newPassword = String(body.newPassword ?? '');
    if (newPassword.length < 8) {
      return { status: 400, data: { error: 'New password must be >= 8 characters.' } };
    }
    const user = db
      .prepare('SELECT * FROM users WHERE username_lower = ? OR lower(COALESCE(phone, \'\')) = ?')
      .get(usernameOrPhone, usernameOrPhone);
    if (!user) return { status: 401, data: { error: 'Invalid or expired OTP.' } };

    const otpRow = db
      .prepare(
        `SELECT * FROM otp_codes
         WHERE phone_or_user IN (?, ?) AND purpose = 'reset_password' AND consumed_at IS NULL AND expires_at >= ?
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(user.username_lower, (user.phone ?? '').toLowerCase(), Date.now());
    if (!otpRow || (otpRow.otp_hash !== sha256Hex(`${user.username_lower}:${otp}`) && otpRow.otp_hash !== sha256Hex(`${(user.phone ?? '').toLowerCase()}:${otp}`))) {
      return { status: 401, data: { error: 'Invalid or expired OTP.' } };
    }
    const now = Date.now();
    const hash = await hashPasswordArgon2id(newPassword);
    db.prepare('UPDATE otp_codes SET consumed_at = ? WHERE id = ?').run(now, otpRow.id);
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?').run(hash, now, user.id);
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, user.id);

    appendAuditLog(db, {
      actorUserId: user.id,
      actorUsername: user.username,
      actorRole: user.role,
      action: 'PASSWORD_RESET_OTP',
      entityType: 'users',
      entityId: user.id,
    });
    return { status: 200, data: { ok: true } };
  }

  // POST /auth/logout
  if (req.method === 'POST' && apiPath === '/auth/logout') {
    const auth = authenticateRequest(req, db, { allowPasswordChangeRequired: true });
    if (auth.ok) {
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(Date.now(), auth.sessionId);
      appendAuditLog(db, {
        actorUserId: auth.actor.id,
        actorUsername: auth.actor.username,
        actorRole: auth.actor.role,
        action: 'LOGOUT',
        entityType: 'sessions',
        entityId: auth.sessionId,
      });
    }
    return {
      status: 200,
      headers: { 'Set-Cookie': buildAuthCookies({ clear: true }) },
      data: { ok: true },
    };
  }

  // POST /auth/change-password
  if (req.method === 'POST' && apiPath === '/auth/change-password') {
    const auth = authenticateRequest(req, db, { allowPasswordChangeRequired: true });
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };
    const body = await readBody(req);
    const currentPassword = String(body.currentPassword ?? '');
    const newPassword = String(body.newPassword ?? '');
    if (newPassword.length < 8) {
      return { status: 400, data: { error: 'New password must be at least 8 characters.' } };
    }
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(auth.actor.id);
    const validCurrent = await verifyPasswordArgon2id(userRow.password_hash, currentPassword);
    if (!validCurrent) {
      return { status: 401, data: { error: 'Current password is incorrect.' } };
    }
    const now = Date.now();
    const newHash = await hashPasswordArgon2id(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?').run(
      newHash,
      now,
      auth.actor.id,
    );
    // Revoke all other active sessions on password change
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL').run(
      now,
      auth.actor.id,
      auth.sessionId,
    );
    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'users',
      entityId: auth.actor.id,
    });
    return { status: 200, data: { ok: true, mustChangePassword: false } };
  }

  // GET /auth/me
  if (req.method === 'GET' && apiPath === '/auth/me') {
    const auth = authenticateRequest(req, db, { allowPasswordChangeRequired: true });
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };
    return {
      status: 200,
      data: {
        user: auth.actor,
        sessionId: auth.sessionId,
        adminIdleTimeoutMinutes: Number(process.env.ADMIN_IDLE_TIMEOUT_MINUTES ?? 30),
      },
    };
  }

  // GET /auth/sessions
  if (req.method === 'GET' && apiPath === '/auth/sessions') {
    const auth = authenticateRequest(req, db, { allowPasswordChangeRequired: true });
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };
    const rows = db
      .prepare(
        `SELECT id, device_id, device_name, platform, is_admin_web, last_active_at, expires_at, created_at
         FROM sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY last_active_at DESC`,
      )
      .all(auth.actor.id);
    return {
      status: 200,
      data: rows.map((r) => ({
        sessionId: r.id,
        deviceId: r.device_id,
        deviceName: r.device_name,
        platform: r.platform,
        isAdminWeb: r.is_admin_web === 1,
        lastActiveAt: new Date(r.last_active_at).toISOString(),
        isCurrent: r.id === auth.sessionId,
      })),
    };
  }

  // DELETE /auth/sessions/:id
  if (req.method === 'DELETE' && apiPath.startsWith('/auth/sessions/')) {
    const auth = authenticateRequest(req, db, { allowPasswordChangeRequired: true });
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };
    const targetId = decodeURIComponent(apiPath.slice('/auth/sessions/'.length));
    const target = db.prepare('SELECT * FROM sessions WHERE id = ?').get(targetId);
    if (!target || (target.user_id !== auth.actor.id && auth.actor.role !== 'super_admin')) {
      return { status: 404, data: { error: 'Session not found.' } };
    }
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL').run(Date.now(), targetId);
    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      action: 'SESSION_REVOKED',
      entityType: 'sessions',
      entityId: targetId,
    });
    return {
      status: 200,
      headers: targetId === auth.sessionId ? { 'Set-Cookie': buildAuthCookies({ clear: true }) } : undefined,
      data: { ok: true, revokedCurrent: targetId === auth.sessionId },
    };
  }

  // POST /auth/delete-my-data — ONLY the owner can erase their own account, complaints, comments & uploaded files
  if ((req.method === 'POST' && apiPath === '/auth/delete-my-data') || (req.method === 'DELETE' && apiPath === '/auth/my-data')) {
    const auth = authenticateRequest(req, db, { allowPasswordChangeRequired: true });
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };
    const body = await readBody(req);
    const password = String(body.password ?? '');
    if (!password) {
      return { status: 400, data: { error: 'Password confirmation is required to delete your data.' } };
    }
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(auth.actor.id);
    if (!userRow) return { status: 404, data: { error: 'Account not found.' } };

    const validPwd = await verifyPasswordArgon2id(userRow.password_hash, password);
    if (!validPwd) {
      return { status: 403, data: { error: 'Incorrect password. Data was not deleted.' } };
    }

    const ownedTickets = db.prepare('SELECT ticketId FROM tickets WHERE owner_id = ?').all(auth.actor.id);
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.prepare('DELETE FROM complaint_comments WHERE author_id = ?').run(auth.actor.id);
      for (const tk of ownedTickets) {
        db.prepare('DELETE FROM complaint_comments WHERE ticket_id = ?').run(tk.ticketId);
      }
      db.prepare('DELETE FROM tickets WHERE owner_id = ?').run(auth.actor.id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(auth.actor.id);
      if (userRow.phone) {
        db.prepare('DELETE FROM otp_codes WHERE phone_or_user = ?').run(String(userRow.phone).toLowerCase());
      }
      db.prepare('DELETE FROM otp_codes WHERE phone_or_user = ?').run(userRow.username_lower);
      db.prepare('DELETE FROM users WHERE id = ?').run(auth.actor.id);
      appendAuditLog(db, {
        actorUserId: null,
        actorUsername: 'erased-by-owner',
        actorRole: auth.actor.role,
        isDemo: auth.actor.isDemo,
        action: 'USER_DATA_ERASED',
        entityType: 'users',
        entityId: auth.actor.id,
        oldValue: { erasedTickets: ownedTickets.length, isDemo: auth.actor.isDemo },
      });
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    if (uploadsDir) {
      for (const tk of ownedTickets) {
        const safeTicketDir = String(tk.ticketId).replace(/[^a-zA-Z0-9_-]/g, '_');
        const dirPath = path.resolve(uploadsDir, safeTicketDir);
        if (dirPath.startsWith(path.resolve(uploadsDir)) && fs.existsSync(dirPath)) {
          fs.rmSync(dirPath, { recursive: true, force: true });
        }
      }
    }

    return {
      status: 200,
      headers: { 'Set-Cookie': buildAuthCookies({ clear: true }) },
      data: { ok: true, deletedTickets: ownedTickets.length },
    };
  }

  return null;
}

