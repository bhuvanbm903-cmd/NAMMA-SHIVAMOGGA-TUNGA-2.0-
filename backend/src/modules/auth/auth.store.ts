import { Injectable } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '@/common/prisma/prisma.service';
import { ActiveScopePosting } from './auth.types';

export interface StoredUserRecord {
  id: string;
  phoneEncrypted: string;
  phoneHmac: string;
  email: string | null;
  name: string;
  preferredLang: 'kn' | 'en';
  passwordHash: string | null;
  totpSecretEncrypted: string | null;
  totpEnabled: boolean;
  dpdpConsentVersion: string | null;
  dpdpConsentedAt: Date | null;
  deletedAt: Date | null;
}

export interface StoredOtpRecord {
  id: string;
  phoneHmac: string;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
  ipAddress: string;
  createdAt: Date;
}

export interface StoredSessionRecord {
  id: string;
  userId: string;
  refreshTokenHash: string;
  tokenFamilyId: string;
  replacedById: string | null;
  revokedAt: Date | null;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
}

export abstract class IAuthStore {
  abstract countRecentOtpsByPhone(phoneHmac: string, since: Date): Promise<number>;
  abstract countRecentOtpsByIp(ipAddress: string, since: Date): Promise<number>;
  abstract createOtpRequest(data: Omit<StoredOtpRecord, 'id' | 'createdAt'>): Promise<StoredOtpRecord>;
  abstract findLatestActiveOtp(phoneHmac: string): Promise<StoredOtpRecord | null>;
  abstract incrementOtpAttempts(otpId: string): Promise<number>;
  abstract markOtpConsumed(otpId: string): Promise<void>;

  abstract findUserByPhoneHmac(phoneHmac: string): Promise<StoredUserRecord | null>;
  abstract findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  abstract findUserById(userId: string): Promise<StoredUserRecord | null>;
  abstract upsertCitizenByPhone(params: {
    phoneEncrypted: string;
    phoneHmac: string;
    name: string;
    preferredLang: 'kn' | 'en';
    dpdpConsentVersion?: string;
  }): Promise<StoredUserRecord>;
  abstract createStaffUser(params: {
    phoneEncrypted: string;
    phoneHmac: string;
    email: string;
    name: string;
    passwordHash: string;
    totpSecretEncrypted: string;
    posting: Omit<ActiveScopePosting, 'postingId'>;
  }): Promise<StoredUserRecord>;
  abstract softDeleteUser(userId: string): Promise<void>;

  abstract getActivePostings(userId: string, now?: Date): Promise<ActiveScopePosting[]>;

  abstract createSession(data: Omit<StoredSessionRecord, 'id'>): Promise<StoredSessionRecord>;
  abstract findSessionByRefreshHash(refreshTokenHash: string): Promise<StoredSessionRecord | null>;
  abstract rotateSession(oldSessionId: string, newSession: Omit<StoredSessionRecord, 'id'>): Promise<StoredSessionRecord>;
  abstract revokeTokenFamily(tokenFamilyId: string): Promise<void>;
  abstract revokeSession(sessionId: string): Promise<void>;
}

