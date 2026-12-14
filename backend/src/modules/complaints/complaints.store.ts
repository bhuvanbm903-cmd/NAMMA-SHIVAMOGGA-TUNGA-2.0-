import { HttpStatus, Injectable } from '@nestjs/common';
import { ComplaintStatus, PriorityLevel, Prisma, RoleCode } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { BilingualHttpException } from '@/common/errors/api-error';
import { PrismaService } from '@/common/prisma/prisma.service';
import { haversineMeters } from '@/modules/geo/geo.service';
import { StoredMediaMetadata } from '@/modules/media/media.service';

export interface ComplaintRecord {
  id: string;
  ticketNumber: string;
  citizenId: string;
  categoryId: string;
  departmentId: string;
  zoneId: string;
  wardId: string;
  currentAssigneeId: string | null;
  status: ComplaintStatus;
  priority: PriorityLevel;
  title: string;
  description: string;
  addressText: string;
  latitude: number;
  longitude: number;
  version: number;
  dueAt: Date;
  slaPausedAt: Date | null;
  holdReviewAt: Date | null;
  totalHoldMinutes: number;
  resolvedAt: Date | null;
  confirmedAt: Date | null;
  closedAt: Date | null;
  reopenCount: number;
  supportCount: number;
  isAnonymous: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StatusHistoryRecord {
  id: string;
  complaintId: string;
  fromStatus: ComplaintStatus | null;
  toStatus: ComplaintStatus;
  changedById: string | null;
  actorRole: string;
  reason: string | null;
  createdAt: Date;
}

export interface OutboxRecord {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: Record<string, unknown>;
  publishedAt: Date | null;
  attempts: number;
  lastError: string | null;
  createdAt: Date;
}

export interface AuditLogRecord {
  id: string;
  requestId: string;
  actorId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  beforeJson: unknown;
  afterJson: unknown;
  createdAt: Date;
}

export interface IdempotencyRecord {
  key: string;
  actorId: string;
  requestHash: string;
  statusCode: number;
  responseBody: unknown;
}

export abstract class IComplaintsStore {
  abstract findIdempotency(key: string): Promise<IdempotencyRecord | null>;
  abstract findDuplicates(params: {
    categoryId: string;
    lat: number;
    lng: number;
    radiusMeters: number;
  }): Promise<(ComplaintRecord & { distanceMeters: number })[]>;

  abstract findNearbyPublic(params: {
    lat: number;
    lng: number;
    radiusMeters: number;
  }): Promise<ComplaintRecord[]>;

  abstract createComplaintAtomic(params: {
    complaint: Omit<ComplaintRecord, 'id' | 'ticketNumber' | 'version' | 'createdAt' | 'updatedAt'>;
    requestId: string;
    actorRole: string;
    postingId: string | null;
    idempotency?: { key: string; requestHash: string };
    outboxEvents: { eventType: string; payload: Record<string, unknown> }[];
  }): Promise<ComplaintRecord>;

  abstract findById(id: string): Promise<ComplaintRecord | null>;
  abstract listComplaints(params: {
    citizenId?: string;
    wardIds?: string[];
    zoneIds?: string[];
    departmentIds?: string[];
    status?: ComplaintStatus;
    cursor?: string;
    limit: number;
  }): Promise<{ items: ComplaintRecord[]; nextCursor: string | null }>;

  abstract applyTransitionAtomic(params: {
    complaintId: string;
    expectedVersion: number;
    patch: Partial<ComplaintRecord>;
    history: {
      fromStatus: ComplaintStatus;
      toStatus: ComplaintStatus;
      changedById: string | null;
      actorRole: string;
      reason?: string;
    };
    requestId: string;
    auditAction: string;
    outboxEvents: { eventType: string; payload: Record<string, unknown> }[];
    assignmentChange?: { assigneeId: string; assignedById: string; reason: string };
  }): Promise<ComplaintRecord>;

