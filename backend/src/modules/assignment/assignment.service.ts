import { Injectable } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { PrismaService } from '@/common/prisma/prisma.service';

export interface OfficerMatch {
  officerId: string;
  postingId: string;
  role: RoleCode;
}

export abstract class IAssignmentLookup {
  abstract findOfficerForRouting(params: {
    departmentId: string;
    wardId: string;
    zoneId: string;
    now?: Date;
  }): Promise<OfficerMatch | null>;

  abstract findEscalationTarget(params: {
    departmentId: string;
    wardId: string;
    zoneId: string;
    targetRole: RoleCode;
    now?: Date;
  }): Promise<OfficerMatch | null>;
}

@Injectable()
export class PrismaAssignmentLookup extends IAssignmentLookup {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findOfficerForRouting(params: {
    departmentId: string;
    wardId: string;
    zoneId: string;
    now?: Date;
  }): Promise<OfficerMatch | null> {
    const now = params.now ?? new Date();
    const wardEngineer = await this.prisma.officerPosting.findFirst({
      where: {
        departmentId: params.departmentId,
        wardId: params.wardId,
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        role: { code: { in: ['engineer', 'field_worker'] } },
      },
      include: { role: true },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (wardEngineer) {
      return {
        officerId: wardEngineer.officerId,
        postingId: wardEngineer.id,
        role: wardEngineer.role.code,
      };
    }
    return null;
  }

  async findEscalationTarget(params: {
    departmentId: string;
    wardId: string;
    zoneId: string;
    targetRole: RoleCode;
    now?: Date;
  }): Promise<OfficerMatch | null> {
    const now = params.now ?? new Date();
    const posting = await this.prisma.officerPosting.findFirst({
      where: {
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        role: { code: params.targetRole },
        ...(params.targetRole === 'engineer'
          ? { departmentId: params.departmentId, wardId: params.wardId }
          : params.targetRole === 'zonal_officer'
            ? { departmentId: params.departmentId, zoneId: params.zoneId }
            : params.targetRole === 'dept_head'
              ? { departmentId: params.departmentId }
              : {}),
      },
      include: { role: true },
    });
    if (!posting) return null;
    return {
      officerId: posting.officerId,
      postingId: posting.id,
      role: posting.role.code,
    };
  }
}

export interface InMemoryPostingEntry {
  postingId: string;
  officerId: string;
  role: RoleCode;
  departmentId: string;
  wardId: string | null;
  zoneId: string | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

@Injectable()
export class InMemoryAssignmentLookup extends IAssignmentLookup {
  public readonly postings: InMemoryPostingEntry[] = [];

  registerPosting(entry: InMemoryPostingEntry): void {
    this.postings.push(entry);
  }

  async findOfficerForRouting(params: {
    departmentId: string;
    wardId: string;
    zoneId: string;
    now?: Date;
  }): Promise<OfficerMatch | null> {
    const now = params.now ?? new Date();
    const candidates = this.postings.filter(
      (p) =>
        p.departmentId === params.departmentId &&
        p.wardId === params.wardId &&
        (p.role === 'engineer' || p.role === 'field_worker') &&
        p.effectiveFrom <= now &&
        (!p.effectiveTo || p.effectiveTo > now),
    );
    const chosen =
      candidates.find((c) => c.role === 'engineer') ?? candidates[0] ?? null;
    if (!chosen) return null;
    return {
      officerId: chosen.officerId,
      postingId: chosen.postingId,
      role: chosen.role,
    };
  }

  async findEscalationTarget(params: {
    departmentId: string;
    wardId: string;
    zoneId: string;
    targetRole: RoleCode;
    now?: Date;
  }): Promise<OfficerMatch | null> {
    const now = params.now ?? new Date();
    const chosen = this.postings.find((p) => {
      if (p.role !== params.targetRole) return false;
      if (p.effectiveFrom > now || (p.effectiveTo && p.effectiveTo <= now)) return false;
      if (params.targetRole === 'engineer') {
        return p.departmentId === params.departmentId && p.wardId === params.wardId;
      }
      if (params.targetRole === 'zonal_officer') {
        return p.departmentId === params.departmentId && p.zoneId === params.zoneId;
      }
      if (params.targetRole === 'dept_head') {
        return p.departmentId === params.departmentId;
      }
      return true;
    });
    if (!chosen) return null;
    return {
      officerId: chosen.officerId,
      postingId: chosen.postingId,
      role: chosen.role,
    };
  }
}