@Injectable()
export class PrismaAuthStore extends IAuthStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async countRecentOtpsByPhone(phoneHmac: string, since: Date): Promise<number> {
    return this.prisma.otpRequest.count({
      where: { phoneHmac, createdAt: { gte: since } },
    });
  }

  async countRecentOtpsByIp(ipAddress: string, since: Date): Promise<number> {
    return this.prisma.otpRequest.count({
      where: { ipAddress, createdAt: { gte: since } },
    });
  }

  async createOtpRequest(data: Omit<StoredOtpRecord, 'id' | 'createdAt'>): Promise<StoredOtpRecord> {
    return this.prisma.otpRequest.create({ data });
  }

  async findLatestActiveOtp(phoneHmac: string): Promise<StoredOtpRecord | null> {
    return this.prisma.otpRequest.findFirst({
      where: { phoneHmac, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async incrementOtpAttempts(otpId: string): Promise<number> {
    const updated = await this.prisma.otpRequest.update({
      where: { id: otpId },
      data: { attempts: { increment: 1 } },
    });
    return updated.attempts;
  }

  async markOtpConsumed(otpId: string): Promise<void> {
    await this.prisma.otpRequest.update({
      where: { id: otpId },
      data: { consumedAt: new Date() },
    });
  }

  async findUserByPhoneHmac(phoneHmac: string): Promise<StoredUserRecord | null> {
    return this.prisma.user.findFirst({
      where: { phoneHmac, deletedAt: null },
    });
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    return this.prisma.user.findFirst({
      where: { email, deletedAt: null },
    });
  }

  async findUserById(userId: string): Promise<StoredUserRecord | null> {
    return this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
    });
  }

  async upsertCitizenByPhone(params: {
    phoneEncrypted: string;
    phoneHmac: string;
    name: string;
    preferredLang: 'kn' | 'en';
    dpdpConsentVersion?: string;
  }): Promise<StoredUserRecord> {
    return this.prisma.user.upsert({
      where: { phoneHmac: params.phoneHmac },
      update: {
        preferredLang: params.preferredLang,
        ...(params.dpdpConsentVersion
          ? { dpdpConsentVersion: params.dpdpConsentVersion, dpdpConsentedAt: new Date() }
          : {}),
      },
      create: {
        phoneEncrypted: params.phoneEncrypted,
        phoneHmac: params.phoneHmac,
        name: params.name,
        preferredLang: params.preferredLang,
        dpdpConsentVersion: params.dpdpConsentVersion ?? '2023.1',
        dpdpConsentedAt: new Date(),
      },
    });
  }

  async createStaffUser(params: {
    phoneEncrypted: string;
    phoneHmac: string;
    email: string;
    name: string;
    passwordHash: string;
    totpSecretEncrypted: string;
    posting: Omit<ActiveScopePosting, 'postingId'>;
  }): Promise<StoredUserRecord> {
    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.findUniqueOrThrow({
        where: { code: params.posting.role },
      });
      const user = await tx.user.create({
        data: {
          phoneEncrypted: params.phoneEncrypted,
          phoneHmac: params.phoneHmac,
          email: params.email,
          name: params.name,
          preferredLang: 'en',
          passwordHash: params.passwordHash,
          totpSecretEncrypted: params.totpSecretEncrypted,
          totpEnabled: true,
        },
      });
      await tx.officerPosting.create({
        data: {
          officerId: user.id,
          roleId: role.id,
          departmentId: params.posting.departmentId,
          wardId: params.posting.wardId,
          zoneId: params.posting.zoneId,
          effectiveFrom: new Date(),
        },
      });
      return user;
    });
  }

  async softDeleteUser(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        deletedAt: new Date(),
        erasureRequestedAt: new Date(),
        name: 'Erased Citizen (DPDP)',
        email: null,
      },
    });
  }

  async getActivePostings(userId: string, now = new Date()): Promise<ActiveScopePosting[]> {
    const rows = await this.prisma.officerPosting.findMany({
      where: {
        officerId: userId,
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
      },
      include: { role: true },
    });
    return rows.map((r) => ({
      postingId: r.id,
      role: r.role.code,
      departmentId: r.departmentId,
      wardId: r.wardId,
      zoneId: r.zoneId,
    }));
  }

  async createSession(data: Omit<StoredSessionRecord, 'id'>): Promise<StoredSessionRecord> {
    return this.prisma.session.create({ data });
  }

  async findSessionByRefreshHash(refreshTokenHash: string): Promise<StoredSessionRecord | null> {
    return this.prisma.session.findUnique({ where: { refreshTokenHash } });
  }

  async rotateSession(
    oldSessionId: string,
    newSession: Omit<StoredSessionRecord, 'id'>,
  ): Promise<StoredSessionRecord> {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.session.create({ data: newSession });
      await tx.session.update({
        where: { id: oldSessionId },
        data: { revokedAt: new Date(), replacedById: created.id },
      });
      return created;
    });
  }

  async revokeTokenFamily(tokenFamilyId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { tokenFamilyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  }
}

@Injectable()
export class InMemoryAuthStore extends IAuthStore {
  private readonly users = new Map<string, StoredUserRecord>();
  private readonly otps: StoredOtpRecord[] = [];
  private readonly postings = new Map<string, (ActiveScopePosting & { effectiveFrom: Date; effectiveTo: Date | null })[]>();
  private readonly sessions = new Map<string, StoredSessionRecord>();

  async countRecentOtpsByPhone(phoneHmac: string, since: Date): Promise<number> {
    return this.otps.filter((o) => o.phoneHmac === phoneHmac && o.createdAt >= since).length;
  }

  async countRecentOtpsByIp(ipAddress: string, since: Date): Promise<number> {
    return this.otps.filter((o) => o.ipAddress === ipAddress && o.createdAt >= since).length;
  }

  async createOtpRequest(data: Omit<StoredOtpRecord, 'id' | 'createdAt'>): Promise<StoredOtpRecord> {
    const rec: StoredOtpRecord = { ...data, id: uuidv4(), createdAt: new Date() };
    this.otps.push(rec);
    return rec;
  }

  async findLatestActiveOtp(phoneHmac: string): Promise<StoredOtpRecord | null> {
    const matches = this.otps
      .filter((o) => o.phoneHmac === phoneHmac && o.consumedAt === null)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return matches[0] ?? null;
  }

  async incrementOtpAttempts(otpId: string): Promise<number> {
    const found = this.otps.find((o) => o.id === otpId);
    if (!found) return 0;
    found.attempts += 1;
    return found.attempts;
  }

