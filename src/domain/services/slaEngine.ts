import type {
  AuditEvent,
  EscalationTier,
  GeoPoint,
  GrievanceTicket,
  MediaAttachment,
  TicketStatus,
  UserRole,
} from '../models/types';
import { haversineDistanceMeters } from './geo';

export const PROOF_MAX_DISTANCE_METERS = 50;
export const VERIFICATION_WINDOW_HOURS = 72;

export const ALLOWED_STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  SUBMITTED: ['ROUTED', 'ESCALATED'],
  ROUTED: ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'],
  ASSIGNED: ['IN_PROGRESS', 'PROOF_SUBMITTED', 'ESCALATED'],
  IN_PROGRESS: ['PROOF_SUBMITTED', 'ESCALATED'],
  PROOF_SUBMITTED: ['CITIZEN_VERIFIED', 'REOPENED', 'ESCALATED'],
  CITIZEN_VERIFIED: [],
  REOPENED: ['ASSIGNED', 'IN_PROGRESS', 'PROOF_SUBMITTED', 'ESCALATED'],
  ESCALATED: ['ASSIGNED', 'IN_PROGRESS', 'PROOF_SUBMITTED'],
};

const OFFICIAL_ROLES: ReadonlySet<string> = new Set([
  'field_worker',
  'ward_engineer',
  'department_head',
  'commissioner',
  'super_admin',
  'WARD_ENGINEER',
  'AGENCY_NODAL',
  'COMMISSIONER_ADMIN',
]);

export function getEscalationOfficerLabel(tier: EscalationTier, agencyId: string): string {
  if (tier === 1) return `Tier 1 • Ward JE / Inspector (${agencyId})`;
  if (tier === 2) return `Tier 2 • AEE / Zonal Officer (${agencyId})`;
  return `Tier 3 • SMC Commissioner / ${agencyId} MD`;
}