  abstract addSupport(complaintId: string, userId: string): Promise<number>;
  abstract addComment(params: {
    complaintId: string;
    authorId: string;
    body: string;
    isInternal: boolean;
  }): Promise<{ id: string; createdAt: Date }>;
  abstract addFeedback(params: {
    complaintId: string;
    citizenId: string;
    rating: number;
    comment?: string;
  }): Promise<{ id: string; rating: number }>;
  abstract attachMediaMetadata(media: StoredMediaMetadata): Promise<StoredMediaMetadata>;
  abstract listMediaForComplaint(complaintId: string): Promise<StoredMediaMetadata[]>;
  abstract listHistory(complaintId: string): Promise<StatusHistoryRecord[]>;
  abstract listUnpublishedOutbox(limit?: number): Promise<OutboxRecord[]>;
  abstract markOutboxPublished(outboxId: string): Promise<void>;
  abstract listAuditLogs(entityId?: string): Promise<AuditLogRecord[]>;
  abstract listOverdueForEscalation(now: Date): Promise<ComplaintRecord[]>;
  abstract recordEscalationOnce(params: {
    complaintId: string;
    level: number;
    targetRoleCode: RoleCode;
    fromOfficerId: string | null;
    toOfficerId: string | null;
    reason: string;
  }): Promise<boolean>;
  abstract listResolvedBeforeForAutoClose(cutoff: Date): Promise<ComplaintRecord[]>;
}

const CLOSED_STATUSES: ComplaintStatus[] = ['CONFIRMED', 'CLOSED', 'REJECTED'];

@Injectable()
export class PrismaComplaintsStore extends IComplaintsStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findIdempotency(key: string): Promise<IdempotencyRecord | null> {
    const found = await this.prisma.idempotencyKey.findUnique({ where: { key } });
    if (!found) return null;
    return {
      key: found.key,
      actorId: found.actorId,
      requestHash: found.requestHash,
      statusCode: found.statusCode,
      responseBody: found.responseBody,
    };
  }

  async findDuplicates(params: {
    categoryId: string;
    lat: number;
    lng: number;
    radiusMeters: number;
  }): Promise<(ComplaintRecord & { distanceMeters: number })[]> {
    const rows = await this.prisma.$queryRaw<(ComplaintRecord & { distanceMeters: number })[]>`
      SELECT
        id,
        ticket_number AS "ticketNumber",
        citizen_id AS "citizenId",
        category_id AS "categoryId",
        department_id AS "departmentId",
        zone_id AS "zoneId",
        ward_id AS "wardId",
        current_assignee_id AS "currentAssigneeId",
        status,
        priority,
        title,
        description,
        address_text AS "addressText",
        latitude,
        longitude,
        version,
        due_at AS "dueAt",
        sla_paused_at AS "slaPausedAt",
        hold_review_at AS "holdReviewAt",
        total_hold_minutes AS "totalHoldMinutes",
        resolved_at AS "resolvedAt",
        confirmed_at AS "confirmedAt",
        closed_at AS "closedAt",
        reopen_count AS "reopenCount",
        support_count AS "supportCount",
        is_anonymous AS "isAnonymous",
        created_at AS "createdAt",
        updated_at AS "updatedAt",
        ST_Distance(location::geography, ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography) AS "distanceMeters"
      FROM complaints
      WHERE category_id = ${params.categoryId}::uuid
        AND status NOT IN ('CONFIRMED', 'CLOSED', 'REJECTED')
        AND location IS NOT NULL
        AND ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography, ${params.radiusMeters})
      ORDER BY "distanceMeters" ASC
      LIMIT 10
    `;
    return rows;
  }

  async findNearbyPublic(params: {
    lat: number;
    lng: number;
    radiusMeters: number;
  }): Promise<ComplaintRecord[]> {
    return this.prisma.$queryRaw<ComplaintRecord[]>`
      SELECT
        id,
        ticket_number AS "ticketNumber",
        citizen_id AS "citizenId",
        category_id AS "categoryId",
        department_id AS "departmentId",
        zone_id AS "zoneId",
        ward_id AS "wardId",
        current_assignee_id AS "currentAssigneeId",
        status,
        priority,
        title,
        description,
        address_text AS "addressText",
        latitude,
        longitude,
        version,
        due_at AS "dueAt",
        sla_paused_at AS "slaPausedAt",
        hold_review_at AS "holdReviewAt",
        total_hold_minutes AS "totalHoldMinutes",
        resolved_at AS "resolvedAt",
        confirmed_at AS "confirmedAt",
        closed_at AS "closedAt",
        reopen_count AS "reopenCount",
        support_count AS "supportCount",
        is_anonymous AS "isAnonymous",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM complaints
      WHERE location IS NOT NULL
        AND ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint(${params.lng}, ${params.lat}), 4326)::geography, ${params.radiusMeters})
      ORDER BY created_at DESC
      LIMIT 30
    `;
  }

