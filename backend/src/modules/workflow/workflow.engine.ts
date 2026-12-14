import { HttpStatus, Injectable } from '@nestjs/common';
import { ComplaintStatus, RoleCode } from '@prisma/client';
import { BilingualHttpException } from '@/common/errors/api-error';
import { AuthenticatedActor } from '@/modules/auth/auth.types';
import { haversineMeters } from '@/modules/geo/geo.service';

export type WorkflowAction =
  | 'ACKNOWLEDGE'
  | 'ASSIGN'
  | 'START_PROGRESS'
  | 'HOLD'
  | 'RESUME'
  | 'REJECT'
  | 'TRANSFER'
  | 'RESOLVE'
  | 'CONFIRM'
  | 'REOPEN'
  | 'AUTO_CLOSE';

const ENGINEER_OR_ABOVE: ReadonlySet<RoleCode> = new Set([
  'engineer',
  'zonal_officer',
  'dept_head',
  'commissioner',
  'super_admin',
]);

const STAFF_OPERATIONAL: ReadonlySet<RoleCode> = new Set([
  'field_worker',
  'engineer',
  'zonal_officer',
  'dept_head',
  'commissioner',
  'operator',
  'super_admin',
]);

export interface WorkflowContext {
  complaintId: string;
  currentStatus: ComplaintStatus;
  citizenId: string;
  currentAssigneeId: string | null;
  complaintLat: number;
  complaintLng: number;
  resolvedAt: Date | null;
}

export interface WorkflowTransitionInput {
  action: WorkflowAction;
  actor: AuthenticatedActor | { userId: 'SYSTEM'; roles: ['system'] };
  reason?: string;
  holdReviewAt?: Date;
  targetAssigneeId?: string;
  afterPhotoLat?: number;
  afterPhotoLng?: number;
  hasAfterPhoto?: boolean;
  hasReopenEvidence?: boolean;
  now?: Date;
}

export const ALLOWED_ACTION_TRANSITIONS: Record<
  WorkflowAction,
  { from: ComplaintStatus[]; to: ComplaintStatus }
