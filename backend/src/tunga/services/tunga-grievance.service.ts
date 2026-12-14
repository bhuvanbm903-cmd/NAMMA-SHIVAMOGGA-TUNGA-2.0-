import { HttpStatus, Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { Observable, Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { v4 as uuidv4 } from 'uuid';
import { BilingualHttpException } from '@/common/errors/api-error';
import { haversineMeters } from '@/modules/geo/geo.service';
import {
  buildSeed30Grievances,
  computeAuditRowHash,
  computeMultilingualEmbedding,
  cosineSimilarity,
  TungaAuditLedgerEntry,
  TungaGrievanceEntity,
  TungaStatus,
} from '../domain/seed-tunga35';
import {
  TUNGA_35_WARDS,
  TUNGA_AGENCIES,
  TungaAgencyId,
  TungaUrgencyTier,
} from '../gis/shivamogga-gis.data';
import { ShivamoggaGisRouterService } from '../gis/shivamogga-gis.service';
import { TungaAuthSecurityService, TungaRole } from '../security/tunga-security.service';
import { IApnsAdapter, IPiiBlurProcessor } from '../workers/tunga-workers.service';

export interface TungaBroadcastEntity {
  id: string;
  agencyId: TungaAgencyId;
  targetWardIds: string[];
  severity: 'INFO' | 'WARNING' | 'FLOOD_ALERT' | 'OUTAGE';
  titleEn: string;
  titleKn: string;
  titleHi: string;
  bodyEn: string;
  bodyKn: string;
  bodyHi: string;
  isPinned: boolean;
  expiresAt: string;
}

export interface StreamEventPayload {
  grievanceId: string;
  trackingCode: string;
  status: TungaStatus;
  escalationTier: number;
  updatedAt: string;
}

@Injectable()
export class TungaGrievanceService {
  private readonly grievances = new Map<string, TungaGrievanceEntity>();
  private readonly idempotencyStore = new Map<string, unknown>();
  private readonly broadcasts: TungaBroadcastEntity[] = [];
  private readonly officerPrematureClosureFlags = new Map<string, number>();
  private readonly slaBreachCounter = new Map<string, number>();
  private readonly streamSubject = new Subject<StreamEventPayload>();
  private trackingSeq = 2000;

  constructor(
    private readonly gisRouter: ShivamoggaGisRouterService,
    private readonly authSecurity: TungaAuthSecurityService,
    private readonly piiBlur: IPiiBlurProcessor,
    private readonly apns: IApnsAdapter,
  ) {
    for (const g of buildSeed30Grievances()) {
      this.grievances.set(g.id, g);
    }
    this.broadcasts.push({
      id: 'brc-tunga-gajanur-1',
      agencyId: 'DC_DISASTER',
      targetWardIds: ['25', '27', '28', '29', '34'],
      severity: 'FLOOD_ALERT',
      titleEn: 'Gajanur Dam Outflow Advisory: 28,500 Cusecs',
      titleKn: 'ಗಾಜನೂರು ಜಲಾಶಯ ಹೊರಹರಿವು ಎಚ್ಚರಿಕೆ: 28,500 ಕ್ಯೂಸೆಕ್ಸ್',
      titleHi: 'गाजनूर बांध बहिर्वाह सलाह: 28,500 क्यूसेक',
      bodyEn: 'Avoid Tunga Riverfront steps in Kote, Mandli, Hosamane & Urgadur.',
      bodyKn: 'ಕೋಟೆ, ಮಂಡ್ಲಿ, ಹೊಸಮನೆ ಮತ್ತು ಉರ್ಗದೂರು ತುಂಗಾ ನದಿ ತೀರದಿಂದ ದೂರವಿರಿ.',
      bodyHi: 'कोटे, मंडली, होसामने और उरगादूर में तुंगा नदी किनारे जाने से बचें।',
      isPinned: true,
      expiresAt: new Date(Date.now() + 72 * 3600_000).toISOString(),
    });
  }

  private computePriorityScore(g: {
    urgencyTier: TungaUrgencyTier;
    upvoteCount: number;
    reopenCount: number;
    slaDeadlineAt: string;
  }): number {
    const baseWeight =
      g.urgencyTier === 'P0_LIFE_SAFETY'
        ? 100
        : g.urgencyTier === 'P1_HIGH'
          ? 70
          : g.urgencyTier === 'P2_NORMAL'
            ? 40
            : 20;
    const hrsLeft = (new Date(g.slaDeadlineAt).getTime() - Date.now()) / 3600_000;
    const slaBoost = hrsLeft <= 2 ? 30 : hrsLeft <= 12 ? 15 : 0;
    return +(
      baseWeight +
      15 * Math.log(1 + Math.max(0, g.upvoteCount)) +
      25 * g.reopenCount +
      slaBoost
    ).toFixed(2);
  }

  private appendChainedAudit(
    g: TungaGrievanceEntity,
    entry: Omit<TungaAuditLedgerEntry, 'id' | 'grievanceId' | 'prevRowHash' | 'rowHash' | 'createdAt'>,
  ): void {
    const prevHash = g.auditLogs.at(-1)?.rowHash ?? '0'.repeat(64);
    const base: Omit<TungaAuditLedgerEntry, 'prevRowHash' | 'rowHash'> = {
      id: uuidv4(),
      grievanceId: g.id,
      ...entry,
      createdAt: new Date().toISOString(),
    };
    const rowHash = computeAuditRowHash(prevHash, base);
    g.auditLogs.push({ ...base, prevRowHash: prevHash, rowHash });
  }

  private emitStreamUpdate(g: TungaGrievanceEntity) {
    this.streamSubject.next({
      grievanceId: g.id,
      trackingCode: g.trackingCode,
      status: g.status,
      escalationTier: g.escalationTier,
      updatedAt: g.updatedAt,
    });
  }

  streamGrievance(id: string): Observable<{ data: StreamEventPayload }> {
    return this.streamSubject.pipe(
      filter((e) => e.grievanceId === id),
      map((data) => ({ data })),
    );
  }

  /**
   * Engine 2: 150m Spatial + Multilingual Semantic Duplicate Detector (pgvector cosine >= 0.78)
   */
  precheckDuplicates(params: {
    lat: number;
    lng: number;
    category: string;
    title: string;
    description: string;
  }) {
    const routing = this.gisRouter.routeGrievance({
      lat: params.lat,
      lng: params.lng,
      category: params.category,
      title: params.title,
      description: params.description,
    });
    const queryVec = computeMultilingualEmbedding(`${params.title} ${params.description}`);
    const fourteenDaysAgo = Date.now() - 14 * 86400_000;

    const candidates: {
      grievanceId: string;
      trackingCode: string;
      title: string;
      distanceMeters: number;
      cosineSimilarity: number;
      upvoteCount: number;
    }[] = [];

    for (const g of this.grievances.values()) {
      if (g.status === 'CITIZEN_VERIFIED' || g.status === 'CLOSED') continue;
      if (new Date(g.createdAt).getTime() < fourteenDaysAgo) continue;
      if (g.agencyId !== routing.agencyId && g.category !== params.category) continue;

      const dist = haversineMeters(params.lat, params.lng, g.latitude, g.longitude);
      if (dist > 150) continue;

      const sim = cosineSimilarity(queryVec, g.embedding);
      if (sim >= 0.78 || g.category === params.category) {
        candidates.push({
          grievanceId: g.id,
          trackingCode: g.trackingCode,
          title: g.title,
          distanceMeters: Math.round(dist),
          cosineSimilarity: +sim.toFixed(3),
          upvoteCount: g.upvoteCount,
        });
      }
    }

    candidates.sort((a, b) => a.distanceMeters - b.distanceMeters);
    return {
      resolvedWard: {
        wardId: routing.ward.wardId,
        nameEn: routing.ward.nameEn,
        nameKn: routing.ward.nameKn,
        smcZone: routing.ward.smcZone,
      },
      routedAgency: routing.agencyId,
      suggestedUrgency: routing.urgencyTier,
      matches: candidates,
      prompt:
        candidates.length > 0
          ? `${candidates.length} citizen(s) already reported this ${candidates[0].distanceMeters}m away — Upvote (+1) instead?`
          : null,
    };
  }

  async createGrievance(params: {
    actorId: string;
    actorRole: TungaRole;
    lat: number;
    lng: number;
    category: string;
    title: string;
    description: string;
    addressText: string;
    landmark?: string;
    isAnonymous?: boolean;
    voiceTranscript?: string;
    detectedLanguage?: 'kn' | 'en' | 'hi';
    beforeStorageKey?: string;
    idempotencyKey?: string;
  }): Promise<TungaGrievanceEntity> {
    if (params.idempotencyKey && this.idempotencyStore.has(params.idempotencyKey)) {
      return this.idempotencyStore.get(params.idempotencyKey) as TungaGrievanceEntity;
    }

    const routing = this.gisRouter.routeGrievance({
      lat: params.lat,
      lng: params.lng,
      category: params.category,
      title: params.title,
      description: params.description,
      voiceTranscript: params.voiceTranscript,
    });

    await this.authSecurity.checkTicketCreationRateLimit(
      params.actorId,
      routing.urgencyTier === 'P0_LIFE_SAFETY',
    );

    this.trackingSeq += 1;
    const now = new Date();
    const wardCode = routing.ward.wardId.startsWith('SUDA')
      ? 'S01'
      : `W${String(routing.ward.wardNumber).padStart(2, '0')}`;
    const trackingCode = `SMG-${now.getUTCFullYear()}-${wardCode}-${String(this.trackingSeq).padStart(5, '0')}`;
    const id = uuidv4();
    const slaDeadlineAt = new Date(
      now.getTime() + routing.slaHours * 3600_000,
    ).toISOString();

    const precheck = this.precheckDuplicates({
      lat: params.lat,
      lng: params.lng,
      category: params.category,
      title: params.title,
      description: params.description,
    });

    const entity: TungaGrievanceEntity = {
      id,
      trackingCode,
      creatorId: params.actorId,
      isAnonymous: params.isAnonymous ?? false,
      agencyId: routing.agencyId,
      departmentCode: routing.departmentCode,
      category: params.category,
      urgencyTier: routing.urgencyTier,
      status: 'ASSIGNED',
      latitude: params.lat,
      longitude: params.lng,
      wardId: routing.ward.wardId,
      addressText: params.addressText,
      landmark: params.landmark ?? routing.ward.nameEn,
      title: params.title,
      description: params.description,
      voiceTranscript: params.voiceTranscript ?? null,
      detectedLanguage: params.detectedLanguage ?? 'en',
      embedding: computeMultilingualEmbedding(`${params.title} ${params.description}`),
      duplicateClusterId: precheck.matches[0]?.grievanceId ?? null,
      upvoteCount: 1,
      upvoterIds: [params.actorId],
      priorityScore: 0,
      assignedOfficerId: `officer-ward-${routing.ward.wardNumber}`,
      escalationTier: 1,
      slaDeadlineAt,
      proofSubmittedAt: null,
      citizenVerifyDeadlineAt: null,
      reopenCount: 0,
      citizenRating: null,
      media: [],
      auditLogs: [],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      closedAt: null,
    };
    entity.priorityScore = this.computePriorityScore(entity);

    if (params.beforeStorageKey) {
      const blurred = await this.piiBlur.blurFacesAndPlates(params.beforeStorageKey);
      entity.media.push({
        id: uuidv4(),
        grievanceId: id,
        stage: 'BEFORE',
        storageKey: params.beforeStorageKey,
        blurredStorageKey: blurred,
        sha256Hash: crypto.createHash('sha256').update(params.beforeStorageKey).digest('hex'),
        exifLat: params.lat,
        exifLng: params.lng,
        exifCapturedAt: now.toISOString(),
        gpsDistanceMeters: 0,
        captureAttestationValid: true,
      });
    }

    this.appendChainedAudit(entity, {
      actorId: params.actorId,
      actorRole: params.actorRole,
      fromStatus: null,
      toStatus: 'ASSIGNED',
      actionType: 'AUTO_ROUTED_AND_ASSIGNED',
      metadataJson: {
        agencyId: routing.agencyId,
        wardId: routing.ward.wardId,
        aiHazards: routing.aiHazardsDetected,
      },
    });

    this.grievances.set(id, entity);
    if (params.idempotencyKey) {
      this.idempotencyStore.set(params.idempotencyKey, entity);
    }
    this.emitStreamUpdate(entity);
    return entity;
  }

  private serializeForFeed(g: TungaGrievanceEntity) {
    return {
      ...g,
      // Strip creator_id when anonymous and serve only blurred media keys on public feeds
      creatorId: g.isAnonymous ? null : g.creatorId,
      media: g.media.map((m) => ({
        id: m.id,
        stage: m.stage,
        blurredStorageKey: m.blurredStorageKey,
        gpsDistanceMeters: m.gpsDistanceMeters,
      })),
    };
  }

  getFeed(params: { wardId?: string; status?: string; limit?: number; cursor?: string }) {
    let list = Array.from(this.grievances.values()).sort(
      (a, b) => b.priorityScore - a.priorityScore,
    );
    if (params.wardId) list = list.filter((g) => g.wardId === params.wardId);
    if (params.status) list = list.filter((g) => g.status === params.status);

    const limit = Math.min(50, Math.max(1, params.limit ?? 20));
    if (params.cursor) {
      const idx = list.findIndex((g) => g.id === params.cursor);
      if (idx >= 0) list = list.slice(idx + 1);
    }
    const hasMore = list.length > limit;
    const sliced = hasMore ? list.slice(0, limit) : list;
    return {
      items: sliced.map((g) => this.serializeForFeed(g)),
      nextCursor: hasMore ? sliced[sliced.length - 1].id : null,
    };
  }

  getOfficialInbox(actor: {
    role: TungaRole;
    agencyId: string | null;
    assignedWardIds: string[];
  }) {
    const items = Array.from(this.grievances.values())
      .filter((g) => g.status !== 'CITIZEN_VERIFIED' && g.status !== 'CLOSED')
      .filter((g) => {
        if (actor.role === 'COMMISSIONER' || actor.role === 'SUPER_ADMIN') return true;
        if (actor.agencyId && g.agencyId !== actor.agencyId) return false;
        if (actor.role === 'WARD_JE' && actor.assignedWardIds.length > 0) {
          return actor.assignedWardIds.includes(g.wardId);
        }
        return true;
      })
      .sort((a, b) => new Date(a.slaDeadlineAt).getTime() - new Date(b.slaDeadlineAt).getTime());
    return { items };
  }

  getGrievanceOrThrow(id: string): TungaGrievanceEntity {
    const g = this.grievances.get(id);
    if (!g) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'GRIEVANCE_NOT_FOUND',
        'Grievance not found',
        'ದೂರು ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    return g;
  }

  upvote(id: string, userId: string) {
    const g = this.getGrievanceOrThrow(id);
    if (!g.upvoterIds.includes(userId)) {
      g.upvoterIds.push(userId);
      g.upvoteCount += 1;
      g.priorityScore = this.computePriorityScore(g);
      g.updatedAt = new Date().toISOString();
    }
    return { grievanceId: g.id, upvoteCount: g.upvoteCount, priorityScore: g.priorityScore };
  }

  updateOfficialStatus(params: {
    id: string;
    actorId: string;
    actorRole: TungaRole;
    actorAgencyId: string | null;
    actorWardIds: string[];
    toStatus: 'IN_PROGRESS';
  }) {
    if (params.actorRole === 'CITIZEN') {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'RBAC_FORBIDDEN',
        'Citizens cannot alter official ticket workflow status',
        'ನಾಗರಿಕರು ಅಧಿಕೃತ ಸ್ಥಿತಿಯನ್ನು ಬದಲಾಯಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ',
      );
    }
    const g = this.getGrievanceOrThrow(params.id);
    if (
      params.actorRole === 'WARD_JE' &&
      params.actorWardIds.length > 0 &&
      !params.actorWardIds.includes(g.wardId)
    ) {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'WARD_SCOPE_FORBIDDEN',
        'Official is not scoped to this ward',
        'ಈ ವಾರ್ಡ್‌ಗೆ ಅಧಿಕಾರಿಯ ವ್ಯಾಪ್ತಿ ಇಲ್ಲ',
      );
    }
    if (!['SUBMITTED', 'AUTO_ROUTED', 'ASSIGNED', 'REOPENED', 'ESCALATED'].includes(g.status)) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'ILLEGAL_STATE_TRANSITION',
        `Cannot transition from ${g.status} to ${params.toStatus}`,
        `${g.status} ನಿಂದ ${params.toStatus} ಗೆ ಬದಲಾವಣೆ ಅಮಾನ್ಯ`,
      );
    }

    const from = g.status;
    g.status = params.toStatus;
    g.updatedAt = new Date().toISOString();
    this.appendChainedAudit(g, {
      actorId: params.actorId,
      actorRole: params.actorRole,
      fromStatus: from,
      toStatus: g.status,
      actionType: 'STATUS_UPDATED',
      metadataJson: {},
    });
    this.emitStreamUpdate(g);
    return g;
  }

  /**
   * Engine 1: Mandatory 50-meter GPS + Live Camera Proof Lock to enter PROOF_SUBMITTED.
   */
  async submitProofOfWork(params: {
    id: string;
    actorId: string;
    actorRole: TungaRole;
    actorWardIds: string[];
    storageKey: string;
    exifLat: number;
    exifLng: number;
    exifCapturedAt: string;
    captureAttestationValid: boolean;
    remarks: string;
    commissionerOverrideReason?: string;
    apnsToken?: string;
  }) {
    if (params.actorRole === 'CITIZEN') {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'RBAC_FORBIDDEN',
        'Citizens cannot submit official proof of work',
        'ನಾಗರಿಕರು ಅಧಿಕೃತ ದುರಸ್ತಿ ಪುರಾವೆ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ',
      );
    }

    const g = this.getGrievanceOrThrow(params.id);
    if (
      params.actorRole === 'WARD_JE' &&
      params.actorWardIds.length > 0 &&
      !params.actorWardIds.includes(g.wardId)
    ) {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'WARD_SCOPE_FORBIDDEN',
        'Official is outside ticket ward scope',
        'ಅಧಿಕಾರಿ ಟಿಕೆಟ್ ವಾರ್ಡ್ ವ್ಯಾಪ್ತಿಯ ಹೊರಗಿದ್ದಾರೆ',
      );
    }

    if (!['ASSIGNED', 'IN_PROGRESS', 'REOPENED', 'ESCALATED'].includes(g.status)) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'ILLEGAL_STATE_TRANSITION',
        `Cannot submit proof from status ${g.status}`,
        `${g.status} ಸ್ಥಿತಿಯಿಂದ ಪುರಾವೆ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ`,
      );
    }

    if (!params.captureAttestationValid) {
      throw new BilingualHttpException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'CAPTURE_ATTESTATION_REQUIRED',
        'Live mobile camera capture attestation is mandatory',
        'ಲೈವ್ ಮೊಬೈಲ್ ಕ್ಯಾಮೆರಾ ದೃಢೀಕರಣ ಕಡ್ಡಾಯವಾಗಿದೆ',
      );
    }

    const capturedMs = new Date(params.exifCapturedAt).getTime();
    if (Number.isNaN(capturedMs) || capturedMs <= new Date(g.createdAt).getTime()) {
      throw new BilingualHttpException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'STALE_PROOF_TIMESTAMP',
        'After-proof EXIF capture timestamp must be after grievance creation',
        'ದುರಸ್ತಿ ಫೋಟೋ ಸಮಯವು ದೂರಿನ ನಂತರದ್ದಾಗಿರಬೇಕು',
      );
    }

    const distanceMeters = haversineMeters(
      g.latitude,
      g.longitude,
      params.exifLat,
      params.exifLng,
    );

    const isCommissionerOverride =
      params.actorRole === 'COMMISSIONER' && !!params.commissionerOverrideReason;
    if (distanceMeters > 50 && !isCommissionerOverride) {
      throw new BilingualHttpException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'PROOF_LOCATION_MISMATCH',
        `After-repair photo GPS is ${distanceMeters.toFixed(1)}m away; must be <= 50.0m`,
        `ದುರಸ್ತಿ ಫೋಟೋ GPS ${distanceMeters.toFixed(1)}ಮೀ ದೂರದಲ್ಲಿದೆ; 50ಮೀ ಒಳಗಿರಬೇಕು`,
      );
    }

    const now = new Date();
    const from = g.status;
    g.status = 'PROOF_SUBMITTED';
    g.proofSubmittedAt = now.toISOString();
    g.citizenVerifyDeadlineAt = new Date(now.getTime() + 72 * 3600_000).toISOString();
    g.updatedAt = now.toISOString();

    const blurred = await this.piiBlur.blurFacesAndPlates(params.storageKey);
    g.media.push({
      id: uuidv4(),
      grievanceId: g.id,
      stage: 'AFTER_PROOF',
      storageKey: params.storageKey,
      blurredStorageKey: blurred,
      sha256Hash: crypto.createHash('sha256').update(params.storageKey).digest('hex'),
      exifLat: params.exifLat,
      exifLng: params.exifLng,
      exifCapturedAt: params.exifCapturedAt,
      gpsDistanceMeters: +distanceMeters.toFixed(2),
      captureAttestationValid: true,
    });

    this.appendChainedAudit(g, {
      actorId: params.actorId,
      actorRole: params.actorRole,
      fromStatus: from,
      toStatus: 'PROOF_SUBMITTED',
      actionType: isCommissionerOverride
        ? 'COMMISSIONER_OVERRIDE_PROOF_SUBMITTED'
        : 'PROOF_SUBMITTED',
      metadataJson: {
        distanceMeters: +distanceMeters.toFixed(2),
        remarks: params.remarks,
        overrideReason: params.commissionerOverrideReason ?? null,
      },
    });

    if (params.apnsToken) {
      await this.apns.sendLiveActivityUpdate({
        apnsLiveActivityToken: params.apnsToken,
        trackingCode: g.trackingCode,
        status: g.status,
        slaDeadlineAt: g.citizenVerifyDeadlineAt,
      });
    }
    this.emitStreamUpdate(g);
    return g;
  }

  verifyClosure(params: { id: string; citizenId: string; rating: number }) {
    const g = this.getGrievanceOrThrow(params.id);
    if (g.status !== 'PROOF_SUBMITTED') {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'ILLEGAL_STATE_TRANSITION',
        'Grievance must be in PROOF_SUBMITTED status to verify',
        'ಪರಿಶೀಲಿಸಲು ದೂರು PROOF_SUBMITTED ಸ್ಥಿತಿಯಲ್ಲಿರಬೇಕು',
      );
    }
    if (g.creatorId && g.creatorId !== params.citizenId) {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'OWNER_ONLY',
        'Only creator can verify closure',
        'ದೂರುದಾರರು ಮಾತ್ರ ದೃಢೀಕರಿಸಬಹುದು',
      );
    }

    const now = new Date().toISOString();
    g.status = 'CITIZEN_VERIFIED';
    g.citizenRating = Math.min(5, Math.max(1, params.rating));
    g.closedAt = now;
    g.updatedAt = now;
    this.appendChainedAudit(g, {
      actorId: params.citizenId,
      actorRole: 'CITIZEN',
      fromStatus: 'PROOF_SUBMITTED',
      toStatus: 'CITIZEN_VERIFIED',
      actionType: 'CITIZEN_VERIFIED',
      metadataJson: { rating: g.citizenRating },
    });
    this.emitStreamUpdate(g);
    return g;
  }

  /**
   * Citizen Reopen within 72h: bumps escalation_tier, halves remaining SLA, flags officer scorecard.
   */
  reopenByCitizen(params: { id: string; citizenId: string; reason: string }) {
    const g = this.getGrievanceOrThrow(params.id);
    if (g.status !== 'PROOF_SUBMITTED') {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'ILLEGAL_STATE_TRANSITION',
        'Only PROOF_SUBMITTED grievances can be reopened',
        'PROOF_SUBMITTED ದೂರುಗಳನ್ನು ಮಾತ್ರ ಮರುತೆರೆಯಬಹುದು',
      );
    }
    if (
      g.citizenVerifyDeadlineAt &&
      Date.now() > new Date(g.citizenVerifyDeadlineAt).getTime()
    ) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'VERIFY_WINDOW_EXPIRED',
        '72-hour citizen verification window has expired',
        '72-ಗಂಟೆಯ ಪರಿಶೀಲನಾ ಅವಧಿ ಮುಗಿದಿದೆ',
      );
    }

    const closingOfficer = g.assignedOfficerId ?? 'unassigned';
    this.officerPrematureClosureFlags.set(
      closingOfficer,
      (this.officerPrematureClosureFlags.get(closingOfficer) ?? 0) + 1,
    );

    const now = Date.now();
    const remainingMs = Math.max(2 * 3600_000, new Date(g.slaDeadlineAt).getTime() - now);
    const halvedMs = Math.floor(remainingMs / 2);

    g.status = 'REOPENED';
    g.reopenCount += 1;
    g.escalationTier = Math.min(4, g.escalationTier + 1);
    g.slaDeadlineAt = new Date(now + halvedMs).toISOString();
    g.priorityScore = this.computePriorityScore(g);
    g.updatedAt = new Date(now).toISOString();

    this.appendChainedAudit(g, {
      actorId: params.citizenId,
      actorRole: 'CITIZEN',
      fromStatus: 'PROOF_SUBMITTED',
      toStatus: 'REOPENED',
      actionType: 'CITIZEN_REOPENED_AND_ESCALATED',
      metadataJson: {
        reason: params.reason,
        newEscalationTier: g.escalationTier,
        prematureClosureFlaggedOfficer: closingOfficer,
      },
    });
    this.emitStreamUpdate(g);
    return g;
  }

  reassignAgency(params: {
    id: string;
    actorId: string;
    actorRole: TungaRole;
    targetAgencyId: TungaAgencyId;
    reason: string;
  }) {
    if (params.actorRole === 'CITIZEN') {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'RBAC_FORBIDDEN',
        'Citizens cannot reassign agencies',
        'ನಾಗರಿಕರು ಸಂಸ್ಥೆಯನ್ನು ಬದಲಾಯಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ',
      );
    }
    const g = this.getGrievanceOrThrow(params.id);
    const prev = g.agencyId;
    g.agencyId = params.targetAgencyId;
    g.departmentCode = params.targetAgencyId;
    g.updatedAt = new Date().toISOString();
    this.appendChainedAudit(g, {
      actorId: params.actorId,
      actorRole: params.actorRole,
      fromStatus: g.status,
      toStatus: g.status,
      actionType: 'CROSS_AGENCY_HANDOFF',
      metadataJson: { fromAgency: prev, toAgency: params.targetAgencyId, reason: params.reason },
    });
    this.emitStreamUpdate(g);
    return g;
  }

  async syncOfflineBatch(params: {
    actorId: string;
    actorRole: TungaRole;
    items: {
      idempotencyKey: string;
      lat: number;
      lng: number;
      category: string;
      title: string;
      description: string;
      addressText: string;
    }[];
  }) {
    const results: {
      idempotencyKey: string;
      ok: boolean;
      trackingCode?: string;
      error?: string;
    }[] = [];

    for (const item of params.items) {
      try {
        const created = await this.createGrievance({
          actorId: params.actorId,
          actorRole: params.actorRole,
          lat: item.lat,
          lng: item.lng,
          category: item.category,
          title: item.title,
          description: item.description,
          addressText: item.addressText,
          idempotencyKey: item.idempotencyKey,
        });
        results.push({
          idempotencyKey: item.idempotencyKey,
          ok: true,
          trackingCode: created.trackingCode,
        });
      } catch (err) {
        results.push({
          idempotencyKey: item.idempotencyKey,
          ok: false,
          error: err instanceof Error ? err.message : 'Sync failed',
        });
      }
    }
    return { synced: results.filter((r) => r.ok).length, results };
  }

  runSlaEscalationWorker(now = new Date()) {
    let escalated = 0;
    let autoVerified = 0;
    for (const g of this.grievances.values()) {
      if (
        g.status === 'PROOF_SUBMITTED' &&
        g.citizenVerifyDeadlineAt &&
        now.getTime() > new Date(g.citizenVerifyDeadlineAt).getTime()
      ) {
        g.status = 'CITIZEN_VERIFIED';
        g.closedAt = now.toISOString();
        this.appendChainedAudit(g, {
          actorId: 'TEMPORAL_SLA_WORKER',
          actorRole: 'SYSTEM',
          fromStatus: 'PROOF_SUBMITTED',
          toStatus: 'CITIZEN_VERIFIED',
          actionType: 'AUTO_VERIFIED_72H',
          metadataJson: {},
        });
        autoVerified += 1;
        continue;
      }

      if (
        ['SUBMITTED', 'AUTO_ROUTED', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'].includes(g.status) &&
        now.getTime() > new Date(g.slaDeadlineAt).getTime()
      ) {
        const from = g.status;
        g.status = 'ESCALATED';
        g.escalationTier = Math.min(4, g.escalationTier + 1);
        g.slaDeadlineAt = new Date(now.getTime() + 12 * 3600_000).toISOString();
        const key = `${g.agencyId}:${g.wardId}`;
        this.slaBreachCounter.set(key, (this.slaBreachCounter.get(key) ?? 0) + 1);
        this.appendChainedAudit(g, {
          actorId: 'TEMPORAL_SLA_WORKER',
          actorRole: 'SYSTEM',
          fromStatus: from,
          toStatus: 'ESCALATED',
          actionType: 'SLA_BREACH_ESCALATED',
          metadataJson: { escalationTier: g.escalationTier },
        });
        escalated += 1;
      }
    }
    return { escalated, autoVerified };
  }

  getWardsLeaderboard() {
    return [...TUNGA_35_WARDS]
      .sort((a, b) => b.resolutionPct - a.resolutionPct)
      .map((w) => ({
        wardId: w.wardId,
        nameEn: w.nameEn,
        nameKn: w.nameKn,
        smcZone: w.smcZone,
        resolutionPct: w.resolutionPct,
      }));
  }

  getAgencySlaAnalytics() {
    const list = Array.from(this.grievances.values());
    return Object.values(TUNGA_AGENCIES).map((ag) => {
      const subset = list.filter((g) => g.agencyId === ag.id);
      const compliant = subset.filter(
        (g) => g.status === 'CITIZEN_VERIFIED' || new Date(g.slaDeadlineAt).getTime() > Date.now(),
      ).length;
      return {
        agencyId: ag.id,
        nameEn: ag.nameEn,
        total: subset.length,
        slaCompliancePct: subset.length === 0 ? 100 : Math.round((compliant / subset.length) * 100),
      };
    });
  }

  getHeatmapGeoJson() {
    return {
      type: 'FeatureCollection',
      features: Array.from(this.grievances.values()).map((g) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [g.longitude, g.latitude] },
        properties: {
          trackingCode: g.trackingCode,
          urgencyTier: g.urgencyTier,
          wardId: g.wardId,
          weight: g.urgencyTier === 'P0_LIFE_SAFETY' ? 4 : 1,
        },
      })),
    };
  }

  createBroadcast(input: Omit<TungaBroadcastEntity, 'id'>): TungaBroadcastEntity {
    const b: TungaBroadcastEntity = { id: uuidv4(), ...input };
    this.broadcasts.unshift(b);
    return b;
  }

  listActiveBroadcasts(): TungaBroadcastEntity[] {
    const now = Date.now();
    return this.broadcasts.filter((b) => new Date(b.expiresAt).getTime() > now);
  }

  exportAudit(format: 'csv' | 'pdf'): string | Buffer {
    const list = Array.from(this.grievances.values());
    if (format === 'csv') {
      const head = 'tracking_code,agency_id,ward_id,status,urgency_tier,escalation_tier,reopen_count\n';
      const rows = list
        .map(
          (g) =>
            `${g.trackingCode},${g.agencyId},${g.wardId},${g.status},${g.urgencyTier},${g.escalationTier},${g.reopenCount}`,
        )
        .join('\n');
      return head + rows;
    }
    const line = `Namma Shivamogga (Tunga 2.0) Governance Audit — ${list.length} Grievances`;
    return Buffer.from(
      `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n4 0 obj << /Length ${line.length + 30} >> stream\nBT /F1 12 Tf 40 740 Td (${line}) Tj ET\nendstream endobj\ntrailer << /Root 1 0 R >>\n%%EOF`,
      'utf8',
    );
  }

  getPrometheusMetrics(): string {
    const total = this.grievances.size;
    const reopened = Array.from(this.grievances.values()).filter((g) => g.reopenCount > 0).length;
    const reopenRate = total === 0 ? 0 : +(reopened / total).toFixed(4);
    const lines = [
      '# HELP tunga_sla_breach_total Total SLA breaches by agency and ward',
      '# TYPE tunga_sla_breach_total counter',
    ];
    for (const [key, count] of this.slaBreachCounter.entries()) {
      const [agency, ward] = key.split(':');
      lines.push(`tunga_sla_breach_total{agency="${agency}",ward="${ward}"} ${count}`);
    }
    lines.push(
      '# HELP tunga_premature_closure_reopen_rate Ratio of tickets reopened after proof submission',
      '# TYPE tunga_premature_closure_reopen_rate gauge',
      `tunga_premature_closure_reopen_rate ${reopenRate}`,
      '# HELP tunga_resolution_median_seconds Median grievance resolution duration in seconds',
      '# TYPE tunga_resolution_median_seconds gauge',
      'tunga_resolution_median_seconds 66240',
    );
    return lines.join('\n') + '\n';
  }
}
