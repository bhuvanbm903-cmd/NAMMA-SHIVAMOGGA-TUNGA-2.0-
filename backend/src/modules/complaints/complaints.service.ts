import { HttpStatus, Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { BilingualHttpException } from '@/common/errors/api-error';
import { IAssignmentLookup } from '@/modules/assignment/assignment.service';
import { ScopeService } from '@/modules/auth/auth.guards';
import { AuthenticatedActor } from '@/modules/auth/auth.types';
import { ICatalogStore } from '@/modules/categories/categories.module';
import { GeoService } from '@/modules/geo/geo.service';
import { MediaService } from '@/modules/media/media.service';
import { SlaClockService } from '@/modules/sla-escalation/sla-clock.service';
import { WorkflowAction, WorkflowEngine } from '@/modules/workflow/workflow.engine';
import {
  AddCommentDto,
  AssignComplaintDto,
  CreateComplaintDto,
  HoldComplaintDto,
  OfflineBatchSyncDto,
  RateComplaintDto,
  RejectComplaintDto,
  ReopenComplaintDto,
  ResolveComplaintDto,
  TransferComplaintDto,
  UploadMediaDto,
} from './complaints.dto';
import { ComplaintRecord, IComplaintsStore } from './complaints.store';

@Injectable()
export class ComplaintsService {
  constructor(
    private readonly store: IComplaintsStore,
    private readonly geoService: GeoService,
    private readonly catalogStore: ICatalogStore,
    private readonly assignmentLookup: IAssignmentLookup,
    private readonly slaClock: SlaClockService,
    private readonly workflow: WorkflowEngine,
    private readonly mediaService: MediaService,
    private readonly scopeService: ScopeService,
  ) {}

  async checkDuplicates(categoryId: string, lat: number, lng: number) {
    const radiusMeters = Number(process.env.DUPLICATE_RADIUS_METERS ?? 50);
    return this.store.findDuplicates({ categoryId, lat, lng, radiusMeters });
  }

  async createComplaint(params: {
    actor: AuthenticatedActor;
    dto: CreateComplaintDto;
    idempotencyKey?: string;
    requestId: string;
  }): Promise<ComplaintRecord> {
    if (!params.idempotencyKey) {
      throw new BilingualHttpException(
        HttpStatus.BAD_REQUEST,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Idempotency-Key header is required on complaint creation',
        'ದೂರು ದಾಖಲಿಸಲು Idempotency-Key ಹೆಡರ್ ಕಡ್ಡಾಯವಾಗಿದೆ',
      );
    }

    const requestHash = crypto
      .createHash('sha256')
      .update(`${params.actor.userId}:${JSON.stringify(params.dto)}`)
      .digest('hex');

    const existingIdem = await this.store.findIdempotency(params.idempotencyKey);
    if (existingIdem) {
      if (existingIdem.requestHash !== requestHash) {
        throw new BilingualHttpException(
          HttpStatus.CONFLICT,
          'IDEMPOTENCY_KEY_CONFLICT',
          'Idempotency-Key already used with a different request payload',
          'ಈ Idempotency-Key ಅನ್ನು ಬೇರೆ ವಿನಂತಿಯೊಂದಿಗೆ ಈಗಾಗಲೇ ಬಳಸಲಾಗಿದೆ',
        );
      }
      return existingIdem.responseBody as ComplaintRecord;
    }

    const category = await this.catalogStore.findCategoryById(params.dto.categoryId);
    if (!category) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'CATEGORY_NOT_FOUND',
        'Complaint category does not exist',
        'ದೂರಿನ ವಿಭಾಗ ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }

    const ward = await this.geoService.resolveWardOrThrow(
      params.dto.latitude,
      params.dto.longitude,
    );

    const officerMatch = await this.assignmentLookup.findOfficerForRouting({
      departmentId: category.departmentId,
      wardId: ward.id,
      zoneId: ward.zoneId,
    });

    const priority = params.dto.priority ?? category.defaultPriority;
    const resolveMins = priority === 'P0' ? 120 : priority === 'P1' ? 720 : 4320;
    const dueAt = this.slaClock.computeDueAt({
      startAtUtc: new Date(),
      durationMinutes: resolveMins,
      mode: priority === 'P0' ? 'CALENDAR_HOURS' : 'WORKING_HOURS',
    });

    const outboxEvents: { eventType: string; payload: Record<string, unknown> }[] = [
      {
        eventType: 'complaint.created',
        payload: {
          citizenId: params.actor.userId,
          departmentId: category.departmentId,
          wardId: ward.id,
          priority,
        },
      },
    ];

    if (!officerMatch) {
      outboxEvents.push({
        eventType: 'admin.unassigned_complaint_alert',
        payload: {
          departmentId: category.departmentId,
          wardId: ward.id,
          reason: 'No active officer posting matched category + ward',
        },
      });
    }

    return this.store.createComplaintAtomic({
      complaint: {
        citizenId: params.actor.userId,
        categoryId: category.id,
        departmentId: category.departmentId,
        zoneId: ward.zoneId,
        wardId: ward.id,
        currentAssigneeId: officerMatch?.officerId ?? null,
        status: officerMatch ? 'ASSIGNED' : 'SUBMITTED',
        priority,
        title: params.dto.title.trim(),
        description: params.dto.description.trim(),
        addressText: params.dto.addressText.trim(),
        latitude: params.dto.latitude,
        longitude: params.dto.longitude,
        dueAt,
        slaPausedAt: null,
        holdReviewAt: null,
        totalHoldMinutes: 0,
        resolvedAt: null,
        confirmedAt: null,
        closedAt: null,
        reopenCount: 0,
        supportCount: 0,
        isAnonymous: params.dto.isAnonymous ?? false,
      },
      requestId: params.requestId,
      actorRole: params.actor.roles[0] ?? 'citizen',
      postingId: officerMatch?.postingId ?? null,
      idempotency: { key: params.idempotencyKey, requestHash },
      outboxEvents,
    });
  }

  async getDetailForActor(complaintId: string, actor: AuthenticatedActor) {
    const complaint = await this.store.findById(complaintId);
    if (!complaint) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'COMPLAINT_NOT_FOUND',
        'Complaint not found',
        'ದೂರು ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    this.scopeService.assertCanAccessComplaint(actor, complaint);
    const [history, media] = await Promise.all([
      this.store.listHistory(complaintId),
      this.store.listMediaForComplaint(complaintId),
    ]);
    return { complaint, history, media };
  }

  listMine(actor: AuthenticatedActor, cursor?: string, limit = 20) {
    return this.store.listComplaints({
      citizenId: actor.userId,
      cursor,
      limit,
    });
  }

  listOfficerQueue(actor: AuthenticatedActor, cursor?: string, limit = 20) {
    if (actor.roles.some((r) => ['commissioner', 'super_admin', 'operator'].includes(r))) {
      return this.store.listComplaints({ cursor, limit });
    }
    const wardIds = actor.postings.map((p) => p.wardId).filter((w): w is string => !!w);
    const zoneIds = actor.postings.map((p) => p.zoneId).filter((z): z is string => !!z);
    const departmentIds = actor.postings.map((p) => p.departmentId);

    const isWardScoped = actor.roles.some((r) => r === 'engineer' || r === 'field_worker');
    const isZoneScoped = actor.roles.includes('zonal_officer');

    return this.store.listComplaints({
      departmentIds,
      ...(isWardScoped ? { wardIds } : {}),
      ...(isZoneScoped && !isWardScoped ? { zoneIds } : {}),
      cursor,
      limit,
    });
  }

  async uploadMedia(
    complaintId: string,
    actor: AuthenticatedActor,
    dto: UploadMediaDto,
  ) {
    const complaint = await this.store.findById(complaintId);
    if (!complaint) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'COMPLAINT_NOT_FOUND',
        'Complaint not found',
        'ದೂರು ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    this.scopeService.assertCanAccessComplaint(actor, complaint);

    const existing = await this.store.listMediaForComplaint(complaintId);
    const buf = Buffer.from(dto.fileBase64, 'base64');
    const saved = await this.mediaService.processVerifiedUpload({
      complaintId,
      uploadedById: actor.userId,
      stage: dto.stage,
      existingMedia: existing,
      fileBuffer: buf,
      durationSec: dto.durationSec,
      captureLat: dto.captureLat,
      captureLng: dto.captureLng,
    });
    return this.store.attachMediaMetadata(saved);
  }

  supportComplaint(complaintId: string, actor: AuthenticatedActor) {
    return this.store.addSupport(complaintId, actor.userId);
  }

  async commentComplaint(
    complaintId: string,
    actor: AuthenticatedActor,
    dto: AddCommentDto,
  ) {
    const complaint = await this.store.findById(complaintId);
    if (!complaint) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'COMPLAINT_NOT_FOUND',
        'Complaint not found',
        'ದೂರು ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    this.scopeService.assertCanAccessComplaint(actor, complaint);
    return this.store.addComment({
      complaintId,
      authorId: actor.userId,
      body: dto.body.trim(),
      isInternal: dto.isInternal ?? false,
    });
  }

  async rateComplaint(
    complaintId: string,
    actor: AuthenticatedActor,
    dto: RateComplaintDto,
  ) {
    const complaint = await this.store.findById(complaintId);
    if (!complaint) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'COMPLAINT_NOT_FOUND',
        'Complaint not found',
        'ದೂರು ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    if (complaint.citizenId !== actor.userId) {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'OWNER_ONLY_RATE',
        'Only complaint owner can submit rating feedback',
        'ದೂರುದಾರರು ಮಾತ್ರ ರೇಟಿಂಗ್ ನೀಡಬಹುದು',
      );
    }
    return this.store.addFeedback({
      complaintId,
      citizenId: actor.userId,
      rating: dto.rating,
      comment: dto.comment?.trim(),
    });
  }

  async executeTransition(params: {
    complaintId: string;
    action: WorkflowAction;
    actor: AuthenticatedActor;
    expectedVersion: number;
    requestId: string;
    reason?: string;
    assignDto?: AssignComplaintDto;
    transferDto?: TransferComplaintDto;
    holdDto?: HoldComplaintDto;
    rejectDto?: RejectComplaintDto;
    resolveDto?: ResolveComplaintDto;
    reopenDto?: ReopenComplaintDto;
  }): Promise<ComplaintRecord> {
    const complaint = await this.store.findById(params.complaintId);
    if (!complaint) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'COMPLAINT_NOT_FOUND',
        'Complaint not found',
        'ದೂರು ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    this.scopeService.assertCanAccessComplaint(params.actor, complaint);

    const now = new Date();
    let hasAfterPhoto = false;
    let hasReopenEvidence = false;

    if (params.action === 'RESOLVE' && params.resolveDto) {
      const existing = await this.store.listMediaForComplaint(complaint.id);
      const buf = Buffer.from(params.resolveDto.afterPhotoBase64, 'base64');
      const media = await this.mediaService.processVerifiedUpload({
        complaintId: complaint.id,
        uploadedById: params.actor.userId,
        stage: 'after',
        existingMedia: existing,
        fileBuffer: buf,
        captureLat: params.resolveDto.afterPhotoLat,
        captureLng: params.resolveDto.afterPhotoLng,
      });
      await this.store.attachMediaMetadata(media);
      hasAfterPhoto = true;
    }

    if (params.action === 'REOPEN' && params.reopenDto) {
      const existing = await this.store.listMediaForComplaint(complaint.id);
      const buf = Buffer.from(params.reopenDto.evidenceBase64, 'base64');
      const media = await this.mediaService.processVerifiedUpload({
        complaintId: complaint.id,
        uploadedById: params.actor.userId,
        stage: 'evidence',
        existingMedia: existing,
        fileBuffer: buf,
      });
      await this.store.attachMediaMetadata(media);
      hasReopenEvidence = true;
    }

    const holdReviewAt = params.holdDto ? new Date(params.holdDto.reviewDate) : undefined;
    const { toStatus } = this.workflow.validateTransition(
      {
        complaintId: complaint.id,
        currentStatus: complaint.status,
        citizenId: complaint.citizenId,
        currentAssigneeId: complaint.currentAssigneeId,
        complaintLat: complaint.latitude,
        complaintLng: complaint.longitude,
        resolvedAt: complaint.resolvedAt,
      },
      {
        action: params.action,
        actor: params.actor,
        reason:
          params.reason ??
          params.rejectDto?.reason ??
          params.transferDto?.reason ??
          params.holdDto?.reason ??
          params.reopenDto?.reason,
        holdReviewAt,
        targetAssigneeId: params.transferDto?.targetAssigneeId,
        afterPhotoLat: params.resolveDto?.afterPhotoLat,
        afterPhotoLng: params.resolveDto?.afterPhotoLng,
        hasAfterPhoto,
        hasReopenEvidence,
        now,
      },
    );

    const patch: Partial<ComplaintRecord> = { status: toStatus };
    let assignmentChange: { assigneeId: string; assignedById: string; reason: string } | undefined;

    if (params.action === 'ASSIGN' && params.assignDto) {
      patch.currentAssigneeId = params.assignDto.assigneeId;
      assignmentChange = {
        assigneeId: params.assignDto.assigneeId,
        assignedById: params.actor.userId,
        reason: params.assignDto.reason ?? 'Assigned by officer',
      };
    } else if (params.action === 'ACKNOWLEDGE' && !complaint.currentAssigneeId) {
      patch.currentAssigneeId = params.actor.userId;
    } else if (params.action === 'TRANSFER' && params.transferDto) {
      patch.currentAssigneeId = params.transferDto.targetAssigneeId;
      assignmentChange = {
        assigneeId: params.transferDto.targetAssigneeId,
        assignedById: params.actor.userId,
        reason: params.transferDto.reason,
      };
    } else if (params.action === 'HOLD' && holdReviewAt) {
      patch.slaPausedAt = now;
      patch.holdReviewAt = holdReviewAt;
    } else if (params.action === 'RESUME' && complaint.slaPausedAt) {
      const resumed = this.slaClock.computeResumedDueAt({
        originalDueAt: complaint.dueAt,
        pausedAt: complaint.slaPausedAt,
        resumedAt: now,
        maxHoldDays: Number(process.env.MAX_HOLD_DAYS ?? 14),
      });
      patch.dueAt = resumed.newDueAt;
      patch.slaPausedAt = null;
      patch.holdReviewAt = null;
      patch.totalHoldMinutes = complaint.totalHoldMinutes + resumed.holdMinutes;
    } else if (params.action === 'RESOLVE') {
      patch.resolvedAt = now;
    } else if (params.action === 'CONFIRM') {
      patch.confirmedAt = now;
      patch.closedAt = now;
    } else if (params.action === 'REOPEN') {
      patch.reopenCount = complaint.reopenCount + 1;
      patch.resolvedAt = null;
    }

    return this.store.applyTransitionAtomic({
      complaintId: complaint.id,
      expectedVersion: params.expectedVersion,
      patch,
      history: {
        fromStatus: complaint.status,
        toStatus,
        changedById: params.actor.userId,
        actorRole: params.actor.roles[0] ?? 'citizen',
        reason:
          params.reason ??
          params.rejectDto?.reason ??
          params.transferDto?.reason ??
          params.holdDto?.reason ??
          params.reopenDto?.reason ??
          params.resolveDto?.remarks,
      },
      requestId: params.requestId,
      auditAction: `COMPLAINT_${params.action}`,
      outboxEvents: [
        {
          eventType: `complaint.${toStatus.toLowerCase()}`,
          payload: {
            complaintId: complaint.id,
            ticketNumber: complaint.ticketNumber,
            citizenId: complaint.citizenId,
            assigneeId: patch.currentAssigneeId ?? complaint.currentAssigneeId,
            status: toStatus,
          },
        },
      ],
      assignmentChange,
    });
  }

  async offlineBatchSync(
    actor: AuthenticatedActor,
    dto: OfflineBatchSyncDto,
    requestId: string,
  ) {
    const results: { complaintId: string; status: string; ok: boolean; error?: string }[] = [];
    for (const item of dto.actions) {
      try {
        const updated = await this.executeTransition({
          complaintId: item.complaintId,
          action: item.action,
          actor,
          expectedVersion: item.expectedVersion,
          requestId,
          resolveDto:
            item.action === 'RESOLVE'
              ? {
                  expectedVersion: item.expectedVersion,
                  afterPhotoLat: item.afterPhotoLat!,
                  afterPhotoLng: item.afterPhotoLng!,
                  afterPhotoBase64: item.afterPhotoBase64 ?? '',
                }
              : undefined,
        });
        results.push({ complaintId: item.complaintId, status: updated.status, ok: true });
      } catch (err) {
        results.push({
          complaintId: item.complaintId,
          status: 'FAILED',
          ok: false,
          error: err instanceof Error ? err.message : 'Sync failed',
        });
      }
    }
    return { processed: results.length, results };
  }
}
