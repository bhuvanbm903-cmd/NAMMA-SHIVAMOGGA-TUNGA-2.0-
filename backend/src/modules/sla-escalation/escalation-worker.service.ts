import { Injectable } from '@nestjs/common';
import { IAssignmentLookup } from '@/modules/assignment/assignment.service';
import { IComplaintsStore } from '@/modules/complaints/complaints.store';
import { WorkflowEngine } from '@/modules/workflow/workflow.engine';
import { SlaClockService } from './sla-clock.service';

@Injectable()
export class EscalationWorkerService {
  private readonly escalatedLevelsByComplaint = new Map<string, number[]>();

  constructor(
    private readonly complaintsStore: IComplaintsStore,
    private readonly slaClock: SlaClockService,
    private readonly assignmentLookup: IAssignmentLookup,
    private readonly workflow: WorkflowEngine,
  ) {}

  /**
   * Repeatable, idempotent SLA escalation sweep:
   * Escalates engineer -> zonal_officer -> dept_head -> commissioner once per level.
   */
  async runEscalationSweep(now = new Date()): Promise<{ escalatedCount: number }> {
    const overdue = await this.complaintsStore.listOverdueForEscalation(now);
    let escalatedCount = 0;

    for (const c of overdue) {
      const seen = this.escalatedLevelsByComplaint.get(c.id) ?? [];
      const next = this.slaClock.getNextEscalationLevel(seen);
      if (!next) continue;

      const target = await this.assignmentLookup.findEscalationTarget({
        departmentId: c.departmentId,
        wardId: c.wardId,
        zoneId: c.zoneId,
        targetRole: next.role,
        now,
      });

      const recorded = await this.complaintsStore.recordEscalationOnce({
        complaintId: c.id,
        level: next.level,
        targetRoleCode: next.role,
        fromOfficerId: c.currentAssigneeId,
        toOfficerId: target?.officerId ?? null,
        reason: `SLA breached (dueAt=${c.dueAt.toISOString()}); escalated to level ${next.level} (${next.role})`,
      });

      if (recorded) {
        this.escalatedLevelsByComplaint.set(c.id, [...seen, next.level]);
        escalatedCount += 1;
      }
    }

    return { escalatedCount };
  }

  /**
   * Auto-closes complaints that remained RESOLVED for > AUTO_CLOSE_DAYS (default 7 days).
   */
  async runAutoCloseSweep(now = new Date()): Promise<{ closedCount: number }> {
    const autoCloseDays = Number(process.env.AUTO_CLOSE_DAYS ?? 7);
    const cutoff = new Date(now.getTime() - autoCloseDays * 86400 * 1000);
    const candidates = await this.complaintsStore.listResolvedBeforeForAutoClose(cutoff);
    let closedCount = 0;

    for (const c of candidates) {
      const { toStatus } = this.workflow.validateTransition(
        {
          complaintId: c.id,
          currentStatus: c.status,
          citizenId: c.citizenId,
          currentAssigneeId: c.currentAssigneeId,
          complaintLat: c.latitude,
          complaintLng: c.longitude,
          resolvedAt: c.resolvedAt,
        },
        {
          action: 'AUTO_CLOSE',
          actor: { userId: 'SYSTEM', roles: ['system'] },
          now,
        },
      );

      await this.complaintsStore.applyTransitionAtomic({
        complaintId: c.id,
        expectedVersion: c.version,
        patch: { status: toStatus, closedAt: now },
        history: {
          fromStatus: c.status,
          toStatus,
          changedById: null,
          actorRole: 'system',
          reason: `Auto-closed after ${autoCloseDays} days of citizen silence`,
        },
        requestId: `sys-autoclose-${c.id}`,
        auditAction: 'COMPLAINT_AUTO_CLOSE',
        outboxEvents: [
          {
            eventType: 'complaint.closed',
            payload: { complaintId: c.id, ticketNumber: c.ticketNumber, citizenId: c.citizenId },
          },
        ],
      });
      closedCount += 1;
    }

    return { closedCount };
  }
}
