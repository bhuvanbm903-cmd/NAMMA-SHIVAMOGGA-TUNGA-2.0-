import { verifyAccessJwt } from './security.mjs';

export function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

export function extractAuthContext(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookies = parseCookies(req);
  if (cookies.tunga_access) {
    return { token: cookies.tunga_access, viaCookie: true, csrfCookie: cookies.tunga_csrf };
  }
  return { token: null, viaCookie: false };
}

/**
 * Authenticates request AND reads live role, scope, and block state from SQLite on every call.
 */
export function authenticateRequest(req, db, { allowPasswordChangeRequired = false } = {}) {
  const { token, viaCookie, csrfCookie } = extractAuthContext(req);
  if (!token) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', error: 'Authentication required.' };
  }

  // Enforce CSRF double-submit check on cookie-authenticated mutations
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const csrfHeader = req.headers['x-csrf-token'];
    if (!csrfCookie || !csrfHeader || csrfHeader !== csrfCookie) {
      return { ok: false, status: 403, code: 'CSRF_INVALID', error: 'Missing or invalid CSRF token.' };
    }
  }

  const jwtPayload = verifyAccessJwt(token);
  if (!jwtPayload || !jwtPayload.sub || !jwtPayload.sid) {
    return { ok: false, status: 401, code: 'INVALID_TOKEN', error: 'Invalid or expired access token.' };
  }

  const user = db
    .prepare(
      `SELECT id, username, full_name, phone, role, department_id, ward_id, is_demo, is_blocked, must_change_password
       FROM users WHERE id = ?`,
    )
    .get(jwtPayload.sub);

  if (!user) {
    return { ok: false, status: 401, code: 'USER_NOT_FOUND', error: 'User account not found.' };
  }

  if (user.is_blocked === 1) {
    return { ok: false, status: 403, code: 'ACCOUNT_BLOCKED', error: 'Account has been blocked by administrator.' };
  }

  const session = db
    .prepare('SELECT id, user_id, revoked_at, expires_at FROM sessions WHERE id = ? AND user_id = ?')
    .get(jwtPayload.sid, jwtPayload.sub);

  if (!session || session.revoked_at !== null || session.expires_at < Date.now()) {
    return { ok: false, status: 401, code: 'SESSION_REVOKED', error: 'Session is revoked or expired.' };
  }

  if (user.must_change_password === 1 && !allowPasswordChangeRequired) {
    return {
      ok: false,
      status: 403,
      code: 'PASSWORD_CHANGE_REQUIRED',
      error: 'Temporary password must be changed before continuing.',
    };
  }

  return {
    ok: true,
    viaCookie,
    sessionId: session.id,
    actor: {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      phone: user.phone,
      role: user.role,
      departmentId: user.department_id,
      wardId: user.ward_id,
      isDemo: user.is_demo === 1,
      mustChangePassword: user.must_change_password === 1,
    },
  };
}

export function requireRole(actor, allowedRoles) {
  if (!actor || !allowedRoles.includes(actor.role)) {
    return { ok: false, status: 403, code: 'FORBIDDEN', error: 'Insufficient role permissions.' };
  }
  return { ok: true };
}

/**
 * Builds parameterized SQL WHERE clause enforcing BOTH demo/real isolation AND role + department/ward/ownership scope.
 */
export function buildComplaintScopeSql(actor) {
  const demoFlag = actor.isDemo ? 1 : 0;
  if (actor.role === 'super_admin' || actor.role === 'commissioner') {
    return { whereSql: 'is_demo = ?', params: [demoFlag] };
  }
  if (actor.role === 'department_head') {
    if (!actor.departmentId) return { whereSql: '1 = 0', params: [] };
    return { whereSql: 'is_demo = ? AND department_id = ?', params: [demoFlag, actor.departmentId] };
  }
  if (actor.role === 'ward_engineer') {
    if (!actor.departmentId || !actor.wardId) return { whereSql: '1 = 0', params: [] };
    return {
      whereSql: 'is_demo = ? AND department_id = ? AND wardId = ?',
      params: [demoFlag, actor.departmentId, actor.wardId],
    };
  }
  if (actor.role === 'field_worker') {
    return { whereSql: 'is_demo = ? AND assigned_worker_id = ?', params: [demoFlag, actor.id] };
  }
  // citizen (default deny-other-citizens)
  return { whereSql: 'is_demo = ? AND owner_id = ?', params: [demoFlag, actor.id] };
}

export function getScopedComplaint(db, actor, ticketId) {
  const { whereSql, params } = buildComplaintScopeSql(actor);
  return db
    .prepare(`SELECT * FROM tickets WHERE ticketId = ? AND (${whereSql})`)
    .get(ticketId, ...params);
}