  async createComplaintAtomic(params: {
    complaint: Omit<ComplaintRecord, 'id' | 'ticketNumber' | 'version' | 'createdAt' | 'updatedAt'>;
    requestId: string;
    actorRole: string;
    postingId: string | null;
    idempotency?: { key: string; requestHash: string };
    outboxEvents: { eventType: string; payload: Record<string, unknown> }[];
  }): Promise<ComplaintRecord> {
    return this.prisma.$transaction(async (tx) => {
      const seqRows = await tx.$queryRaw<{ ticket: string }[]>`
        SELECT next_smg_ticket_number() AS ticket
      `;
      const ticketNumber = seqRows[0].ticket;

      const created = await tx.complaint.create({
        data: {
          ...params.complaint,
          ticketNumber,
        },
      });

      await tx.$executeRaw`
        UPDATE complaints
        SET location = ST_SetSRID(ST_MakePoint(${created.longitude}, ${created.latitude}), 4326)
        WHERE id = ${created.id}::uuid
      `;

      await tx.statusHistory.create({
        data: {
          complaintId: created.id,
          fromStatus: null,
          toStatus: created.status,
          changedById: created.citizenId,
          actorRole: params.actorRole,
          reason: 'Complaint created',
        },
      });

      if (created.currentAssigneeId) {
        await tx.assignment.create({
          data: {
            complaintId: created.id,
            assigneeId: created.currentAssigneeId,
            postingId: params.postingId,
            isActive: true,
            reason: 'Auto-routed by category + ward posting',
          },
        });
      }

      await tx.auditLog.create({
        data: {
          requestId: params.requestId,
          actorId: created.citizenId,
          actorRole: params.actorRole,
          action: 'COMPLAINT_CREATED',
          entityType: 'complaint',
          entityId: created.id,
          afterJson: created as unknown as Prisma.InputJsonValue,
        },
      });

      for (const evt of params.outboxEvents) {
        await tx.outbox.create({
          data: {
            aggregateType: 'complaint',
            aggregateId: created.id,
            eventType: evt.eventType,
            payload: {
              ...evt.payload,
              complaintId: created.id,
              ticketNumber: created.ticketNumber,
            } as Prisma.InputJsonValue,
          },
        });
      }

      if (params.idempotency) {
        await tx.idempotencyKey.create({
          data: {
            key: params.idempotency.key,
            actorId: created.citizenId,
            method: 'POST',
            path: '/api/v1/complaints',
            requestHash: params.idempotency.requestHash,
            statusCode: 201,
            responseBody: created as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
          },
        });
      }

      return created;
    });
  }

  findById(id: string): Promise<ComplaintRecord | null> {
    return this.prisma.complaint.findUnique({ where: { id } });
  }