> = {
  ACKNOWLEDGE: { from: ['SUBMITTED'], to: 'ACKNOWLEDGED' },
  ASSIGN: { from: ['SUBMITTED', 'ACKNOWLEDGED', 'ASSIGNED', 'REOPENED'], to: 'ASSIGNED' },
  START_PROGRESS: { from: ['ASSIGNED', 'REOPENED'], to: 'IN_PROGRESS' },
  HOLD: { from: ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'], to: 'ON_HOLD' },
  RESUME: { from: ['ON_HOLD'], to: 'IN_PROGRESS' },
  REJECT: { from: ['SUBMITTED', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS', 'REOPENED'], to: 'REJECTED' },
  TRANSFER: { from: ['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'REOPENED'], to: 'ASSIGNED' },
  RESOLVE: { from: ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'], to: 'RESOLVED' },
  CONFIRM: { from: ['RESOLVED'], to: 'CONFIRMED' },
  REOPEN: { from: ['RESOLVED'], to: 'REOPENED' },
  AUTO_CLOSE: { from: ['RESOLVED', 'CONFIRMED'], to: 'CLOSED' },
};

/**
 * Single authoritative workflow state machine for all complaint transitions.
 * Illegal transitions or unmet preconditions throw HTTP 409 Conflict.
 */
@Injectable()
export class WorkflowEngine {
  validateTransition(
    ctx: WorkflowContext,
    input: WorkflowTransitionInput,
  ): { toStatus: ComplaintStatus } {
    const spec = ALLOWED_ACTION_TRANSITIONS[input.action];
    if (!spec.from.includes(ctx.currentStatus)) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'ILLEGAL_STATUS_TRANSITION',
        `Illegal transition ${input.action} from status ${ctx.currentStatus}`,
        `${ctx.currentStatus} ಸ್ಥಿತಿಯಿಂದ ${input.action} ಬದಲಾವಣೆಗೆ ಅನುಮತಿ ಇಲ್ಲ`,
      );
    }

    const now = input.now ?? new Date();
    const isSystem = input.actor.userId === 'SYSTEM';
    const roles = input.actor.roles as readonly string[];
    const hasEngineerOrAbove = roles.some((r) => ENGINEER_OR_ABOVE.has(r as RoleCode));
    const hasStaff = roles.some((r) => STAFF_OPERATIONAL.has(r as RoleCode));

    switch (input.action) {
      case 'ACKNOWLEDGE':
      case 'ASSIGN':
        if (!hasStaff && !isSystem) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'ROLE_FORBIDDEN',
            'Staff role required',
            'ಅಧಿಕಾರಿ ಪಾತ್ರ ಅಗತ್ಯವಿದೆ',
          );
        }
        break;

      case 'START_PROGRESS':
        if (!hasStaff) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'ROLE_FORBIDDEN',
            'Staff role required to start work',
            'ಕೆಲಸ ಪ್ರಾರಂಭಿಸಲು ಅಧಿಕಾರಿ ಅನುಮತಿ ಅಗತ್ಯವಿದೆ',
          );
        }
        break;

      case 'REJECT':
        if (!hasEngineerOrAbove) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'ROLE_FORBIDDEN',
            'Engineer or above required to reject',
            'ತಿರಸ್ಕರಿಸಲು ಇಂಜಿನಿಯರ್ ಅಥವಾ ಮೇಲಿನ ಅಧಿಕಾರಿ ಅಗತ್ಯ',
          );
        }
        if (!input.reason || input.reason.trim().length < 5) {
          throw new BilingualHttpException(
            HttpStatus.CONFLICT,
            'REASON_REQUIRED',
            'A detailed reason is required to reject a complaint',
            'ದೂರು ತಿರಸ್ಕರಿಸಲು ಕಾರಣ ಕಡ್ಡಾಯವಾಗಿದೆ',
          );
        }
        break;

      case 'TRANSFER': {
        const isCurrentAssignee =
          ctx.currentAssigneeId !== null && ctx.currentAssigneeId === input.actor.userId;
        if (!isCurrentAssignee && !hasEngineerOrAbove) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'TRANSFER_FORBIDDEN',
            'Only current assignee or engineer+ may transfer',
            'ಪ್ರಸ್ತುತ ಅಧಿಕಾರಿ ಅಥವಾ ಹಿರಿಯ ಅಧಿಕಾರಿ ಮಾತ್ರ ವರ್ಗಾಯಿಸಬಹುದು',
          );
        }
        if (!input.targetAssigneeId || !input.reason || input.reason.trim().length < 4) {
          throw new BilingualHttpException(
            HttpStatus.CONFLICT,
            'TRANSFER_TARGET_AND_REASON_REQUIRED',
            'Target officer and reason are required to transfer',
            'ವರ್ಗಾವಣೆಗೆ ಗುರಿ ಅಧಿಕಾರಿ ಮತ್ತು ಕಾರಣ ಕಡ್ಡಾಯ',
          );
        }
        break;
      }

      case 'HOLD':
        if (!hasEngineerOrAbove) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'ROLE_FORBIDDEN',
            'Engineer or above required to place on hold',
            'ಹೋಲ್ಡ್ ಮಾಡಲು ಇಂಜಿನಿಯರ್ ಅಥವಾ ಮೇಲಿನ ಅಧಿಕಾರಿ ಅಗತ್ಯ',
          );
        }
        if (!input.reason || !input.holdReviewAt || input.holdReviewAt <= now) {
          throw new BilingualHttpException(
            HttpStatus.CONFLICT,
            'HOLD_REASON_AND_FUTURE_DATE_REQUIRED',
            'Hold requires a reason and a future review date',
            'ಹೋಲ್ಡ್ ಮಾಡಲು ಕಾರಣ ಮತ್ತು ಭವಿಷ್ಯದ ಪರಿಶೀಲನಾ ದಿನಾಂಕ ಕಡ್ಡಾಯ',
          );
        }
        break;

      case 'RESUME':
        if (!hasEngineerOrAbove) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'ROLE_FORBIDDEN',
            'Engineer or above required to resume complaint',
            'ಪುನರಾರಂಭಿಸಲು ಇಂಜಿನಿಯರ್ ಅಥವಾ ಮೇಲಿನ ಅಧಿಕಾರಿ ಅಗತ್ಯ',
          );
        }
        break;

      case 'RESOLVE': {
        if (ctx.currentAssigneeId !== input.actor.userId) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'ASSIGNEE_ONLY_RESOLVE',
            'Only the assigned officer may resolve this complaint',
            'ನಿಯೋಜಿತ ಅಧಿಕಾರಿ ಮಾತ್ರ ಈ ದೂರನ್ನು ಪರಿಹರಿಸಬಹುದು',
          );
        }
        if (
          !input.hasAfterPhoto ||
          input.afterPhotoLat === undefined ||
          input.afterPhotoLng === undefined
        ) {
          throw new BilingualHttpException(
            HttpStatus.CONFLICT,
            'AFTER_PHOTO_REQUIRED',
            'An "after" repair photo with GPS coordinates is required to resolve',
            'ಪರಿಹರಿಸಲು GPS ಸಹಿತ "ನಂತರ" ದುರಸ್ತಿ ಫೋಟೋ ಕಡ್ಡಾಯವಾಗಿದೆ',
          );
        }
        const maxDist = Number(process.env.RESOLVE_PROXIMITY_METERS ?? 100);
        const dist = haversineMeters(
          ctx.complaintLat,
          ctx.complaintLng,
          input.afterPhotoLat,
          input.afterPhotoLng,
        );
        if (dist > maxDist) {
          throw new BilingualHttpException(
            HttpStatus.CONFLICT,
            'RESOLUTION_OUTSIDE_PROXIMITY',
            `After-repair photo is ${Math.round(dist)}m away; must be within ${maxDist}m`,
            `ದುರಸ್ತಿ ಫೋಟೋ ${Math.round(dist)}ಮೀ ದೂರದಲ್ಲಿದೆ; ${maxDist}ಮೀ ಒಳಗಿರಬೇಕು`,
          );
        }
        break;
      }

      case 'CONFIRM':
        if (ctx.citizenId !== input.actor.userId) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'OWNER_ONLY_CONFIRM',
            'Only the complaint owner may confirm resolution',
            'ದೂರುದಾರರು ಮಾತ್ರ ಪರಿಹಾರವನ್ನು ದೃಢೀಕರಿಸಬಹುದು',
          );
        }
        break;

      case 'REOPEN': {
        if (ctx.citizenId !== input.actor.userId) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'OWNER_ONLY_REOPEN',
            'Only the complaint owner may reopen',
            'ದೂರುದಾರರು ಮಾತ್ರ ಮರುತೆರೆಯಬಹುದು',
          );
        }
        if (!input.hasReopenEvidence) {
          throw new BilingualHttpException(
            HttpStatus.CONFLICT,
            'REOPEN_EVIDENCE_REQUIRED',
            'Supporting evidence is required to reopen a resolved complaint',
            'ದೂರನ್ನು ಮರುತೆರೆಯಲು ಪುರಾವೆ ಕಡ್ಡಾಯವಾಗಿದೆ',
          );
        }
        const windowDays = Number(process.env.REOPEN_WINDOW_DAYS ?? 7);
        if (
          ctx.resolvedAt &&
          now.getTime() - ctx.resolvedAt.getTime() > windowDays * 86400 * 1000
        ) {
          throw new BilingualHttpException(
            HttpStatus.CONFLICT,
            'REOPEN_WINDOW_EXPIRED',
            `Reopen window of ${windowDays} days after resolution has expired`,
            `ಪರಿಹಾರದ ನಂತರ ${windowDays} ದಿನಗಳ ಮರುತೆರೆಯುವ ಅವಧಿ ಮುಗಿದಿದೆ`,
          );
        }
        break;
      }

      case 'AUTO_CLOSE':
        if (!isSystem) {
          throw new BilingualHttpException(
            HttpStatus.FORBIDDEN,
            'SYSTEM_ONLY_AUTO_CLOSE',
            'Only system worker may auto-close complaints',
            'ಸಿಸ್ಟಮ್ ಮಾತ್ರ ಸ್ವಯಂ-ಮುಚ್ಚಬಹುದು',
          );
        }
        break;
    }

    return { toStatus: spec.to };
  }
}
