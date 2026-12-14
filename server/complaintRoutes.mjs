import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { appendAuditLog } from './security.mjs';
import { resolveDepartmentForCategoryOrAgency } from './migrate.mjs';
import {
  authenticateRequest,
  buildComplaintScopeSql,
  getScopedComplaint,
  requireRole,
} from './rbac.mjs';

function extFromMime(mime) {
  const lower = String(mime || '').toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('svg')) return 'svg';
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('webm')) return lower.includes('audio') ? 'weba' : 'webm';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  if (lower.includes('wav')) return 'wav';
  return 'jpg';
}

export function persistMediaToLocalFolder(uploadsDir, ticketId, mediaList) {
  if (!Array.isArray(mediaList) || mediaList.length === 0) return [];
  const safeTicketDir = String(ticketId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const dir = path.join(uploadsDir, safeTicketDir);
  fs.mkdirSync(dir, { recursive: true });

  return mediaList.map((m) => {
    if (!m || typeof m.dataUrl !== 'string') return m;
    const match = m.dataUrl.match(/^data:([^;,]+)(;base64)?,(.*)$/s);
    if (!match) return m;
    const mime = match[1] || m.mimeType || 'application/octet-stream';
    const isBase64 = Boolean(match[2]);
    const payload = match[3] || '';
    const ext = extFromMime(mime);
    const safeId = String(m.id || crypto.randomUUID()).replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${safeId}.${ext}`;
    const fullPath = path.join(dir, filename);

    if (!fs.existsSync(fullPath)) {
      const buf = isBase64
        ? Buffer.from(payload, 'base64')
        : Buffer.from(decodeURIComponent(payload), 'utf8');
      fs.writeFileSync(fullPath, buf);
    }

    return {
      ...m,
      url: `/api/media/${safeTicketDir}/${filename}`,
    };
  });
}

export function haversineMeters(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

function resolveAgencyForDepartment(departmentId) {
  if (departmentId === 'MESCOM') return 'MESCOM';
  if (departmentId === 'STREETLIGHTS') return 'SSCL';
  if (departmentId === 'WATER_SUPPLY_UGD') return 'KUWSDB';
  if (departmentId === 'TOWN_PLANNING') return 'SUDA';
  if (departmentId === 'STORM_WATER') return 'DISASTER_CELL';
  return 'SMC';
}

function hydrateTicketRow(row, db) {
  const ticket = JSON.parse(row.payloadJson);
  const comments = db
    .prepare('SELECT id, author_id, author_name, author_role, body, created_at FROM complaint_comments WHERE ticket_id = ? ORDER BY created_at ASC')
    .all(row.ticketId);
  return {
    ...ticket,
    isDemo: row.is_demo === 1,
    departmentId: row.department_id ?? ticket.departmentId ?? resolveDepartmentForCategoryOrAgency(ticket.category, ticket.agencyId),
    categoryId: row.category_id ?? ticket.category,
    ownerId: row.owner_id ?? ticket.creatorUid,
    assignedWorkerId: row.assigned_worker_id ?? ticket.assignedWorkerId ?? null,
    comments: comments.map((c) => ({
      id: c.id,
      authorId: c.author_id,
      authorName: c.author_name,
      authorRole: c.author_role,
      body: c.body,
      createdAtEpoch: c.created_at,
    })),
  };
}

function saveTicketRow(db, ticket, scope = {}) {
  const isDemoVal =
    scope.isDemo !== undefined ? (scope.isDemo ? 1 : 0) : ticket.isDemo ? 1 : 0;
  db.prepare(
    `INSERT OR REPLACE INTO tickets (
      ticketId, wardId, agencyId, status, urgencyTier, slaDeadlineEpoch,
      department_id, category_id, owner_id, assigned_worker_id, is_demo, payloadJson
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    ticket.ticketId,
    ticket.wardId,
    ticket.agencyId,
    ticket.status,
    ticket.urgencyTier,
    ticket.slaDeadlineEpoch,
    scope.departmentId ?? ticket.departmentId ?? resolveDepartmentForCategoryOrAgency(ticket.category, ticket.agencyId),
    scope.categoryId ?? ticket.category ?? 'pothole',
    scope.ownerId ?? ticket.ownerId ?? ticket.creatorUid ?? null,
    scope.assignedWorkerId !== undefined ? scope.assignedWorkerId : (ticket.assignedWorkerId ?? null),
    isDemoVal,
    JSON.stringify({ ...ticket, isDemo: isDemoVal === 1 }),
  );
}

export async function handleComplaintRoutes({ req, res, apiPath, db, uploadsDir, readBody }) {
  // GET /public/catalog (safe master metadata for dropdowns; zero PII or private complaints)
  if (req.method === 'GET' && apiPath === '/public/catalog') {
    const departments = db.prepare('SELECT id, code, name_en, name_kn, head_user_id FROM departments WHERE is_active = 1 ORDER BY name_en ASC').all();
    const categories = db.prepare('SELECT id, department_id, code, name_en, name_kn, urgency_tier, sla_hours FROM categories WHERE is_active = 1 ORDER BY name_en ASC').all();
    const wards = db.prepare('SELECT ward_number, name_en, name_kn, zone FROM wards WHERE is_active = 1 ORDER BY ward_number ASC').all();
    return {
      status: 200,
      data: {
        departments: departments.map((d) => ({ id: d.id, code: d.code, nameEn: d.name_en, nameKn: d.name_kn, headUserId: d.head_user_id })),
        categories: categories.map((c) => ({ id: c.id, departmentId: c.department_id, code: c.code, nameEn: c.name_en, nameKn: c.name_kn, urgencyTier: c.urgency_tier, slaHours: c.sla_hours })),
        wards: wards.map((w) => ({ wardNumber: w.ward_number, nameEn: w.name_en, nameKn: w.name_kn, zone: w.zone })),
      },
    };
  }

  // GET /broadcasts (strictly demo/real isolated)
  if (req.method === 'GET' && apiPath === '/broadcasts') {
    const auth = authenticateRequest(req, db, { allowPasswordChangeRequired: true });
    const demoFlag = auth.ok ? (auth.actor.isDemo ? 1 : 0) : 1;
    const rows = db
      .prepare('SELECT payloadJson FROM broadcasts WHERE is_demo = ? ORDER BY issuedAtEpoch DESC')
      .all(demoFlag);
    return { status: 200, data: rows.map((r) => JSON.parse(r.payloadJson)) };
  }

  if (req.method === 'POST' && apiPath === '/broadcasts') {
    const auth = authenticateRequest(req, db);
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };
    const roleCheck = requireRole(auth.actor, ['commissioner', 'super_admin']);
    if (!roleCheck.ok) return { status: roleCheck.status, data: { code: roleCheck.code, error: roleCheck.error } };

    const demoFlag = auth.actor.isDemo ? 1 : 0;
    const body = await readBody(req);
    const broadcast = {
      ...body,
      broadcastId: body.broadcastId ?? `BRC-SMG-${Date.now()}`,
      issuedAtEpoch: body.issuedAtEpoch ?? Date.now(),
    };
    db.prepare('INSERT OR REPLACE INTO broadcasts (broadcastId, issuedAtEpoch, is_demo, payloadJson) VALUES (?, ?, ?, ?)').run(
      broadcast.broadcastId,
      broadcast.issuedAtEpoch,
      demoFlag,
      JSON.stringify(broadcast),
    );
    appendAuditLog(db, {
      actorUserId: auth.actor.id,
      actorUsername: auth.actor.username,
      actorRole: auth.actor.role,
      isDemo: auth.actor.isDemo,
      action: 'BROADCAST_PUBLISHED',
      entityType: 'broadcasts',
      entityId: broadcast.broadcastId,
      newValue: { titleEn: broadcast.titleEn },
    });
    return { status: 201, data: broadcast };
  }

  // Media serving
  if (req.method === 'GET' && apiPath.startsWith('/media/')) {
    const parts = apiPath.replace('/media/', '').split('/');
    if (parts.length === 2) {
      const targetPath = path.resolve(uploadsDir, parts[0], parts[1]);
      if (targetPath.startsWith(uploadsDir) && fs.existsSync(targetPath)) {
        const ext = path.extname(targetPath).slice(1).toLowerCase();
        const mimeMap = {
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          png: 'image/png',
          webp: 'image/webp',
          svg: 'image/svg+xml',
          mp4: 'video/mp4',
          webm: 'video/webm',
          weba: 'audio/webm',
          ogg: 'audio/ogg',
          mp3: 'audio/mpeg',
          wav: 'audio/wav',
        };
        res.writeHead(200, {
          'Content-Type': mimeMap[ext] ?? 'application/octet-stream',
          'Access-Control-Allow-Origin': req.headers.origin ?? '*',
        });
        fs.createReadStream(targetPath).pipe(res);
        return { handled: true };
      }
    }
    return { status: 404, data: { error: 'Media file not found' } };
  }

  // === STAFF ROUTES (/staff/*) ===
  if (apiPath.startsWith('/staff')) {
    const auth = authenticateRequest(req, db);
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };
    const staffCheck = requireRole(auth.actor, [
      'field_worker',
      'ward_engineer',
      'department_head',
      'commissioner',
      'super_admin',
    ]);
    if (!staffCheck.ok) return { status: 403, data: { code: 'FORBIDDEN', error: 'Staff privileges required.' } };

    // GET /staff/complaints — SQL scope enforced
    if (req.method === 'GET' && apiPath === '/staff/complaints') {
      const { whereSql, params } = buildComplaintScopeSql(auth.actor);
      const rows = db
        .prepare(`SELECT * FROM tickets WHERE (${whereSql}) ORDER BY slaDeadlineEpoch ASC`)
        .all(...params);
      return { status: 200, data: rows.map((r) => hydrateTicketRow(r, db)) };
    }

    // GET /staff/team & PATCH /staff/team/:id (strictly demo/real isolated!)
    if (req.method === 'GET' && apiPath === '/staff/team') {
      const teamCheck = requireRole(auth.actor, ['ward_engineer', 'department_head', 'commissioner', 'super_admin']);
      if (!teamCheck.ok) return { status: 403, data: { error: 'Forbidden.' } };
      const demoFlag = auth.actor.isDemo ? 1 : 0;
      let rows;
      if (['commissioner', 'super_admin'].includes(auth.actor.role)) {
        rows = db.prepare("SELECT id, username, full_name, role, department_id, ward_id, is_blocked FROM users WHERE is_demo = ? AND role IN ('field_worker','ward_engineer','department_head') ORDER BY full_name ASC").all(demoFlag);
      } else if (auth.actor.role === 'department_head') {
        rows = db.prepare("SELECT id, username, full_name, role, department_id, ward_id, is_blocked FROM users WHERE is_demo = ? AND department_id = ? AND role IN ('field_worker','ward_engineer') ORDER BY full_name ASC").all(demoFlag, auth.actor.departmentId);
      } else {
        rows = db.prepare("SELECT id, username, full_name, role, department_id, ward_id, is_blocked FROM users WHERE is_demo = ? AND department_id = ? AND ward_id = ? AND role = 'field_worker' ORDER BY full_name ASC").all(demoFlag, auth.actor.departmentId, auth.actor.wardId);
      }
      return {
        status: 200,
        data: rows.map((u) => ({
          id: u.id,
          username: u.username,
          fullName: u.full_name,
          role: u.role,
          departmentId: u.department_id,
          wardId: u.ward_id,
          isBlocked: u.is_blocked === 1,
        })),
      };
    }

    if (req.method === 'PATCH' && apiPath.startsWith('/staff/team/')) {
      const headCheck = requireRole(auth.actor, ['department_head', 'super_admin']);
      if (!headCheck.ok) return { status: 403, data: { error: 'Department Head role required.' } };
      const demoFlag = auth.actor.isDemo ? 1 : 0;
      const targetUid = decodeURIComponent(apiPath.slice('/staff/team/'.length));
      const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_demo = ?').get(targetUid, demoFlag);
      if (!target || (auth.actor.role === 'department_head' && target.department_id !== auth.actor.departmentId)) {
        return { status: 404, data: { error: 'Staff member not found in your department.' } };
      }
      const body = await readBody(req);
      const wardId = body.wardId !== undefined ? Number(body.wardId) : target.ward_id;
      db.prepare('UPDATE users SET ward_id = ?, updated_at = ? WHERE id = ? AND is_demo = ?').run(wardId, Date.now(), targetUid, demoFlag);
      appendAuditLog(db, {
        actorUserId: auth.actor.id,
        actorUsername: auth.actor.username,
        actorRole: auth.actor.role,
        isDemo: auth.actor.isDemo,
        action: 'STAFF_WARD_REASSIGNED',
        entityType: 'users',
        entityId: targetUid,
        oldValue: { wardId: target.ward_id },
        newValue: { wardId },
      });
      return { status: 200, data: { id: targetUid, wardId } };
    }

    // Scoped single staff complaint routes
    const staffMatch = apiPath.match(/^\/staff\/complaints\/([^/]+)(?:\/(assign|transfer|status|proof))?$/);
    if (staffMatch) {
      const ticketId = decodeURIComponent(staffMatch[1]);
      const action = staffMatch[2];
      const row = getScopedComplaint(db, auth.actor, ticketId);
      if (!row) {
        return { status: 404, data: { error: 'Complaint not found in your scope.' } };
      }
      const ticket = hydrateTicketRow(row, db);

      if (req.method === 'GET' && !action) {
        return { status: 200, data: ticket };
      }

      if (req.method === 'POST' && action === 'assign') {
        const assignCheck = requireRole(auth.actor, ['ward_engineer', 'department_head', 'commissioner', 'super_admin']);
        if (!assignCheck.ok) return { status: 403, data: { error: 'Cannot assign tasks as field worker.' } };
        const body = await readBody(req);
        const assigneeId = String(body.assigneeId ?? '').trim();
        const demoFlag = auth.actor.isDemo ? 1 : 0;
        const assignee = db.prepare('SELECT * FROM users WHERE id = ? AND is_blocked = 0 AND is_demo = ?').get(assigneeId, demoFlag);
        if (!assignee) return { status: 404, data: { error: 'Assignee user not found.' } };
        if (
          ['ward_engineer', 'department_head'].includes(auth.actor.role) &&
          assignee.department_id !== row.department_id
        ) {
          return { status: 403, data: { error: 'Assignee must belong to the same department.' } };
        }
        const now = Date.now();
        const oldStatus = ticket.status;
        ticket.status = 'ASSIGNED';
        ticket.assignedWorkerId = assignee.id;
        ticket.assignedOfficerName = assignee.full_name;
        ticket.updatedAtEpoch = now;
        ticket.auditTimeline.push({
          eventId: `EVT-${now}-ASGN`,
          actorUid: auth.actor.id,
          actorName: auth.actor.fullName,
          actorRole: auth.actor.role,
          actionType: 'ASSIGNED',
          timestampEpoch: now,
          notes: `Assigned to ${assignee.full_name} (${assignee.username}).`,
        });
        saveTicketRow(db, ticket, { assignedWorkerId: assignee.id });
        appendAuditLog(db, {
          actorUserId: auth.actor.id,
          actorUsername: auth.actor.username,
          actorRole: auth.actor.role,
          action: 'COMPLAINT_ASSIGNED',
          entityType: 'tickets',
          entityId: ticketId,
          oldValue: { status: oldStatus, assignedWorkerId: row.assigned_worker_id },
          newValue: { status: 'ASSIGNED', assignedWorkerId: assignee.id },
        });
        return { status: 200, data: hydrateTicketRow(getScopedComplaint(db, auth.actor, ticketId), db) };
      }

      if (req.method === 'POST' && action === 'transfer') {
        const transferCheck = requireRole(auth.actor, ['department_head', 'commissioner', 'super_admin']);
        if (!transferCheck.ok) return { status: 403, data: { error: 'Only Department Head, Commissioner, or Super Admin can transfer.' } };
        const body = await readBody(req);
        const nextDept = body.departmentId ? String(body.departmentId) : row.department_id;
        const nextWard = body.wardId ? Number(body.wardId) : ticket.wardId;
        if (auth.actor.role === 'department_head' && nextDept !== auth.actor.departmentId) {
          return { status: 403, data: { error: 'Department Head can transfer only within own department.' } };
        }
        const now = Date.now();
        ticket.departmentId = nextDept;
        ticket.wardId = nextWard;
        ticket.updatedAtEpoch = now;
        ticket.auditTimeline.push({
          eventId: `EVT-${now}-XFER`,
          actorUid: auth.actor.id,
          actorName: auth.actor.fullName,
          actorRole: auth.actor.role,
          actionType: 'ESCALATED',
          timestampEpoch: now,
          notes: String(body.reason ?? `Transferred to ${nextDept} Ward ${nextWard}.`),
        });
        saveTicketRow(db, ticket, { departmentId: nextDept, assignedWorkerId: null });
        appendAuditLog(db, {
          actorUserId: auth.actor.id,
          actorUsername: auth.actor.username,
          actorRole: auth.actor.role,
          action: 'COMPLAINT_TRANSFERRED',
          entityType: 'tickets',
          entityId: ticketId,
          oldValue: { departmentId: row.department_id, wardId: row.wardId },
          newValue: { departmentId: nextDept, wardId: nextWard },
        });
        return { status: 200, data: ticket };
      }

      if ((req.method === 'POST' || req.method === 'PATCH') && action === 'status') {
        const body = await readBody(req);
        const toStatus = String(body.status ?? '');
        if (!['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'].includes(toStatus)) {
          return { status: 409, data: { error: 'Staff cannot set status directly to CITIZEN_VERIFIED.' } };
        }
        const now = Date.now();
        const oldStatus = ticket.status;
        ticket.status = toStatus;
        if (toStatus === 'ESCALATED') {
          ticket.escalationTier = Math.min(3, (ticket.escalationTier ?? 1) + 1);
        }
        ticket.updatedAtEpoch = now;
        ticket.auditTimeline.push({
          eventId: `EVT-${now}-ST`,
          actorUid: auth.actor.id,
          actorName: auth.actor.fullName,
          actorRole: auth.actor.role,
          actionType: toStatus,
          timestampEpoch: now,
          notes: String(body.notes ?? `Status updated to ${toStatus}.`),
        });
        saveTicketRow(db, ticket);
        appendAuditLog(db, {
          actorUserId: auth.actor.id,
          actorUsername: auth.actor.username,
          actorRole: auth.actor.role,
          action: 'COMPLAINT_STATUS_CHANGED',
          entityType: 'tickets',
          entityId: ticketId,
          oldValue: { status: oldStatus },
          newValue: { status: toStatus },
        });
        return { status: 200, data: hydrateTicketRow(getScopedComplaint(db, auth.actor, ticketId), db) };
      }

      if (req.method === 'POST' && action === 'proof') {
        const body = await readBody(req);
        const afterMedia = Array.isArray(body.afterMedia) ? body.afterMedia : [];
        if (afterMedia.length === 0 || afterMedia.some((m) => m.captureSource !== 'live_camera')) {
          return { status: 422, data: { error: 'Live camera proof-of-work photo required.' } };
        }
        if (body.officialGeoPoint && ticket.geoPoint) {
          const dist = Math.round(haversineMeters(ticket.geoPoint, body.officialGeoPoint));
          if (dist > 50) {
            return { status: 422, data: { error: `GPS mismatch (${dist}m away). Must be within 50m.` } };
          }
        }
        const now = Date.now();
        const persistedAfter = persistMediaToLocalFolder(uploadsDir, ticketId, afterMedia);
        const oldStatus = ticket.status;
        ticket.status = 'PROOF_SUBMITTED';
        ticket.updatedAtEpoch = now;
        ticket.verificationDeadlineEpoch = now + 72 * 3600 * 1000;
        ticket.mediaAfter = [...(ticket.mediaAfter ?? []), ...persistedAfter];
        ticket.proofSubmission = {
          afterMedia: persistedAfter,
          gpsPoint: body.officialGeoPoint ?? ticket.geoPoint,
          distanceFromOriginalMeters: body.officialGeoPoint ? Math.round(haversineMeters(ticket.geoPoint, body.officialGeoPoint)) : 0,
          remarks: String(body.remarks ?? 'Work completed'),
          crewLog: String(body.crewLog ?? auth.actor.fullName),
          submittedByUid: auth.actor.id,
          submittedByName: auth.actor.fullName,
          submittedAtEpoch: now,
        };
        ticket.auditTimeline.push({
          eventId: `EVT-${now}-PRF`,
          actorUid: auth.actor.id,
          actorName: auth.actor.fullName,
          actorRole: auth.actor.role,
          actionType: 'PROOF_SUBMITTED',
          timestampEpoch: now,
          notes: ticket.proofSubmission.remarks,
        });
        saveTicketRow(db, ticket);
        appendAuditLog(db, {
          actorUserId: auth.actor.id,
          actorUsername: auth.actor.username,
          actorRole: auth.actor.role,
          action: 'COMPLAINT_PROOF_SUBMITTED',
          entityType: 'tickets',
          entityId: ticketId,
          oldValue: { status: oldStatus },
          newValue: { status: 'PROOF_SUBMITTED' },
        });
        return { status: 200, data: hydrateTicketRow(getScopedComplaint(db, auth.actor, ticketId), db) };
      }
    }

    return { status: 404, data: { error: 'Staff endpoint not found.' } };
  }

  // === CITIZEN / SCOPED COMPLAINT ROUTES (/complaints & /tickets aliases) ===
  if (apiPath === '/complaints' || apiPath === '/tickets') {
    const auth = authenticateRequest(req, db);
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };

    if (req.method === 'GET') {
      const { whereSql, params } = buildComplaintScopeSql(auth.actor);
      const rows = db
        .prepare(`SELECT * FROM tickets WHERE (${whereSql}) ORDER BY slaDeadlineEpoch ASC`)
        .all(...params);
      const list = rows.map((r) => hydrateTicketRow(r, db));
      list.sort((a, b) => (b.createdAtEpoch ?? 0) - (a.createdAtEpoch ?? 0));
      return { status: 200, data: list };
    }

    if (req.method === 'POST') {
      const body = await readBody(req);
      const now = Date.now();
      const shaCheck = (body.mediaBefore ?? []).every((m) => typeof m.sha256 === 'string' && m.sha256.length >= 16);
      if (!shaCheck) {
        return { status: 400, data: { error: 'Media SHA-256 integrity hash required.' } };
      }

      const categoryCode = String(body.category ?? body.explicitCategory ?? 'pothole');
      const catRow = db.prepare('SELECT department_id, urgency_tier, sla_hours FROM categories WHERE code = ?').get(categoryCode);
      const departmentId = catRow?.department_id ?? resolveDepartmentForCategoryOrAgency(categoryCode, body.agencyId);
      const wardId = Number(body.wardId ?? auth.actor.wardId ?? 12);
      const ticketId =
        body.ticketId ??
        `SMG-2026-W${String(wardId).padStart(2, '0')}-${crypto.randomInt(10000, 99999)}`;

      const mediaBefore = persistMediaToLocalFolder(uploadsDir, ticketId, body.mediaBefore ?? []);
      const mediaAfter = persistMediaToLocalFolder(uploadsDir, ticketId, body.mediaAfter ?? []);

      const slaHours = catRow?.sla_hours ?? 48;
      const agencyId = body.agencyId ?? resolveAgencyForDepartment(departmentId);
      const ticket = {
        ...body,
        ticketId,
        agencyId,
        creatorUid: auth.actor.id,
        creatorName: body.isAnonymous ? 'Anonymous Citizen' : auth.actor.fullName,
        ownerId: auth.actor.id,
        departmentId,
        category: categoryCode,
        wardId,
        urgencyTier: body.urgencyTier ?? catRow?.urgency_tier ?? 'P2',
        status: 'ROUTED',
        slaDeadlineEpoch: body.slaDeadlineEpoch ?? now + slaHours * 3600 * 1000,
        escalationTier: body.escalationTier ?? 1,
        upvoteCount: body.upvoteCount ?? 1,
        upvotedByUids: body.upvotedByUids ?? [auth.actor.id],
        mediaBefore,
        mediaAfter,
        createdAtEpoch: body.createdAtEpoch ?? now,
        updatedAtEpoch: now,
        auditTimeline: body.auditTimeline ?? [
          {
            eventId: `EVT-${now}-C`,
            actorUid: auth.actor.id,
            actorName: body.isAnonymous ? 'Anonymous Citizen' : auth.actor.fullName,
            actorRole: auth.actor.role,
            actionType: 'CREATED',
            timestampEpoch: now,
            notes: 'Submitted via Namma Shivamogga Snap & Fix.',
          },
        ],
      };
      saveTicketRow(db, ticket, {
        departmentId,
        categoryId: categoryCode,
        ownerId: auth.actor.id,
        assignedWorkerId: null,
        isDemo: auth.actor.isDemo,
      });
      appendAuditLog(db, {
        actorUserId: auth.actor.id,
        actorUsername: auth.actor.username,
        actorRole: auth.actor.role,
        isDemo: auth.actor.isDemo,
        action: 'COMPLAINT_CREATED',
        entityType: 'tickets',
        entityId: ticketId,
        newValue: { departmentId, categoryId: categoryCode, wardId, isDemo: auth.actor.isDemo },
      });
      return { status: 201, data: hydrateTicketRow(getScopedComplaint(db, auth.actor, ticketId), db) };
    }
  }

  // Single complaint scoped GET / comment / confirm / reopen
  const compMatch = apiPath.match(/^\/(?:complaints|tickets)\/([^/]+)(?:\/(comments|confirm|reopen|upvote))?$/);
  if (compMatch) {
    const auth = authenticateRequest(req, db);
    if (!auth.ok) return { status: auth.status, data: { code: auth.code, error: auth.error } };
    const ticketId = decodeURIComponent(compMatch[1]);
    const action = compMatch[2];

    const row = getScopedComplaint(db, auth.actor, ticketId);
    if (!row) {
      // Security: return 404 for records outside the user's scope (never leak existence!)
      return { status: 404, data: { error: 'Complaint not found.' } };
    }
    const ticket = hydrateTicketRow(row, db);

    if (req.method === 'GET' && !action) {
      return { status: 200, data: ticket };
    }

    if (req.method === 'POST' && action === 'comments') {
      const body = await readBody(req);
      const text = String(body.body ?? body.comment ?? '').trim();
      if (!text) return { status: 400, data: { error: 'Comment text is required.' } };
      const now = Date.now();
      const commentId = `CMT-${crypto.randomUUID().slice(0, 8)}`;
      db.prepare(
        `INSERT INTO complaint_comments (id, ticket_id, author_id, author_name, author_role, is_demo, body, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(commentId, ticketId, auth.actor.id, auth.actor.fullName, auth.actor.role, auth.actor.isDemo ? 1 : 0, text, now);
      appendAuditLog(db, {
        actorUserId: auth.actor.id,
        actorUsername: auth.actor.username,
        actorRole: auth.actor.role,
        isDemo: auth.actor.isDemo,
        action: 'COMPLAINT_COMMENTED',
        entityType: 'tickets',
        entityId: ticketId,
        newValue: { commentId },
      });
      return { status: 201, data: hydrateTicketRow(getScopedComplaint(db, auth.actor, ticketId), db) };
    }

    if (req.method === 'POST' && action === 'confirm') {
      if (row.owner_id !== auth.actor.id) {
        return { status: 403, data: { error: 'Only the complaint owner can confirm resolution.' } };
      }
      const body = await readBody(req);
      const now = Date.now();
      ticket.status = 'CITIZEN_VERIFIED';
      ticket.citizenRating = Number(body.rating ?? 5);
      ticket.citizenFeedback = String(body.feedback ?? 'Verified fixed');
      ticket.updatedAtEpoch = now;
      ticket.auditTimeline.push({
        eventId: `EVT-${now}-CNF`,
        actorUid: auth.actor.id,
        actorName: auth.actor.fullName,
        actorRole: 'citizen',
        actionType: 'CITIZEN_VERIFIED',
        timestampEpoch: now,
        notes: ticket.citizenFeedback,
      });
      saveTicketRow(db, ticket);
      appendAuditLog(db, {
        actorUserId: auth.actor.id,
        actorUsername: auth.actor.username,
        actorRole: auth.actor.role,
        action: 'COMPLAINT_CONFIRMED',
        entityType: 'tickets',
        entityId: ticketId,
        oldValue: { status: row.status },
        newValue: { status: 'CITIZEN_VERIFIED' },
      });
      return { status: 200, data: hydrateTicketRow(getScopedComplaint(db, auth.actor, ticketId), db) };
    }

    if (req.method === 'POST' && action === 'reopen') {
      if (row.owner_id !== auth.actor.id) {
        return { status: 403, data: { error: 'Only the complaint owner can reopen.' } };
      }
      const body = await readBody(req);
      const reason = String(body.reason ?? 'Issue persists');
      const now = Date.now();
      ticket.status = 'REOPENED';
      ticket.escalationTier = Math.min(3, (ticket.escalationTier ?? 1) + 1);
      ticket.updatedAtEpoch = now;
      ticket.auditTimeline.push({
        eventId: `EVT-${now}-REO`,
        actorUid: auth.actor.id,
        actorName: auth.actor.fullName,
        actorRole: 'citizen',
        actionType: 'REOPENED',
        timestampEpoch: now,
        notes: reason,
      });
      saveTicketRow(db, ticket);
      appendAuditLog(db, {
        actorUserId: auth.actor.id,
        actorUsername: auth.actor.username,
        actorRole: auth.actor.role,
        action: 'COMPLAINT_REOPENED',
        entityType: 'tickets',
        entityId: ticketId,
        oldValue: { status: row.status },
        newValue: { status: 'REOPENED', escalationTier: ticket.escalationTier },
      });
      return { status: 200, data: hydrateTicketRow(getScopedComplaint(db, auth.actor, ticketId), db) };
    }
  }

  return null;
}