  async markOtpConsumed(otpId: string): Promise<void> {
    const found = this.otps.find((o) => o.id === otpId);
    if (found) found.consumedAt = new Date();
  }

  async findUserByPhoneHmac(phoneHmac: string): Promise<StoredUserRecord | null> {
    for (const u of this.users.values()) {
      if (u.phoneHmac === phoneHmac && !u.deletedAt) return u;
    }
    return null;
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    for (const u of this.users.values()) {
      if (u.email === email && !u.deletedAt) return u;
    }
    return null;
  }

  async findUserById(userId: string): Promise<StoredUserRecord | null> {
    const u = this.users.get(userId);
    return u && !u.deletedAt ? u : null;
  }

  async upsertCitizenByPhone(params: {
    phoneEncrypted: string;
    phoneHmac: string;
    name: string;
    preferredLang: 'kn' | 'en';
    dpdpConsentVersion?: string;
  }): Promise<StoredUserRecord> {
    const existing = await this.findUserByPhoneHmac(params.phoneHmac);
    if (existing) {
      existing.preferredLang = params.preferredLang;
      return existing;
    }
    const created: StoredUserRecord = {
      id: uuidv4(),
      phoneEncrypted: params.phoneEncrypted,
      phoneHmac: params.phoneHmac,
      email: null,
      name: params.name,
      preferredLang: params.preferredLang,
      passwordHash: null,
      totpSecretEncrypted: null,
      totpEnabled: false,
      dpdpConsentVersion: params.dpdpConsentVersion ?? '2023.1',
      dpdpConsentedAt: new Date(),
      deletedAt: null,
    };
    this.users.set(created.id, created);
    return created;
  }

  async createStaffUser(params: {
    phoneEncrypted: string;
    phoneHmac: string;
    email: string;
    name: string;
    passwordHash: string;
    totpSecretEncrypted: string;
    posting: Omit<ActiveScopePosting, 'postingId'>;
  }): Promise<StoredUserRecord> {
    const created: StoredUserRecord = {
      id: uuidv4(),
      phoneEncrypted: params.phoneEncrypted,
      phoneHmac: params.phoneHmac,
      email: params.email,
      name: params.name,
      preferredLang: 'en',
      passwordHash: params.passwordHash,
      totpSecretEncrypted: params.totpSecretEncrypted,
      totpEnabled: true,
      dpdpConsentVersion: null,
      dpdpConsentedAt: null,
      deletedAt: null,
    };
    this.users.set(created.id, created);
    this.postings.set(created.id, [
      {
        ...params.posting,
        postingId: uuidv4(),
        effectiveFrom: new Date(Date.now() - 60_000),
        effectiveTo: null,
      },
    ]);
    return created;
  }

  async softDeleteUser(userId: string): Promise<void> {
    const u = this.users.get(userId);
    if (u) {
      u.deletedAt = new Date();
      u.name = 'Erased Citizen (DPDP)';
      u.email = null;
    }
  }

  async getActivePostings(userId: string, now = new Date()): Promise<ActiveScopePosting[]> {
    const list = this.postings.get(userId) ?? [];
    return list
      .filter((p) => p.effectiveFrom <= now && (!p.effectiveTo || p.effectiveTo > now))
      .map(({ postingId, role, departmentId, wardId, zoneId }) => ({
        postingId,
        role,
        departmentId,
        wardId,
        zoneId,
      }));
  }

  async createSession(data: Omit<StoredSessionRecord, 'id'>): Promise<StoredSessionRecord> {
    const s: StoredSessionRecord = { ...data, id: uuidv4() };
    this.sessions.set(s.id, s);
    return s;
  }

  async findSessionByRefreshHash(refreshTokenHash: string): Promise<StoredSessionRecord | null> {
    for (const s of this.sessions.values()) {
      if (s.refreshTokenHash === refreshTokenHash) return s;
    }
    return null;
  }

  async rotateSession(
    oldSessionId: string,
    newSession: Omit<StoredSessionRecord, 'id'>,
  ): Promise<StoredSessionRecord> {
    const old = this.sessions.get(oldSessionId);
    const created: StoredSessionRecord = { ...newSession, id: uuidv4() };
    this.sessions.set(created.id, created);
    if (old) {
      old.revokedAt = new Date();
      old.replacedById = created.id;
    }
    return created;
  }

  async revokeTokenFamily(tokenFamilyId: string): Promise<void> {
    for (const s of this.sessions.values()) {
      if (s.tokenFamilyId === tokenFamilyId && !s.revokedAt) {
        s.revokedAt = new Date();
      }
    }
  }

  async revokeSession(sessionId: string): Promise<void> {
    const s = this.sessions.get(sessionId);
    if (s) s.revokedAt = new Date();
  }
}

export function extractRolesFromPostings(postings: ActiveScopePosting[]): RoleCode[] {
  if (postings.length === 0) return ['citizen'];
  return Array.from(new Set(postings.map((p) => p.role)));
}