  async listComplaints(params: {
    citizenId?: string;
    wardIds?: string[];
    zoneIds?: string[];
    departmentIds?: string[];
    status?: ComplaintStatus;
    cursor?: string;
    limit: number;
  }): Promise<{ items: ComplaintRecord[]; nextCursor: string | null }> {
    const items = await this.prisma.complaint.findMany({
      where: {
        ...(params.citizenId ? { citizenId: params.citizenId } : {}),
        ...(params.wardIds ? { wardId: { in: params.wardIds } } : {}),
        ...(params.zoneIds ? { zoneId: { in: params.zoneIds } } : {}),
        ...(params.departmentIds ? { departmentId: { in: params.departmentIds } } : {}),
        ...(params.status ? { status: params.status } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: params.limit + 1,
      ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    });

    const hasMore = items.length > params.limit;
    const sliced = hasMore ? items.slice(0, params.limit) : items;
    return {
      items: sliced,
      nextCursor: hasMore ? sliced[sliced.length - 1].id : null,
    };
  }

  async applyTransitionAtomic(params: {
    complaintId: string;
    expectedVersion: number;
    patch: Partial<ComplaintRecord>;
    history: {
      fromStatus: ComplaintStatus;
      toStatus: ComplaintStatus;
      changedById: string | null;
      actorRole: string;
      reason?: string;
    };
    requestId: string;
    auditAction: string;
    outboxEvents: { eventType: string; payload: Record<string, unknown> }[];
    assignmentChange?: { assigneeId: string; assignedById: string; reason: string };
  }): Promise<ComplaintRecord> {
    return this.prisma.$transaction(async (tx) => {
      const res = await tx.complaint.updateMany({
        where: { id: params.complaintId, version: params.expectedVersion },
        data: {
          ...params.patch,
          version: { increment: 1 },
        },
      });

      if (res.count === 0) {
        throw new BilingualHttpException(
          HttpStatus.CONFLICT,
          'OPTIMISTIC_LOCK_CONFLICT',
          'Complaint was modified concurrently; refresh and retry with latest version',
          'ದೂರು ಬೇರೆಯವರಿಂದ ನವೀಕರಿಸಲ್ಪಟ್ಟಿದೆ; ದಯವಿಟ್ಟು ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
        );
      }

      const updated = await tx.complaint.findUniqueOrThrow({
        where: { id: params.complaintId },
      });

      await tx.statusHistory.create({
        data: {
          complaintId: params.complaintId,
          fromStatus: params.history.fromStatus,
          toStatus: params.history.toStatus,
          changedById: params.history.changedById,
          actorRole: params.history.actorRole,
          reason: params.history.reason ?? null,
        },
      });

      if (params.assignmentChange) {
        await tx.assignment.updateMany({
          where: { complaintId: params.complaintId, isActive: true },
          data: { isActive: false, endedAt: new Date() },
        });
        await tx.assignment.create({
          data: {
            complaintId: params.complaintId,
            assigneeId: params.assignmentChange.assigneeId,
            assignedById: params.assignmentChange.assignedById,
            reason: params.assignmentChange.reason,
            isActive: true,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          requestId: params.requestId,
          actorId: params.history.changedById,
          actorRole: params.history.actorRole,
          action: params.auditAction,
          entityType: 'complaint',
          entityId: params.complaintId,
          beforeJson: { status: params.history.fromStatus } as Prisma.InputJsonValue,
          afterJson: { status: updated.status, version: updated.version } as Prisma.InputJsonValue,
        },
      });

      for (const evt of params.outboxEvents) {
        await tx.outbox.create({
          data: {
            aggregateType: 'complaint',
            aggregateId: params.complaintId,
            eventType: evt.eventType,
            payload: evt.payload as Prisma.InputJsonValue,
          },
        });
      }

      return updated;
    });
  }

  async addSupport(complaintId: string, userId: string): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      await tx.support.create({ data: { complaintId, userId } });
      const updated = await tx.complaint.update({
        where: { id: complaintId },
        data: { supportCount: { increment: 1 } },
      });
      return updated.supportCount;
    });
  }

  async addComment(params: {
    complaintId: string;
    authorId: string;
    body: string;
    isInternal: boolean;
  }): Promise<{ id: string; createdAt: Date }> {
    const c = await this.prisma.comment.create({ data: params });
    return { id: c.id, createdAt: c.createdAt };
  }

  async addFeedback(params: {
    complaintId: string;
    citizenId: string;
    rating: number;
    comment?: string;
  }): Promise<{ id: string; rating: number }> {
    const fb = await this.prisma.feedback.create({ data: params });
    return { id: fb.id, rating: fb.rating };
  }

  async attachMediaMetadata(media: StoredMediaMetadata): Promise<StoredMediaMetadata> {
    await this.prisma.complaintMedia.create({ data: media });
    return media;
  }

  async listMediaForComplaint(complaintId: string): Promise<StoredMediaMetadata[]> {
    return this.prisma.complaintMedia.findMany({ where: { complaintId } });
  }

