import { Injectable } from '@nestjs/common';
import { PriorityLevel, RoleCode, SlaCalendarMode } from '@prisma/client';

export interface SlaPolicyConfig {
  categoryId: string;
  priority: PriorityLevel;
  calendarMode: SlaCalendarMode;
  acknowledgeMinutes: number;
  resolveMinutes: number;
  maxHoldDays: number;
}

export const ESCALATION_LADDER: { level: number; role: RoleCode }[] = [
  { level: 1, role: 'engineer' },
  { level: 2, role: 'zonal_officer' },
  { level: 3, role: 'dept_head' },
  { level: 4, role: 'commissioner' },
];

/**
 * Computes SLA due_at in UTC supporting CALENDAR_HOURS or WORKING_HOURS
 * (Mon-Sat 09:00-18:00 Asia/Kolkata excluding configured municipal holidays).
 */
@Injectable()
export class SlaClockService {
  computeDueAt(params: {
    startAtUtc: Date;
    durationMinutes: number;
    mode: SlaCalendarMode;
    holidayDatesIso?: Set<string>;
  }): Date {
    if (params.mode === 'CALENDAR_HOURS') {
      return new Date(params.startAtUtc.getTime() + params.durationMinutes * 60_000);
    }

    const holidays = params.holidayDatesIso ?? new Set<string>();
    const istOffsetMs = 330 * 60_000; // Asia/Kolkata UTC+5:30
    let cursorIstMs = params.startAtUtc.getTime() + istOffsetMs;
    let remaining = params.durationMinutes;

    while (remaining > 0) {
      const d = new Date(cursorIstMs);
      const dayOfWeek = d.getUTCDay(); // 0=Sun, 1..6=Mon..Sat
      const dateStr = d.toISOString().slice(0, 10);

      if (dayOfWeek === 0 || holidays.has(dateStr)) {
        // Jump to next day 09:00 IST
        d.setUTCDate(d.getUTCDate() + 1);
        d.setUTCHours(9, 0, 0, 0);
        cursorIstMs = d.getTime();
        continue;
      }

      const minutesOfDay = d.getUTCHours() * 60 + d.getUTCMinutes();
      const workStart = 9 * 60;
      const workEnd = 18 * 60;

      if (minutesOfDay < workStart) {
        d.setUTCHours(9, 0, 0, 0);
        cursorIstMs = d.getTime();
        continue;
      }

      if (minutesOfDay >= workEnd) {
        d.setUTCDate(d.getUTCDate() + 1);
        d.setUTCHours(9, 0, 0, 0);
        cursorIstMs = d.getTime();
        continue;
      }

      const availableToday = workEnd - minutesOfDay;
      const step = Math.min(remaining, availableToday);
      cursorIstMs += step * 60_000;
      remaining -= step;
    }

    return new Date(cursorIstMs - istOffsetMs);
  }

  /**
   * Resumes SLA clock after ON_HOLD by adding paused duration to dueAt.
   */
  computeResumedDueAt(params: {
    originalDueAt: Date;
    pausedAt: Date;
    resumedAt: Date;
    maxHoldDays: number;
  }): { newDueAt: Date; holdMinutes: number; exceededMaxHold: boolean } {
    const rawHoldMs = Math.max(0, params.resumedAt.getTime() - params.pausedAt.getTime());
    const maxHoldMs = params.maxHoldDays * 86400 * 1000;
    const exceededMaxHold = rawHoldMs > maxHoldMs;
    const effectiveHoldMs = Math.min(rawHoldMs, maxHoldMs);
    return {
      newDueAt: new Date(params.originalDueAt.getTime() + effectiveHoldMs),
      holdMinutes: Math.round(rawHoldMs / 60_000),
      exceededMaxHold,
    };
  }

  getNextEscalationLevel(currentEscalatedLevels: number[]): { level: number; role: RoleCode } | null {
    for (const step of ESCALATION_LADDER) {
      if (!currentEscalatedLevels.includes(step.level)) {
        return step;
      }
    }
    return null;
  }
}
