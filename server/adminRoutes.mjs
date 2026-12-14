import crypto from 'node:crypto';
import {
  appendAuditLog,
  hashPasswordArgon2id,
  VALID_ROLES,
} from './security.mjs';
import { authenticateRequest, requireRole } from './rbac.mjs';

function mapUserRow(u) {
  return {
    id: u.id,
    username: u.username,
    fullName: u.full_name,
    phone: u.phone ?? null,
    role: u.role,
    departmentId: u.department_id ?? null,
    wardId: u.ward_id ?? null,
    isDemo: u.is_demo === 1,
    isBlocked: u.is_blocked === 1,
    mustChangePassword: u.must_change_password === 1,
    failedAttempts: u.failed_attempts ?? 0,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  };
}

export async function handleAdminRoutes({ req, apiPath, db, readBody }) {
  if (!apiPath.startsWith('/admin')) return null;

  const auth = authenticateRequest(req, db);
  if (!auth.ok) {
    return { status: auth.status, data: { code: auth.code, error: auth.error } };
  }

  // Only super_admin and commissioner may access /admin/* (citizens & field staff get 403!)
  const baseCheck = requireRole(auth.actor, ['super_admin', 'commissioner']);
  if (!baseCheck.ok) {
    return { status: baseCheck.status, data: { code: baseCheck.code, error: baseCheck.error } };
  }

  const demoFlag = auth.actor.isDemo ? 1 : 0;

  // GET /admin/dashboard (commissioner + super_admin, strictly demo/real isolated)
  if (req.method === 'GET' && apiPath === '/admin/dashboard') {
    const ticketStats = db
      .prepare(
        `SELECT
           COUNT(*) AS totalComplaints,
           SUM(CASE WHEN status != 'CITIZEN_VERIFIED' THEN 1 ELSE 0 END) AS openComplaints,
           SUM(CASE WHEN status IN ('ESCALATED', 'REOPENED') THEN 1 ELSE 0 END) AS escalatedComplaints,
           SUM(CASE WHEN status = 'CITIZEN_VERIFIED' THEN 1 ELSE 0 END) AS resolvedComplaints
         FROM tickets WHERE is_demo = ?`,
      )
      .get(demoFlag);
    const userCount = db.prepare('SELECT COUNT(*) AS c FROM users WHERE is_demo = ?').get(demoFlag).c;
    const staffCount = db.prepare("SELECT COUNT(*) AS c FROM users WHERE is_demo = ? AND role != 'citizen'").get(demoFlag).c;
    const deptCount = db.prepare('SELECT COUNT(*) AS c FROM departments WHERE is_active = 1').get().c;
    const wardCount = db.prepare('SELECT COUNT(*) AS c FROM wards WHERE is_active = 1').get().c;

    const byDept = db
      .prepare(
        `SELECT COALESCE(department_id, 'UNASSIGNED') AS departmentId,
                COUNT(*) AS total,
                SUM(CASE WHEN status != 'CITIZEN_VERIFIED' THEN 1 ELSE 0 END) AS open
         FROM tickets WHERE is_demo = ? GROUP BY department_id`,
      )
      .all(demoFlag);

    return {
      status: 200,
      data: {
        counts: {
          totalComplaints: ticketStats.totalComplaints ?? 0,
          openComplaints: ticketStats.openComplaints ?? 0,
          escalatedComplaints: ticketStats.escalatedComplaints ?? 0,
          resolvedComplaints: ticketStats.resolvedComplaints ?? 0,
          totalUsers: userCount,
          staffUsers: staffCount,
          activeDepartments: deptCount,
          activeWards: wardCount,
        },
        byDepartment: byDept,
      },
    };
  }

  // GET /admin/audit (commissioner + super_admin; read-only, demo/real isolated)
  if (req.method === 'GET' && apiPath === '/admin/audit') {
    const rows = db.prepare('SELECT * FROM audit_logs WHERE is_demo = ? ORDER BY created_at DESC LIMIT 200').all(demoFlag);
    return {
      status: 200,
      data: rows.map((r) => ({
        id: r.id,
        actorUserId: r.actor_user_id,
        actorUsername: r.actor_username,
        actorRole: r.actor_role,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        oldValue: r.old_value_json ? JSON.parse(r.old_value_json) : null,
        newValue: r.new_value_json ? JSON.parse(r.new_value_json) : null,
        createdAt: r.created_at,
      })),
    };
  }

  // GET /admin/departments | /categories | /wards | /complaints (commissioner + super_admin read)
  if (req.method === 'GET' && apiPath === '/admin/departments') {
    const rows = db.prepare('SELECT * FROM departments ORDER BY name_en ASC').all();
    return {
      status: 200,
      data: rows.map((d) => ({
        id: d.id,
        code: d.code,
        nameEn: d.name_en,
        nameKn: d.name_kn,
        headUserId: d.head_user_id,
        isActive: d.is_active === 1,
      })),
    };
  }

  if (req.method === 'GET' && apiPath === '/admin/categories') {
    const rows = db.prepare('SELECT * FROM categories ORDER BY department_id ASC, name_en ASC').all();
    return {
      status: 200,
      data: rows.map((c) => ({
        id: c.id,
        departmentId: c.department_id,
        code: c.code,
        nameEn: c.name_en,
        nameKn: c.name_kn,
        urgencyTier: c.urgency_tier,
        slaHours: c.sla_hours,
        isActive: c.is_active === 1,
      })),
    };
  }

  if (req.method === 'GET' && apiPath === '/admin/wards') {
    const rows = db.prepare('SELECT * FROM wards ORDER BY ward_number ASC').all();
    return {
      status: 200,
      data: rows.map((w) => ({
        wardNumber: w.ward_number,
        nameEn: w.name_en,
        nameKn: w.name_kn,
        zone: w.zone,
        isActive: w.is_active === 1,
      })),
    };
  }

  if (req.method === 'GET' && apiPath === '/admin/complaints') {
    const rows = db
      .prepare('SELECT payloadJson, department_id, owner_id, assigned_worker_id, is_demo FROM tickets WHERE is_demo = ? ORDER BY slaDeadlineEpoch ASC')
      .all(demoFlag);
    return {
      status: 200,
      data: rows.map((r) => ({
        ...JSON.parse(r.payloadJson),
        departmentId: r.department_id,
        ownerId: r.owner_id,
        assignedWorkerId: r.assigned_worker_id,
        isDemo: r.is_demo === 1,
      })),
    };
  }

  // Strict Super Admin ONLY mutations & user management from here down
  const superCheck = requireRole(auth.actor, ['super_admin']);
  if (!superCheck.ok) {
    return { status: superCheck.status, data: { code: superCheck.code, error: 'Super Admin role required.' } };
  }

  // GET /admin/users (demo/real isolated)
  if (req.method === 'GET' && apiPath === '/admin/users') {
    const rows = db.prepare('SELECT * FROM users WHERE is_demo = ? ORDER BY created_at DESC').all(demoFlag);
    return { status: 200, data: rows.map(mapUserRow) };
  }

  // POST /admin/users (Create real staff/admin or demo staff depending on actor isDemo; scoped by username+role+department)
  if (req.method === 'POST' && apiPath === '/admin/users') {
    const body = await readBody(req);
    const username = String(body.username ?? '').trim();
    const fullName = String(body.fullName ?? '').trim();
    const phone = body.phone ? String(body.phone).trim() : null;
    const tempPassword = String(body.temporaryPassword ?? body.password ?? '');
    const role = String(body.role ?? 'field_worker');
    const departmentId = body.departmentId ? String(body.departmentId).trim() : null;
    const wardId = body.wardId !== undefined && body.wardId !== null && body.wardId !== '' ? Number(body.wardId) : null;

    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      return { status: 400, data: { error: 'Valid username (3-32 chars) required.' } };
    }
    if (fullName.length < 2) {
      return { status: 400, data: { error: 'Full name required.' } };
    }
    if (tempPassword.length < 8) {
      return { status: 400, data: { error: 'Password must be >= 8 chars.' } };
    }
    if (!VALID_ROLES.includes(role)) {
      return { status: 400, data: { error: `Invalid role. Allowed: ${VALID_ROLES.join(', ')}` } };
    }
    if (['field_worker', 'ward_engineer', 'department_head'].includes(role) && !departmentId) {
      return { status: 400, data: { error: 'Department is required for this staff role.' } };
    }
    if (['field_worker', 'ward_engineer'].includes(role) && !wardId) {
      return { status: 400, data: { error: 'Ward number (1-35) is required for Field Worker / Ward Engineer.' } };
    }

    const dup = db
      .prepare("SELECT id FROM users WHERE username_lower = ? AND role = ? AND COALESCE(department_id, '') = COALESCE(?, '')")
      .get(username.toLowerCase(), role, departmentId);
    if (dup) {
      return { status: 409, data: { error: 'Account already exists for this username, role, and department.' } };
    }

    const now = Date.now();
    const id = `usr-${crypto.randomUUID()}`;
    const hash = await hashPasswordArgon2id(tempPassword);
    const mustChange = role === 'citizen' ? 0 : body.temporaryPassword !== undefined || body.mustChangePassword === true ? 1 : 0;

    db.prepare(
      `INSERT INTO users (
        id, username, username_lower, full_name, phone, password_hash, role,
        department_id, ward_id, is_demo, is_blocked, must_change_password, failed_attempts,
        locked_until, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, NULL, ?, ?)`,
    ).run(id, username, username.toLowerCase(), fullName, phone, hash, role, departmentId, wardId, demoFlag, mustChange, now, now);

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      isDemo: auth.actor.isDemo,
      action: 'ADMIN_USER_CREATED',
      entityType: 'users',
      entityId: id,
      newValue: { username, role, departmentId, wardId, isDemo: demoFlag === 1, mustChangePassword: mustChange === 1 },
    });
    return { status: 201, data: mapUserRow(created) };
  }

  // PATCH /admin/users/:id (update role, dept/ward scope, block/unblock — strictly within demoFlag scope)
  if (req.method === 'PATCH' && apiPath.startsWith('/admin/users/')) {
    const id = decodeURIComponent(apiPath.slice('/admin/users/'.length));
    const existing = db.prepare('SELECT * FROM users WHERE id = ? AND is_demo = ?').get(id, demoFlag);
    if (!existing) return { status: 404, data: { error: 'User not found.' } };

    const body = await readBody(req);
    const nextRole = body.role !== undefined ? String(body.role) : existing.role;
    if (!VALID_ROLES.includes(nextRole)) {
      return { status: 400, data: { error: 'Invalid role.' } };
    }
    const nextDept = body.departmentId !== undefined ? (body.departmentId ? String(body.departmentId) : null) : existing.department_id;
    const nextWard = body.wardId !== undefined ? (body.wardId ? Number(body.wardId) : null) : existing.ward_id;
    const nextBlocked = body.isBlocked !== undefined ? (body.isBlocked ? 1 : 0) : existing.is_blocked;

    // Safeguard: Last active Super Admin in this environment cannot be blocked or demoted!
    if (existing.role === 'super_admin' && existing.is_blocked === 0) {
      if (nextBlocked === 1 || nextRole !== 'super_admin') {
        const activeAdmins = db
          .prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'super_admin' AND is_blocked = 0 AND is_demo = ?")
          .get(demoFlag).c;
        if (activeAdmins <= 1) {
          return {
            status: 409,
            data: {
              code: 'LAST_SUPER_ADMIN_PROTECTED',
              error: 'Cannot block or demote the last active Super Admin.',
            },
          };
        }
      }
    }

    const now = Date.now();
    db.prepare(
      `UPDATE users SET role = ?, department_id = ?, ward_id = ?, is_blocked = ?, updated_at = ? WHERE id = ? AND is_demo = ?`,
    ).run(nextRole, nextDept, nextWard, nextBlocked, now, id, demoFlag);

    // If blocked, immediately revoke all sessions
    if (nextBlocked === 1) {
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, id);
    }

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      isDemo: auth.actor.isDemo,
      action: 'ADMIN_USER_UPDATED',
      entityType: 'users',
      entityId: id,
      oldValue: {
        role: existing.role,
        departmentId: existing.department_id,
        wardId: existing.ward_id,
        isBlocked: existing.is_blocked === 1,
      },
      newValue: {
        role: nextRole,
        departmentId: nextDept,
        wardId: nextWard,
        isBlocked: nextBlocked === 1,
      },
    });
    return { status: 200, data: mapUserRow(updated) };
  }

  // POST /admin/users/:id/reset-password
  if (req.method === 'POST' && apiPath.startsWith('/admin/users/') && apiPath.endsWith('/reset-password')) {
    const id = decodeURIComponent(apiPath.slice('/admin/users/'.length, -'/reset-password'.length));
    const existing = db.prepare('SELECT * FROM users WHERE id = ? AND is_demo = ?').get(id, demoFlag);
    if (!existing) return { status: 404, data: { error: 'User not found.' } };

    const body = await readBody(req);
    const tempPassword = String(body.temporaryPassword ?? body.newPassword ?? '');
    if (tempPassword.length < 8) {
      return { status: 400, data: { error: 'Temporary password must be >= 8 characters.' } };
    }
    const now = Date.now();
    const hash = await hashPasswordArgon2id(tempPassword);
    db.prepare(
      `UPDATE users SET password_hash = ?, must_change_password = 1, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ? AND is_demo = ?`,
    ).run(hash, now, id, demoFlag);
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, id);

    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      isDemo: auth.actor.isDemo,
      action: 'ADMIN_PASSWORD_RESET',
      entityType: 'users',
      entityId: id,
      newValue: { mustChangePassword: true },
    });
    return { status: 200, data: { ok: true } };
  }

  // POST /admin/departments & PATCH /admin/departments/:id (deactivate instead of delete!)
  if (req.method === 'POST' && apiPath === '/admin/departments') {
    const body = await readBody(req);
    const code = String(body.code ?? '').trim().toUpperCase().replace(/\s+/g, '_');
    const nameEn = String(body.nameEn ?? '').trim();
    const nameKn = String(body.nameKn ?? '').trim();
    const headUserId = body.headUserId ? String(body.headUserId) : null;
    if (!code || !nameEn || !nameKn) {
      return { status: 400, data: { error: 'Department code, nameEn, and nameKn are required.' } };
    }
    const now = Date.now();
    db.prepare(
      `INSERT INTO departments (id, code, name_en, name_kn, head_user_id, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(code, code, nameEn, nameKn, headUserId, now, now);
    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      action: 'ADMIN_DEPARTMENT_CREATED',
      entityType: 'departments',
      entityId: code,
      newValue: { code, nameEn, nameKn, headUserId, isActive: true },
    });
    return { status: 201, data: { id: code, code, nameEn, nameKn, headUserId, isActive: true } };
  }

  if (req.method === 'PATCH' && apiPath.startsWith('/admin/departments/')) {
    const id = decodeURIComponent(apiPath.slice('/admin/departments/'.length));
    const existing = db.prepare('SELECT * FROM departments WHERE id = ?').get(id);
    if (!existing) return { status: 404, data: { error: 'Department not found.' } };

    const body = await readBody(req);
    const nameEn = body.nameEn !== undefined ? String(body.nameEn).trim() : existing.name_en;
    const nameKn = body.nameKn !== undefined ? String(body.nameKn).trim() : existing.name_kn;
    const headUserId = body.headUserId !== undefined ? (body.headUserId ? String(body.headUserId) : null) : existing.head_user_id;
    const isActive = body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active;

    db.prepare(
      'UPDATE departments SET name_en = ?, name_kn = ?, head_user_id = ?, is_active = ?, updated_at = ? WHERE id = ?',
    ).run(nameEn, nameKn, headUserId, isActive, Date.now(), id);

    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      action: 'ADMIN_DEPARTMENT_UPDATED',
      entityType: 'departments',
      entityId: id,
      oldValue: { nameEn: existing.name_en, nameKn: existing.name_kn, headUserId: existing.head_user_id, isActive: existing.is_active === 1 },
      newValue: { nameEn, nameKn, headUserId, isActive: isActive === 1 },
    });
    return { status: 200, data: { id, code: existing.code, nameEn, nameKn, headUserId, isActive: isActive === 1 } };
  }

  // POST /admin/categories & PATCH /admin/categories/:id
  if (req.method === 'POST' && apiPath === '/admin/categories') {
    const body = await readBody(req);
    const departmentId = String(body.departmentId ?? '').trim();
    const code = String(body.code ?? '').trim().toLowerCase().replace(/\s+/g, '_');
    const nameEn = String(body.nameEn ?? '').trim();
    const nameKn = String(body.nameKn ?? '').trim();
    const urgencyTier = ['P0', 'P1', 'P2', 'P3'].includes(body.urgencyTier) ? body.urgencyTier : 'P2';
    const slaHours = Number(body.slaHours ?? 48);
    if (!departmentId || !code || !nameEn || !nameKn) {
      return { status: 400, data: { error: 'departmentId, code, nameEn, and nameKn required.' } };
    }
    const now = Date.now();
    db.prepare(
      `INSERT INTO categories (id, department_id, code, name_en, name_kn, urgency_tier, sla_hours, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(code, departmentId, code, nameEn, nameKn, urgencyTier, slaHours, now, now);
    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      action: 'ADMIN_CATEGORY_CREATED',
      entityType: 'categories',
      entityId: code,
      newValue: { departmentId, code, nameEn, nameKn, urgencyTier, slaHours },
    });
    return { status: 201, data: { id: code, departmentId, code, nameEn, nameKn, urgencyTier, slaHours, isActive: true } };
  }

  if (req.method === 'PATCH' && apiPath.startsWith('/admin/categories/')) {
    const id = decodeURIComponent(apiPath.slice('/admin/categories/'.length));
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!existing) return { status: 404, data: { error: 'Category not found.' } };
    const body = await readBody(req);
    const departmentId = body.departmentId !== undefined ? String(body.departmentId) : existing.department_id;
    const nameEn = body.nameEn !== undefined ? String(body.nameEn).trim() : existing.name_en;
    const nameKn = body.nameKn !== undefined ? String(body.nameKn).trim() : existing.name_kn;
    const urgencyTier = body.urgencyTier !== undefined ? String(body.urgencyTier) : existing.urgency_tier;
    const slaHours = body.slaHours !== undefined ? Number(body.slaHours) : existing.sla_hours;
    const isActive = body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active;

    db.prepare(
      'UPDATE categories SET department_id = ?, name_en = ?, name_kn = ?, urgency_tier = ?, sla_hours = ?, is_active = ?, updated_at = ? WHERE id = ?',
    ).run(departmentId, nameEn, nameKn, urgencyTier, slaHours, isActive, Date.now(), id);

    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      action: 'ADMIN_CATEGORY_UPDATED',
      entityType: 'categories',
      entityId: id,
      oldValue: { departmentId: existing.department_id, nameEn: existing.name_en, isActive: existing.is_active === 1 },
      newValue: { departmentId, nameEn, nameKn, urgencyTier, slaHours, isActive: isActive === 1 },
    });
    return { status: 200, data: { id, departmentId, code: existing.code, nameEn, nameKn, urgencyTier, slaHours, isActive: isActive === 1 } };
  }

  // PATCH /admin/wards/:wardNumber
  if (req.method === 'PATCH' && apiPath.startsWith('/admin/wards/')) {
    const wardNumber = Number(apiPath.slice('/admin/wards/'.length));
    const existing = db.prepare('SELECT * FROM wards WHERE ward_number = ?').get(wardNumber);
    if (!existing) return { status: 404, data: { error: 'Ward not found.' } };
    const body = await readBody(req);
    const nameEn = body.nameEn !== undefined ? String(body.nameEn).trim() : existing.name_en;
    const nameKn = body.nameKn !== undefined ? String(body.nameKn).trim() : existing.name_kn;
    const zone = body.zone !== undefined ? String(body.zone).trim() : existing.zone;
    const isActive = body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active;

    db.prepare(
      'UPDATE wards SET name_en = ?, name_kn = ?, zone = ?, is_active = ?, updated_at = ? WHERE ward_number = ?',
    ).run(nameEn, nameKn, zone, isActive, Date.now(), wardNumber);

    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      action: 'ADMIN_WARD_UPDATED',
      entityType: 'wards',
      entityId: String(wardNumber),
      oldValue: { nameEn: existing.name_en, isActive: existing.is_active === 1 },
      newValue: { nameEn, nameKn, zone, isActive: isActive === 1 },
    });
    return { status: 200, data: { wardNumber, nameEn, nameKn, zone, isActive: isActive === 1 } };
  }

  return { status: 404, data: { error: 'Admin endpoint not found.' } };
}