export function canActorPerformTransition(
  actorRole: UserRole,
  fromStatus: TicketStatus,
  toStatus: TicketStatus,
): { allowed: boolean; reason?: string } {
  if (!ALLOWED_STATUS_TRANSITIONS[fromStatus]?.includes(toStatus)) {
    return {
      allowed: false,
      reason: `Invalid state transition from ${fromStatus} to ${toStatus}.`,
    };
  }

  // RBAC: Citizens CANNOT alter status to official work stages
  if (actorRole === 'CITIZEN' || actorRole === 'citizen') {
    if (toStatus === 'CITIZEN_VERIFIED' || toStatus === 'REOPENED') {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'RBAC Denied: Citizens cannot set official ticket progression statuses.',
    };
  }

  // Officials CANNOT mark CITIZEN_VERIFIED directly (Anti-premature closure lock)
  if (OFFICIAL_ROLES.has(actorRole)) {
    if (toStatus === 'CITIZEN_VERIFIED') {
      return {
        allowed: false,
        reason: 'Anti-Premature Closure Lock: Only the citizen (or 72h expiry) can finalize CITIZEN_VERIFIED.',
      };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'Unauthorized role.' };
}

export interface ProofValidationResult {
  valid: boolean;
  distanceMeters: number;
  errors: string[];
}

/**
 * Mandatory Proof-of-Work Lock:
 * 1. At least 1 "After Repair" photo captured via live_camera (gallery blocked for officials).
 * 2. GPS check confirming photo captured within 50 meters of original grievance pin.
 * 3. Completion remarks + material/crew log.
 */
export function validateOfficialProofOfWork(params: {
  originalGeoPoint: GeoPoint;
  officialGeoPoint: GeoPoint;
  afterMedia: MediaAttachment[];
  remarks: string;
  crewLog: string;
}): ProofValidationResult {
  const errors: string[] = [];
  const distanceMeters = Math.round(
    haversineDistanceMeters(params.originalGeoPoint, params.officialGeoPoint),
  );

  if (params.afterMedia.length === 0) {
    errors.push('At least 1 After-Repair photo is mandatory.');
  }

  const hasNonLiveMedia = params.afterMedia.some(
    (m) => m.captureSource !== 'live_camera',
  );
  if (hasNonLiveMedia) {
    errors.push('Gallery uploads are blocked for officials. Capture a live camera photo.');
  }

  if (distanceMeters > PROOF_MAX_DISTANCE_METERS) {
    errors.push(
      `GPS mismatch (${distanceMeters}m away). Must be within ${PROOF_MAX_DISTANCE_METERS}m of grievance pin.`,
    );
  }

  if (params.remarks.trim().length < 8) {
    errors.push('Work completion remarks (min 8 chars) are required.');
  }

  if (params.crewLog.trim().length < 4) {
    errors.push('Material / crew deployment log is required.');
  }

  return {
    valid: errors.length === 0,
    distanceMeters,
    errors,
  };
}

export function applyOfficialProofOfWork(params: {
  ticket: GrievanceTicket;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  officialGeoPoint: GeoPoint;
  afterMedia: MediaAttachment[];
  remarks: string;
  crewLog: string;
  nowEpoch?: number;
}): { ticket?: GrievanceTicket; validation: ProofValidationResult } {
  const now = params.nowEpoch ?? Date.now();
  const rbac = canActorPerformTransition(
    params.actorRole,
    params.ticket.status,
    'PROOF_SUBMITTED',
  );
  if (!rbac.allowed) {
    return {
      validation: {
        valid: false,
        distanceMeters: 0,
        errors: [rbac.reason ?? 'Transition not allowed'],
      },
    };
  }

  const validation = validateOfficialProofOfWork({
    originalGeoPoint: params.ticket.geoPoint,
    officialGeoPoint: params.officialGeoPoint,
    afterMedia: params.afterMedia,
    remarks: params.remarks,
    crewLog: params.crewLog,
  });

  if (!validation.valid) {
    return { validation };
  }

  const auditEvent: AuditEvent = {
    eventId: `EVT-${now}-${Math.random().toString(36).slice(2, 7)}`,
    actorUid: params.actorUid,
    actorName: params.actorName,
    actorRole: params.actorRole,
    actionType: 'PROOF_SUBMITTED',
    timestampEpoch: now,
    gpsVerifiedDistanceMeters: validation.distanceMeters,
    notes: `Proof uploaded (${validation.distanceMeters}m from pin). Crew/Material: ${params.crewLog}. Remarks: ${params.remarks}`,
  };

  const updated: GrievanceTicket = {
    ...params.ticket,
    status: 'PROOF_SUBMITTED',
    mediaAfter: [...params.ticket.mediaAfter, ...params.afterMedia],
    proofSubmission: {
      afterMedia: params.afterMedia,
      gpsPoint: params.officialGeoPoint,
      distanceFromOriginalMeters: validation.distanceMeters,
      remarks: params.remarks.trim(),
      crewLog: params.crewLog.trim(),
      submittedByUid: params.actorUid,
      submittedByName: params.actorName,
      submittedAtEpoch: now,
    },
    updatedAtEpoch: now,
    verificationDeadlineEpoch: now + VERIFICATION_WINDOW_HOURS * 3600 * 1000,
    auditTimeline: [...params.ticket.auditTimeline, auditEvent],
  };

  return { ticket: updated, validation };
}

export function verifyTicketFixedByCitizen(params: {
  ticket: GrievanceTicket;
  citizenUid: string;
  citizenName: string;
  rating: number;
  feedback?: string;
  nowEpoch?: number;
}): GrievanceTicket {
  const now = params.nowEpoch ?? Date.now();
  if (params.ticket.status !== 'PROOF_SUBMITTED') {
    throw new Error('Ticket must be in PROOF_SUBMITTED state for citizen verification.');
  }
  const boundedRating = Math.min(5, Math.max(1, Math.round(params.rating)));

  const auditEvent: AuditEvent = {
    eventId: `EVT-${now}-${Math.random().toString(36).slice(2, 7)}`,
    actorUid: params.citizenUid,
    actorName: params.citizenName,
    actorRole: 'CITIZEN',
    actionType: 'CITIZEN_VERIFIED',
    timestampEpoch: now,
    notes: `Citizen confirmed fix (${boundedRating}/5★)${params.feedback ? `: ${params.feedback}` : ''}`,
  };

  return {
    ...params.ticket,
    status: 'CITIZEN_VERIFIED',
    citizenRating: boundedRating,
    citizenFeedback: params.feedback?.trim(),
    updatedAtEpoch: now,
    auditTimeline: [...params.ticket.auditTimeline, auditEvent],
  };
}

/**
 * Citizen Reopen & Escalate (72-hour window or anytime in PROOF_SUBMITTED):
 * Immutable audit entry + automatic bump to next escalation tier (1 -> 2 -> 3).
 */
export function reopenAndEscalateByCitizen(params: {
  ticket: GrievanceTicket;
  citizenUid: string;
  citizenName: string;
  reason: string;
  nowEpoch?: number;
}): GrievanceTicket {
  const now = params.nowEpoch ?? Date.now();
  if (params.ticket.status !== 'PROOF_SUBMITTED') {
    throw new Error('Only PROOF_SUBMITTED tickets can be reopened via citizen verification.');
  }
  if (
    params.ticket.verificationDeadlineEpoch &&
    now > params.ticket.verificationDeadlineEpoch
  ) {
    throw new Error('72-hour citizen verification window has expired.');
  }

  const nextTier = Math.min(3, params.ticket.escalationTier + 1) as EscalationTier;
  const nextOfficerRole = getEscalationOfficerLabel(nextTier, params.ticket.agencyId);

  const auditEvent: AuditEvent = {
    eventId: `EVT-${now}-${Math.random().toString(36).slice(2, 7)}`,
    actorUid: params.citizenUid,
    actorName: params.citizenName,
    actorRole: 'CITIZEN',
    actionType: 'REOPENED',
    timestampEpoch: now,
    notes: `Citizen rejected proof & reopened (Escalated to Tier ${nextTier}): ${params.reason.trim() || 'Issue persists'}`,
  };

  return {
    ...params.ticket,
    status: 'REOPENED',
    escalationTier: nextTier,
    assignedOfficerRole: nextOfficerRole,
    slaDeadlineEpoch: now + 24 * 3600 * 1000, // Fresh 24h escalated SLA
    updatedAtEpoch: now,
    auditTimeline: [...params.ticket.auditTimeline, auditEvent],
  };
}

/**
 * Background Auto-SLA Breach Escalation Engine:
 * - Monitors active tickets past `slaDeadlineEpoch` -> escalates tier + logs immutable SLA_BREACH_ESCALATED event.
 * - Monitors PROOF_SUBMITTED past 72h verification window -> auto-verifies.
 */
export function evaluateSlaEscalations(
  tickets: GrievanceTicket[],
  nowEpoch: number = Date.now(),
): { updatedTickets: GrievanceTicket[]; escalatedTicketIds: string[] } {
  const escalatedTicketIds: string[] = [];

  const updatedTickets = tickets.map((ticket) => {
    if (ticket.status === 'CITIZEN_VERIFIED') return ticket;

    // 72h citizen verification window expiry -> auto-close if uncontested
    if (
      ticket.status === 'PROOF_SUBMITTED' &&
      ticket.verificationDeadlineEpoch &&
      nowEpoch > ticket.verificationDeadlineEpoch
    ) {
      const autoVerifyEvent: AuditEvent = {
        eventId: `EVT-${nowEpoch}-${Math.random().toString(36).slice(2, 7)}`,
        actorUid: 'SYSTEM_SLA_WORKER',
        actorName: 'Tunga SLA Watchdog',
        actorRole: 'SYSTEM',
        actionType: 'CITIZEN_VERIFIED',
        timestampEpoch: nowEpoch,
        notes: '72-hour verification window elapsed without objection; auto-marked verified.',
      };
      return {
        ...ticket,
        status: 'CITIZEN_VERIFIED' as TicketStatus,
        citizenRating: ticket.citizenRating ?? 4,
        updatedAtEpoch: nowEpoch,
        auditTimeline: [...ticket.auditTimeline, autoVerifyEvent],
      };
    }

    // Active SLA breach check
    const activeWorkStatuses: TicketStatus[] = [
      'SUBMITTED',
      'ROUTED',
      'ASSIGNED',
      'IN_PROGRESS',
      'REOPENED',
    ];
    if (
      activeWorkStatuses.includes(ticket.status) &&
      nowEpoch > ticket.slaDeadlineEpoch
    ) {
      const nextTier = Math.min(3, ticket.escalationTier + 1) as EscalationTier;
      const alreadyEscalatedAtMax =
        ticket.status === 'ESCALATED' && ticket.escalationTier === 3;
      if (alreadyEscalatedAtMax) return ticket;

      escalatedTicketIds.push(ticket.ticketId);
      const breachEvent: AuditEvent = {
        eventId: `EVT-${nowEpoch}-${Math.random().toString(36).slice(2, 7)}`,
        actorUid: 'SYSTEM_SLA_WORKER',
        actorName: 'Tunga SLA Watchdog',
        actorRole: 'SYSTEM',
        actionType: 'SLA_BREACH_ESCALATED',
        timestampEpoch: nowEpoch,
        notes: `SLA breached; auto-escalated to Tier ${nextTier} (${getEscalationOfficerLabel(nextTier, ticket.agencyId)}).`,
      };

      return {
        ...ticket,
        status: 'ESCALATED' as TicketStatus,
        escalationTier: nextTier,
        assignedOfficerRole: getEscalationOfficerLabel(nextTier, ticket.agencyId),
        slaDeadlineEpoch: nowEpoch + 12 * 3600 * 1000,
        updatedAtEpoch: nowEpoch,
        auditTimeline: [...ticket.auditTimeline, breachEvent],
      };
    }

    return ticket;
  });

  return { updatedTickets, escalatedTicketIds };
}