  listHistory(complaintId: string): Promise<StatusHistoryRecord[]> {
    return this.prisma.statusHistory.findMany({
      where: { complaintId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async listUnpublishedOutbox(limit = 50): Promise<OutboxRecord[]> {
    const rows = await this.prisma.outbox.findMany({
      where: { publishedAt: null },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    return rows as unknown as OutboxRecord[];
  }

  async markOutboxPublished(outboxId: string): Promise<void> {
    await this.prisma.outbox.update({
      where: { id: outboxId },
      data: { publishedAt: new Date() },
    });
  }

  listAuditLogs(entityId?: string): Promise<AuditLogRecord[]> {
    return this.prisma.auditLog.findMany({
      where: entityId ? { entityId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  listOverdueForEscalation(now: Date): Promise<ComplaintRecord[]> {
    return this.prisma.complaint.findMany({
      where: {
        status: { in: ['SUBMITTED', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'] },
        dueAt: { lt: now },
      },
    });
  }

  async recordEscalationOnce(params: {
    complaintId: string;
    level: number;
    targetRoleCode: RoleCode;
    fromOfficerId: string | null;
    toOfficerId: string | null;
    reason: string;
  }): Promise<boolean> {
    try {
      await this.prisma.escalation.create({ data: params });
      return true;
    } catch {
      return false;
    }
  }

  listResolvedBeforeForAutoClose(cutoff: Date): Promise<ComplaintRecord[]> {
    return this.prisma.complaint.findMany({
      where: { status: 'RESOLVED', resolvedAt: { lt: cutoff } },
    });
  }
}

@Injectable()
export class InMemoryComplaintsStore extends IComplaintsStore {
  private readonly complaints = new Map<string, ComplaintRecord>();
  private readonly history: StatusHistoryRecord[] = [];
  private readonly outbox: OutboxRecord[] = [];
  private readonly auditLogs: AuditLogRecord[] = [];
  private readonly idempotency = new Map<string, IdempotencyRecord>();
  private readonly media: StoredMediaMetadata[] = [];
  private readonly supports = new Set<string>();
  private readonly comments: { id: string; complaintId: string; authorId: string; body: string; isInternal: boolean; createdAt: Date }[] = [];
  private readonly feedbacks = new Map<string, { id: string; rating: number }>();
  private readonly escalations = new Set<string>();
  private seqCounter = 0;

  async findIdempotency(key: string): Promise<IdempotencyRecord | null> {
    return this.idempotency.get(key) ?? null;
  }

  async findDuplicates(params: {
    categoryId: string;
    lat: number;
    lng: number;
    radiusMeters: number;
  }): Promise<(ComplaintRecord & { distanceMeters: number })[]> {
    const matches: (ComplaintRecord & { distanceMeters: number })[] = [];
    for (const c of this.complaints.values()) {
      if (c.categoryId !== params.categoryId) continue;
      if (CLOSED_STATUSES.includes(c.status)) continue;
      const d = haversineMeters(params.lat, params.lng, c.latitude, c.longitude);
      if (d <= params.radiusMeters) {
        matches.push({ ...c, distanceMeters: Math.round(d) });
      }
    }
    return matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
  }

  async findNearbyPublic(params: {
    lat: number;
    lng: number;
    radiusMeters: number;
  }): Promise<ComplaintRecord[]> {
    const list: ComplaintRecord[] = [];
    for (const c of this.complaints.values()) {
      const d = haversineMeters(params.lat, params.lng, c.latitude, c.longitude);
      if (d <= params.radiusMeters) list.push(c);
    }
    return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createComplaintAtomic(params: {
    complaint: Omit<ComplaintRecord, 'id' | 'ticketNumber' | 'version' | 'createdAt' | 'updatedAt'>;
    requestId: string;
    actorRole: string;
    postingId: string | null;
    idempotency?: { key: string; requestHash: string };
    outboxEvents: { eventType: string; payload: Record<string, unknown> }[];
  }): Promise<ComplaintRecord> {
    this.seqCounter += 1;
    const year = new Date().getUTCFullYear();
    const ticketNumber = `SMG-${year}-${String(this.seqCounter).padStart(6, '0')}`;
    const now = new Date();
    const id = uuidv4();

    const record: ComplaintRecord = {
      ...params.complaint,
      id,
      ticketNumber,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.complaints.set(id, record);

    this.history.push({
      id: uuidv4(),
      complaintId: id,
      fromStatus: null,
      toStatus: record.status,
      changedById: record.citizenId,
      actorRole: params.actorRole,
      reason: 'Complaint created',
      createdAt: now,
    });

    this.auditLogs.push({
      id: uuidv4(),
      requestId: params.requestId,
      actorId: record.citizenId,
      actorRole: params.actorRole,
      action: 'COMPLAINT_CREATED',
      entityType: 'complaint',
      entityId: id,
      beforeJson: null,
      afterJson: record,
      createdAt: now,
    });

    for (const evt of params.outboxEvents) {
      this.outbox.push({
        id: uuidv4(),
        aggregateType: 'complaint',
        aggregateId: id,
        eventType: evt.eventType,
        payload: { ...evt.payload, complaintId: id, ticketNumber },
        publishedAt: null,
        attempts: 0,
        lastError: null,
        createdAt: now,
      });
    }

    if (params.idempotency) {
      this.idempotency.set(params.idempotency.key, {
        key: params.idempotency.key,
        actorId: record.citizenId,
        requestHash: params.idempotency.requestHash,
        statusCode: 201,
        responseBody: record,
      });
    }

    return record;
  }

  async findById(id: string): Promise<ComplaintRecord | null> {
    return this.complaints.get(id) ?? null;
  }

  async listComplaints(params: {
    citizenId?: string;
    wardIds?: string[];
    zoneIds?: string[];
    departmentIds?: string[];
    status?: ComplaintStatus;
    cursor?: string;
    limit: number;
  }): Promise<{ items: ComplaintRecord[]; nextCursor: string | null }> {
    let list = Array.from(this.complaints.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id),
    );
    if (params.citizenId) list = list.filter((c) => c.citizenId === params.citizenId);
    if (params.wardIds) list = list.filter((c) => params.wardIds!.includes(c.wardId));
    if (params.zoneIds) list = list.filter((c) => params.zoneIds!.includes(c.zoneId));
    if (params.departmentIds) {
      list = list.filter((c) => params.departmentIds!.includes(c.departmentId));
    }
    if (params.status) list = list.filter((c) => c.status === params.status);

    if (params.cursor) {
      const idx = list.findIndex((c) => c.id === params.cursor);
      if (idx >= 0) list = list.slice(idx + 1);
    }

    const hasMore = list.length > params.limit;
    const sliced = hasMore ? list.slice(0, params.limit) : list;
    return {
      items: sliced,
      nextCursor: hasMore ? sliced[sliced.length - 1].id : null,
    };
  }

  async applyTransitionAtomic(params: {
    complaintId: string;
    expectedVersion: number;
    patch: Partial<ComplaintRecord>;
    history: {
      fromStatus: ComplaintStatus;
      toStatus: ComplaintStatus;
      changedById: string | null;
      actorRole: string;
      reason?: string;
    };
    requestId: string;
    auditAction: string;
    outboxEvents: { eventType: string; payload: Record<string, unknown> }[];
  }): Promise<ComplaintRecord> {
    const existing = this.complaints.get(params.complaintId);
    if (!existing) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'COMPLAINT_NOT_FOUND',
        'Complaint not found',
        'ದೂರು ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    if (existing.version !== params.expectedVersion) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'OPTIMISTIC_LOCK_CONFLICT',
        'Complaint was modified concurrently; refresh and retry with latest version',
        'ದೂರು ಬೇರೆಯವರಿಂದ ನವೀಕರಿಸಲ್ಪಟ್ಟಿದೆ; ದಯವಿಟ್ಟು ರಿಫ್ರೆಶ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
      );
    }

    const now = new Date();
    const updated: ComplaintRecord = {
      ...existing,
      ...params.patch,
      version: existing.version + 1,
      updatedAt: now,
    };
    this.complaints.set(updated.id, updated);

    this.history.push({
      id: uuidv4(),
      complaintId: updated.id,
      fromStatus: params.history.fromStatus,
      toStatus: params.history.toStatus,
      changedById: params.history.changedById,
      actorRole: params.history.actorRole,
      reason: params.history.reason ?? null,
      createdAt: now,
    });

    this.auditLogs.push({
      id: uuidv4(),
      requestId: params.requestId,
      actorId: params.history.changedById,
      actorRole: params.history.actorRole,
      action: params.auditAction,
      entityType: 'complaint',
      entityId: updated.id,
      beforeJson: { status: existing.status, version: existing.version },
      afterJson: { status: updated.status, version: updated.version },
      createdAt: now,
    });

    for (const evt of params.outboxEvents) {
      this.outbox.push({
        id: uuidv4(),
        aggregateType: 'complaint',
        aggregateId: updated.id,
        eventType: evt.eventType,
        payload: evt.payload,
        publishedAt: null,
        attempts: 0,
        lastError: null,
        createdAt: now,
      });
    }

    return updated;
  }

  async addSupport(complaintId: string, userId: string): Promise<number> {
    const c = this.complaints.get(complaintId);
    if (!c) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'COMPLAINT_NOT_FOUND',
        'Complaint not found',
        'ದೂರು ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    const key = `${complaintId}:${userId}`;
    if (this.supports.has(key)) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'ALREADY_SUPPORTED',
        'You have already supported this complaint',
        'ನೀವು ಈಗಾಗಲೇ ಈ ದೂರನ್ನು ಬೆಂಬಲಿಸಿದ್ದೀರಿ',
      );
    }
    this.supports.add(key);
    c.supportCount += 1;
    return c.supportCount;
  }

  async addComment(params: {
    complaintId: string;
    authorId: string;
    body: string;
    isInternal: boolean;
  }): Promise<{ id: string; createdAt: Date }> {
    const item = { id: uuidv4(), ...params, createdAt: new Date() };
    this.comments.push(item);
    return { id: item.id, createdAt: item.createdAt };
  }

  async addFeedback(params: {
    complaintId: string;
    citizenId: string;
    rating: number;
    comment?: string;
  }): Promise<{ id: string; rating: number }> {
    if (this.feedbacks.has(params.complaintId)) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'FEEDBACK_ALREADY_SUBMITTED',
        'Feedback already recorded for this complaint',
        'ಈ ದೂರಿಗೆ ಈಗಾಗಲೇ ಪ್ರತಿಕ್ರಿಯೆ ನೀಡಲಾಗಿದೆ',
      );
    }
    const fb = { id: uuidv4(), rating: params.rating };
    this.feedbacks.set(params.complaintId, fb);
    return fb;
  }

  async attachMediaMetadata(media: StoredMediaMetadata): Promise<StoredMediaMetadata> {
    this.media.push(media);
    return media;
  }

  async listMediaForComplaint(complaintId: string): Promise<StoredMediaMetadata[]> {
    return this.media.filter((m) => m.complaintId === complaintId);
  }

  async listHistory(complaintId: string): Promise<StatusHistoryRecord[]> {
    return this.history.filter((h) => h.complaintId === complaintId);
  }

  async listUnpublishedOutbox(limit = 50): Promise<OutboxRecord[]> {
    return this.outbox.filter((o) => o.publishedAt === null).slice(0, limit);
  }

  async markOutboxPublished(outboxId: string): Promise<void> {
    const item = this.outbox.find((o) => o.id === outboxId);
    if (item) item.publishedAt = new Date();
  }

  async listAuditLogs(entityId?: string): Promise<AuditLogRecord[]> {
    const filtered = entityId
      ? this.auditLogs.filter((a) => a.entityId === entityId)
      : this.auditLogs;
    return [...filtered].reverse();
  }

  async listOverdueForEscalation(now: Date): Promise<ComplaintRecord[]> {
    return Array.from(this.complaints.values()).filter(
      (c) =>
        ['SUBMITTED', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(
          c.status,
        ) && c.dueAt.getTime() < now.getTime(),
    );
  }

  async recordEscalationOnce(params: {
    complaintId: string;
    level: number;
    targetRoleCode: RoleCode;
    fromOfficerId: string | null;
    toOfficerId: string | null;
    reason: string;
  }): Promise<boolean> {
    const key = `${params.complaintId}:${params.level}`;
    if (this.escalations.has(key)) return false;
    this.escalations.add(key);
    return true;
  }

  async listResolvedBeforeForAutoClose(cutoff: Date): Promise<ComplaintRecord[]> {
    return Array.from(this.complaints.values()).filter(
      (c) => c.status === 'RESOLVED' && c.resolvedAt !== null && c.resolvedAt < cutoff,
    );
  }
}
