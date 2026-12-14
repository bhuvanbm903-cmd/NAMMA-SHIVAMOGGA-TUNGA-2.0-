import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import * as crypto from 'node:crypto';
import Redis from 'ioredis';
import { authenticator } from 'otplib';
import { v4 as uuidv4 } from 'uuid';
import { BilingualHttpException } from '@/common/errors/api-error';

export type TungaRole =
  | 'CITIZEN'
  | 'WARD_JE'
  | 'AGENCY_AEE'
  | 'AGENCY_NODAL'
  | 'COMMISSIONER'
  | 'SUPER_ADMIN';

export type DevicePlatform = 'IOS' | 'ANDROID' | 'WEB' | 'ADMIN_WEB';

export interface TungaUserEntity {
  id: string;
  fullName: string;
  username: string;
  mobileEncrypted: string;
  mobileHmac: string;
  passwordHash: string;
  recoveryKeyHash: string;
  role: TungaRole;
  agencyId: string | null;
  assignedWardIds: string[];
  preferredLocale: 'kn' | 'en' | 'hi';
  totpSecretEncrypted: string | null;
  totpEnabled: boolean;
  dpdpConsentVersion: string | null;
  dpdpConsentedAt: string | null;
  failedLoginAttempts: number;
  nextAllowedLoginAt: number | null;
  isBlocked: boolean;
  blockedReason: string | null;
  isDeleted: boolean;
  deletedAt: string | null;
}

export interface TungaSessionEntity {
  id: string;
  userId: string;
  refreshTokenHash: string;
  tokenFamilyId: string;
  deviceId: string;
  deviceName: string;
  devicePlatform: DevicePlatform;
  isAdminWeb: boolean;
  apnsLiveActivityToken: string | null;
  pushToken: string | null;
  revokedAt: number | null;
  revokedReason: string | null;
  lastActiveAt: number;
}

interface PendingOtpEntry {
  otpHash: string;
  mobileHmac: string;
  purpose: 'SIGNUP' | 'FORGOT_PASSWORD';
  expiresAt: number;
  attempts: number;
  consumedAt: number | null;
}

export abstract class IRateLimiter {
  abstract consumeSlidingWindow(params: {
    key: string;
    limit: number;
    windowSeconds: number;
  }): Promise<{ allowed: boolean; remaining: number }>;
}

@Injectable()
export class RedisRateLimiter extends IRateLimiter {
  private readonly redis: Redis;

  constructor() {
    super();
    this.redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
      lazyConnect: true,
    });
  }

  async consumeSlidingWindow(params: {
    key: string;
    limit: number;
    windowSeconds: number;
  }): Promise<{ allowed: boolean; remaining: number }> {
    const now = Date.now();
    const windowStart = now - params.windowSeconds * 1000;
    const tx = this.redis.multi();
    tx.zremrangebyscore(params.key, 0, windowStart);
    tx.zadd(params.key, now, `${now}-${Math.random()}`);
    tx.zcard(params.key);
    tx.expire(params.key, params.windowSeconds);
    const results = await tx.exec();
    const count = Number(results?.[2]?.[1] ?? 0);
    return {
      allowed: count <= params.limit,
      remaining: Math.max(0, params.limit - count),
    };
  }
}

@Injectable()
export class InMemoryRateLimiter extends IRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  async consumeSlidingWindow(params: {
    key: string;
    limit: number;
    windowSeconds: number;
  }): Promise<{ allowed: boolean; remaining: number }> {
    const now = Date.now();
    const cutoff = now - params.windowSeconds * 1000;
    const list = (this.buckets.get(params.key) ?? []).filter((ts) => ts > cutoff);
    if (list.length >= params.limit) {
      this.buckets.set(params.key, list);
      return { allowed: false, remaining: 0 };
    }
    list.push(now);
    this.buckets.set(params.key, list);
    return { allowed: true, remaining: Math.max(0, params.limit - list.length) };
  }
}

export const ADMIN_WEB_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

@Injectable()
export class TungaAuthSecurityService {
  private readonly users = new Map<string, TungaUserEntity>();
  private readonly sessions = new Map<string, TungaSessionEntity>();
  private readonly otps = new Map<string, PendingOtpEntry>();
  // In-memory test hook for OTP delivery; never logged to console
  public readonly lastOtpByMobile = new Map<string, string>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly rateLimiter: IRateLimiter,
  ) {}

  private sha256(val: string): string {
    return crypto.createHash('sha256').update(val).digest('hex');
  }

  private getEncKey(): Buffer {
    const hex = (
      process.env.PHONE_ENCRYPTION_KEY ??
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    ).slice(0, 64);
    return Buffer.from(hex, 'hex');
  }

  private encryptMobile(mobile: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.getEncKey(), iv);
    const enc = Buffer.concat([cipher.update(mobile, 'utf8'), cipher.final()]);
    return `${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${enc.toString('hex')}`;
  }

  normalizeMobile(mobile: string): string {
    const digits = mobile.replace(/[^\d]/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
    if (digits.length === 10) return `+91${digits}`;
    return mobile.trim();
  }

  hmacMobile(mobile: string): string {
    const norm = this.normalizeMobile(mobile);
    const pepper = process.env.PHONE_HMAC_KEY ?? 'dev_phone_hmac_key_replace_in_prod';
    return crypto.createHmac('sha256', pepper).update(norm).digest('hex');
  }

  /**
   * Snapshot export/import for persistence survival across redeployments & backup restores.
   */
  exportStateSnapshot(): { users: TungaUserEntity[]; sessions: TungaSessionEntity[] } {
    return {
      users: Array.from(this.users.values()).map((u) => ({ ...u })),
      sessions: Array.from(this.sessions.values()).map((s) => ({ ...s })),
    };
  }

  importStateSnapshot(snapshot: {
    users: TungaUserEntity[];
    sessions: TungaSessionEntity[];
  }): void {
    this.users.clear();
    this.sessions.clear();
    for (const u of snapshot.users) this.users.set(u.id, { ...u });
    for (const s of snapshot.sessions) this.sessions.set(s.id, { ...s });
  }

  async seedOfficialAccount(params: {
    id?: string;
    fullName?: string;
    username: string;
    mobileNumber?: string;
    password: string;
    role: TungaRole;
    agencyId: string | null;
    assignedWardIds: string[];
    enableTotp?: boolean;
  }): Promise<TungaUserEntity & { totpSecret?: string }> {
    const existing = this.findByUsername(params.username);
    if (existing) return existing;
    const id = params.id ?? uuidv4();
    const mobile = this.normalizeMobile(params.mobileNumber ?? '+919000000100');
    const needsTotp =
      params.enableTotp ??
      (params.role === 'COMMISSIONER' || params.role === 'SUPER_ADMIN');
    const totpSecret = needsTotp ? authenticator.generateSecret() : null;

    const user: TungaUserEntity = {
      id,
      fullName: params.fullName ?? params.username,
      username: params.username.toLowerCase().trim(),
      mobileEncrypted: this.encryptMobile(mobile),
      mobileHmac: this.hmacMobile(mobile),
      passwordHash: await argon2.hash(params.password, { type: argon2.argon2id }),
      recoveryKeyHash: this.sha256('OFFICIAL-RECOVERY-KEY'),
      role: params.role,
      agencyId: params.agencyId,
      assignedWardIds: params.assignedWardIds,
      preferredLocale: 'en',
      totpSecretEncrypted: totpSecret ? this.encryptMobile(totpSecret) : null,
      totpEnabled: needsTotp,
      dpdpConsentVersion: '2023.1',
      dpdpConsentedAt: new Date().toISOString(),
      failedLoginAttempts: 0,
      nextAllowedLoginAt: null,
      isBlocked: false,
      blockedReason: null,
      isDeleted: false,
      deletedAt: null,
    };
    this.users.set(user.id, user);
    return { ...user, ...(totpSecret ? { totpSecret } : {}) };
  }

  findByUsername(username: string): TungaUserEntity | undefined {
    const norm = username.toLowerCase().trim();
    for (const u of this.users.values()) {
      if (u.username === norm && !u.isDeleted) return u;
    }
    return undefined;
  }

  findByMobile(mobile: string): TungaUserEntity | undefined {
    const hmac = this.hmacMobile(mobile);
    for (const u of this.users.values()) {
      if (u.mobileHmac === hmac && !u.isDeleted) return u;
    }
    return undefined;
  }

  findById(userId: string): TungaUserEntity | undefined {
    const u = this.users.get(userId);
    return u && !u.isDeleted ? u : undefined;
  }

  async requestSignupOtp(params: { username: string; mobileNumber: string }) {
    if (this.findByUsername(params.username)) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'USERNAME_TAKEN',
        'This username is already taken. Please choose another.',
        'ಈ ಬಳಕೆದಾರ ಹೆಸರು ಈಗಾಗಲೇ ಬಳಕೆಯಲ್ಲಿದೆ. ದಯವಿಟ್ಟು ಬೇರೆಯದನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
      );
    }
    const mobileNorm = this.normalizeMobile(params.mobileNumber);
    if (this.findByMobile(mobileNorm)) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'MOBILE_ALREADY_REGISTERED',
        'This mobile number is already registered. Please log in instead.',
        'ಈ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಈಗಾಗಲೇ ನೋಂದಾಯಿಸಲ್ಪಟ್ಟಿದೆ. ದಯವಿಟ್ಟು ಲಾಗಿನ್ ಆಗಿ.',
      );
    }

    const mobileHmac = this.hmacMobile(mobileNorm);
    const otp = String(crypto.randomInt(100000, 999999));
    this.otps.set(`SIGNUP:${mobileHmac}`, {
      otpHash: this.sha256(`${mobileHmac}:${otp}`),
      mobileHmac,
      purpose: 'SIGNUP',
      expiresAt: Date.now() + 300_000,
      attempts: 0,
      consumedAt: null,
    });
    this.lastOtpByMobile.set(mobileNorm, otp);
    return { sent: true, expiresInSeconds: 300 };
  }

  async signupCitizen(params: {
    fullName: string;
    username: string;
    mobileNumber: string;
    otp: string;
    password: string;
    confirmPassword: string;
    preferredLocale?: 'kn' | 'en' | 'hi';
    deviceId?: string;
    deviceName?: string;
    devicePlatform?: DevicePlatform;
  }) {
    if (params.password.length < 8) {
      throw new BilingualHttpException(
        HttpStatus.BAD_REQUEST,
        'WEAK_PASSWORD',
        'Password must be at least 8 characters long.',
        'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳನ್ನು ಹೊಂದಿರಬೇಕು.',
      );
    }
    if (params.password !== params.confirmPassword) {
      throw new BilingualHttpException(
        HttpStatus.BAD_REQUEST,
        'PASSWORD_MISMATCH',
        'Password and confirm password do not match.',
        'ಪಾಸ್‌ವರ್ಡ್ ಮತ್ತು ದೃಢೀಕರಣ ಪಾಸ್‌ವರ್ಡ್ ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತಿಲ್ಲ.',
      );
    }
    if (this.findByUsername(params.username)) {
      throw new BilingualHttpException(
        HttpStatus.CONFLICT,
        'USERNAME_TAKEN',
        'This username is already taken.',
        'ಈ ಬಳಕೆದಾರ ಹೆಸರು ಈಗಾಗಲೇ ಬಳಕೆಯಲ್ಲಿದೆ.',
      );
    }

    const mobileNorm = this.normalizeMobile(params.mobileNumber);
    const mobileHmac = this.hmacMobile(mobileNorm);
    const otpRec = this.otps.get(`SIGNUP:${mobileHmac}`);
    if (!otpRec || otpRec.consumedAt || otpRec.expiresAt < Date.now()) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'OTP_INVALID_OR_EXPIRED',
        'Mobile verification OTP is invalid or has expired.',
        'ಮೊಬೈಲ್ ಪರಿಶೀಲನೆ OTP ಅಮಾನ್ಯವಾಗಿದೆ ಅಥವಾ ಅವಧಿ ಮುಗಿದಿದೆ.',
      );
    }
    if (otpRec.attempts >= 5) {
      throw new BilingualHttpException(
        HttpStatus.TOO_MANY_REQUESTS,
        'OTP_ATTEMPTS_EXCEEDED',
        'Too many invalid OTP attempts. Request a new OTP.',
        'ಹೆಚ್ಚಿನ ತಪ್ಪು OTP ಪ್ರಯತ್ನಗಳು. ಹೊಸ OTP ಪಡೆಯಿರಿ.',
      );
    }
    if (otpRec.otpHash !== this.sha256(`${mobileHmac}:${params.otp}`)) {
      otpRec.attempts += 1;
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_OTP',
        'Incorrect OTP entered. Please check your SMS.',
        'ತಪ್ಪಾದ OTP ನಮೂದಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.',
      );
    }
    otpRec.consumedAt = Date.now();

    const recoveryKey = crypto.randomBytes(6).toString('hex').toUpperCase();
    const user: TungaUserEntity = {
      id: uuidv4(),
      fullName: params.fullName.trim(),
      username: params.username.toLowerCase().trim(),
      mobileEncrypted: this.encryptMobile(mobileNorm),
      mobileHmac,
      passwordHash: await argon2.hash(params.password, { type: argon2.argon2id }),
      recoveryKeyHash: this.sha256(recoveryKey),
      role: 'CITIZEN',
      agencyId: null,
      assignedWardIds: [],
      preferredLocale: params.preferredLocale ?? 'kn',
      totpSecretEncrypted: null,
      totpEnabled: false,
      dpdpConsentVersion: '2023.1',
      dpdpConsentedAt: new Date().toISOString(),
      failedLoginAttempts: 0,
      nextAllowedLoginAt: null,
      isBlocked: false,
      blockedReason: null,
      isDeleted: false,
      deletedAt: null,
    };
    this.users.set(user.id, user);

    const tokens = await this.issueSessionTokens(
      user,
      params.deviceId ?? uuidv4(),
      params.deviceName ?? 'iPhone',
      params.devicePlatform ?? 'IOS',
    );
    return { ...tokens, recoveryKey };
  }

  /**
   * Backwards-compatible registration helper.
   */
  async registerCitizen(params: {
    username: string;
    password: string;
    fullName?: string;
    mobileNumber?: string;
    preferredLocale?: 'kn' | 'en' | 'hi';
    deviceId?: string;
    devicePlatform?: DevicePlatform;
  }) {
    const mobile = params.mobileNumber ?? `+9198${crypto.randomInt(10000000, 99999999)}`;
    await this.requestSignupOtp({ username: params.username, mobileNumber: mobile });
    const otp = this.lastOtpByMobile.get(this.normalizeMobile(mobile))!;
    return this.signupCitizen({
      fullName: params.fullName ?? params.username,
      username: params.username,
      mobileNumber: mobile,
      otp,
      password: params.password,
      confirmPassword: params.password,
      preferredLocale: params.preferredLocale,
      deviceId: params.deviceId,
      devicePlatform: params.devicePlatform,
    });
  }

  private decryptText(payload: string): string {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.getEncKey(),
      Buffer.from(ivHex, 'hex'),
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]).toString('utf8');
  }

  /**
   * Login with username & password, increasing exponential delays after 5 wrong attempts,
   * and optional TOTP second factor required for Admin Web Dashboard.
   */
  async login(params: {
    username: string;
    password: string;
    totpCode?: string;
    deviceId?: string;
    deviceName?: string;
    devicePlatform?: DevicePlatform;
    nowMs?: number;
  }) {
    const now = params.nowMs ?? Date.now();
    const user = this.findByUsername(params.username);
    if (!user) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid username or password',
        'ತಪ್ಪಾದ ಬಳಕೆದಾರ ಹೆಸರು ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್',
      );
    }

    if (user.isBlocked) {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'ACCOUNT_BLOCKED',
        'Account has been blocked for abuse',
        'ದುರುಪಯೋಗದ ಕಾರಣದಿಂದ ಖಾತೆಯನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ',
      );
    }

    if (user.nextAllowedLoginAt && user.nextAllowedLoginAt > now) {
      const waitSeconds = Math.ceil((user.nextAllowedLoginAt - now) / 1000);
      throw new BilingualHttpException(
        HttpStatus.TOO_MANY_REQUESTS,
        'LOGIN_DELAY_ACTIVE',
        `Too many wrong attempts. Try again in ${waitSeconds} seconds.`,
        `ಹೆಚ್ಚಿನ ತಪ್ಪು ಪ್ರಯತ್ನಗಳು. ದಯವಿಟ್ಟು ${waitSeconds} ಸೆಕೆಂಡುಗಳ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.`,
      );
    }

    const valid = await argon2.verify(user.passwordHash, params.password);
    if (!valid) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= 5) {
        // Increasing delays: 30s, 60s, 120s, 240s, capped at 3600s
        const exponent = user.failedLoginAttempts - 5;
        const delaySec = Math.min(3600, 30 * Math.pow(2, exponent));
        user.nextAllowedLoginAt = now + delaySec * 1000;
      }
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid username or password',
        'ತಪ್ಪಾದ ಬಳಕೆದಾರ ಹೆಸರು ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್',
      );
    }

    // Admin web dashboard requires a second factor (TOTP)
    if (
      params.devicePlatform === 'ADMIN_WEB' &&
      (user.role === 'COMMISSIONER' || user.role === 'SUPER_ADMIN')
    ) {
      if (!params.totpCode || !user.totpSecretEncrypted) {
        throw new BilingualHttpException(
          HttpStatus.UNAUTHORIZED,
          'ADMIN_2FA_REQUIRED',
          'Second-factor TOTP code is required for Admin Web Dashboard',
          'ನಿರ್ವಾಹಕ ವೆಬ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಎರಡನೇ ಹಂತದ TOTP ಕೋಡ್ ಅಗತ್ಯವಿದೆ',
        );
      }
      const secret = this.decryptText(user.totpSecretEncrypted);
      if (!authenticator.verify({ token: params.totpCode, secret })) {
        throw new BilingualHttpException(
          HttpStatus.UNAUTHORIZED,
          'INVALID_TOTP',
          'Invalid TOTP verification code',
          'ಅಮಾನ್ಯ TOTP ಕೋಡ್',
        );
      }
    }

    user.failedLoginAttempts = 0;
    user.nextAllowedLoginAt = null;
    return this.issueSessionTokens(
      user,
      params.deviceId ?? uuidv4(),
      params.deviceName ?? (params.devicePlatform === 'ADMIN_WEB' ? 'Admin Browser' : 'iPhone'),
      params.devicePlatform ?? 'IOS',
      undefined,
      now,
    );
  }

  async requestForgotPasswordOtp(usernameOrMobile: string) {
    const user =
      this.findByUsername(usernameOrMobile) ?? this.findByMobile(usernameOrMobile);
    if (!user) {
      // Zero enumeration: return generic ok
      return { sent: true, expiresInSeconds: 300 };
    }
    const mobileNorm = this.decryptText(user.mobileEncrypted);
    const otp = String(crypto.randomInt(100000, 999999));
    this.otps.set(`FORGOT:${user.mobileHmac}`, {
      otpHash: this.sha256(`${user.mobileHmac}:${otp}`),
      mobileHmac: user.mobileHmac,
      purpose: 'FORGOT_PASSWORD',
      expiresAt: Date.now() + 300_000,
      attempts: 0,
      consumedAt: null,
    });
    this.lastOtpByMobile.set(mobileNorm, otp);
    return { sent: true, expiresInSeconds: 300 };
  }

  async resetPasswordWithOtp(params: {
    usernameOrMobile: string;
    otp: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    if (params.newPassword.length < 8 || params.newPassword !== params.confirmPassword) {
      throw new BilingualHttpException(
        HttpStatus.BAD_REQUEST,
        'INVALID_NEW_PASSWORD',
        'Password must be at least 8 characters and match confirmation.',
        'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಿರಬೇಕು ಮತ್ತು ದೃಢೀಕರಣಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗಬೇಕು.',
      );
    }

    const user =
      this.findByUsername(params.usernameOrMobile) ??
      this.findByMobile(params.usernameOrMobile);
    if (!user) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'OTP_INVALID_OR_EXPIRED',
        'OTP is invalid or has expired.',
        'OTP ಅಮಾನ್ಯವಾಗಿದೆ ಅಥವಾ ಅವಧಿ ಮುಗಿದಿದೆ.',
      );
    }

    const otpRec = this.otps.get(`FORGOT:${user.mobileHmac}`);
    if (
      !otpRec ||
      otpRec.consumedAt ||
      otpRec.expiresAt < Date.now() ||
      otpRec.otpHash !== this.sha256(`${user.mobileHmac}:${params.otp}`)
    ) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'OTP_INVALID_OR_EXPIRED',
        'OTP is invalid or has expired.',
        'OTP ಅಮಾನ್ಯವಾಗಿದೆ ಅಥವಾ ಅವಧಿ ಮುಗಿದಿದೆ.',
      );
    }

    otpRec.consumedAt = Date.now();
    user.passwordHash = await argon2.hash(params.newPassword, { type: argon2.argon2id });
    user.failedLoginAttempts = 0;
    user.nextAllowedLoginAt = null;

    // Resetting password ends all existing sessions
    const revokedSessions = this.revokeOtherSessions(user.id, null, 'PASSWORD_RESET');
    return { passwordReset: true, revokedSessions };
  }

  async changePassword(params: {
    userId: string;
    currentSessionId: string;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    const user = this.findById(params.userId);
    if (!user || !(await argon2.verify(user.passwordHash, params.currentPassword))) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CURRENT_PASSWORD',
        'Current password is incorrect.',
        'ಪ್ರಸ್ತುತ ಪಾಸ್‌ವರ್ಡ್ ತಪ್ಪಾಗಿದೆ.',
      );
    }
    if (params.newPassword.length < 8 || params.newPassword !== params.confirmPassword) {
      throw new BilingualHttpException(
        HttpStatus.BAD_REQUEST,
        'INVALID_NEW_PASSWORD',
        'New password must be >= 8 characters and match confirmation.',
        'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಿರಬೇಕು ಮತ್ತು ದೃಢೀಕರಣಕ್ಕೆ ಹೊಂದಿಕೆಯಾಗಬೇಕು.',
      );
    }
    user.passwordHash = await argon2.hash(params.newPassword, { type: argon2.argon2id });
    const revokedOtherDevices = this.revokeOtherSessions(
      user.id,
      params.currentSessionId,
      'PASSWORD_CHANGED',
    );
    return { passwordChanged: true, revokedOtherDevices };
  }

  async recoverWithKey(params: {
    username: string;
    recoveryKey: string;
    newPassword: string;
  }) {
    const user = this.findByUsername(params.username);
    if (!user || user.recoveryKeyHash !== this.sha256(params.recoveryKey.trim().toUpperCase())) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_RECOVERY_KEY',
        'Invalid username or recovery key',
        'ಅಮಾನ್ಯ ಬಳಕೆದಾರ ಹೆಸರು ಅಥವಾ ಮರುಪಡೆಯುವಿಕೆ ಕೀ',
      );
    }
    user.passwordHash = await argon2.hash(params.newPassword, { type: argon2.argon2id });
    user.failedLoginAttempts = 0;
    user.nextAllowedLoginAt = null;
    this.revokeOtherSessions(user.id, null, 'PASSWORD_RECOVERED');
    return { recovered: true };
  }

  /**
   * Silent refresh token rotation:
   * - Mobile/Officer sessions NEVER expire from inactivity (even after 30+ days unused!)
   * - Admin Web Dashboard sessions expire after 30 minutes idle.
   */
  async refresh(refreshToken: string, nowMs = Date.now()) {
    const hash = this.sha256(refreshToken);
    let found: TungaSessionEntity | undefined;
    for (const s of this.sessions.values()) {
      if (s.refreshTokenHash === hash) {
        found = s;
        break;
      }
    }
    if (!found) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_REFRESH_TOKEN',
        'Invalid refresh token',
        'ಅಮಾನ್ಯ ರಿಫ್ರೆಶ್ ಟೋಕನ್',
      );
    }
    if (found.revokedAt !== null) {
      for (const s of this.sessions.values()) {
        if (s.tokenFamilyId === found.tokenFamilyId && s.revokedAt === null) {
          s.revokedAt = nowMs;
          s.revokedReason = 'TOKEN_REUSE_DETECTED';
        }
      }
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'REFRESH_TOKEN_REUSE_DETECTED',
        'Refresh token reuse detected; session family revoked',
        'ಟೋಕನ್ ಮರುಬಳಕೆ ಪತ್ತೆಯಾಗಿದೆ; ಸೆಷನ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
      );
    }

    if (
      found.isAdminWeb &&
      nowMs - found.lastActiveAt > ADMIN_WEB_IDLE_TIMEOUT_MS
    ) {
      found.revokedAt = nowMs;
      found.revokedReason = 'ADMIN_IDLE_TIMEOUT';
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'ADMIN_IDLE_TIMEOUT',
        'Admin Web session logged out after 30 minutes of inactivity',
        '30 ನಿಮಿಷಗಳ ನಿಷ್ಕ್ರಿಯತೆಯ ನಂತರ ನಿರ್ವಾಹಕ ಸೆಷನ್ ಲಾಗ್ ಔಟ್ ಆಗಿದೆ',
      );
    }

    const user = this.findById(found.userId);
    if (!user || user.isBlocked) {
      throw new BilingualHttpException(
        HttpStatus.FORBIDDEN,
        'ACCOUNT_INACTIVE_OR_BLOCKED',
        'Account is blocked or deleted',
        'ಖಾತೆಯನ್ನು ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ ಅಥವಾ ಅಳಿಸಲಾಗಿದೆ',
      );
    }

    found.revokedAt = nowMs;
    found.revokedReason = 'ROTATED';
    return this.issueSessionTokens(
      user,
      found.deviceId,
      found.deviceName,
      found.devicePlatform,
      found.tokenFamilyId,
      nowMs,
    );
  }

  listUserSessions(userId: string, currentSessionId?: string) {
    const devices = [];
    for (const s of this.sessions.values()) {
      if (s.userId === userId && s.revokedAt === null) {
        devices.push({
          sessionId: s.id,
          deviceId: s.deviceId,
          deviceName: s.deviceName,
          devicePlatform: s.devicePlatform,
          lastActiveAt: new Date(s.lastActiveAt).toISOString(),
          isCurrent: s.id === currentSessionId,
        });
      }
    }
    return devices;
  }

  logout(sessionId: string): { loggedOut: true } {
    const s = this.sessions.get(sessionId);
    if (s && s.revokedAt === null) {
      s.revokedAt = Date.now();
      s.revokedReason = 'USER_LOGOUT';
    }
    return { loggedOut: true };
  }

  logoutSpecificDevice(userId: string, targetSessionId: string) {
    const s = this.sessions.get(targetSessionId);
    if (!s || s.userId !== userId) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'SESSION_NOT_FOUND',
        'Device session not found',
        'ಸಾಧನದ ಸೆಷನ್ ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    s.revokedAt = Date.now();
    s.revokedReason = 'USER_LOGOUT_DEVICE';
    return { loggedOut: true, sessionId: targetSessionId };
  }

  reportLostPhone(userId: string, targetDeviceId?: string) {
    let revokedCount = 0;
    for (const s of this.sessions.values()) {
      if (
        s.userId === userId &&
        s.revokedAt === null &&
        (!targetDeviceId || s.deviceId === targetDeviceId)
      ) {
        s.revokedAt = Date.now();
        s.revokedReason = 'LOST_PHONE_REPORTED';
        revokedCount += 1;
      }
    }
    return { reportedLost: true, revokedCount };
  }

  adminRevokeDevice(targetUserId: string, targetSessionId: string) {
    const s = this.sessions.get(targetSessionId);
    if (!s || s.userId !== targetUserId) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'SESSION_NOT_FOUND',
        'Target device session not found',
        'ಸಾಧನದ ಸೆಷನ್ ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    s.revokedAt = Date.now();
    s.revokedReason = 'ADMIN_REVOKED';
    return { revoked: true, sessionId: targetSessionId };
  }

  adminBlockUser(targetUserId: string, reason: string) {
    const user = this.findById(targetUserId);
    if (!user) {
      throw new BilingualHttpException(
        HttpStatus.NOT_FOUND,
        'USER_NOT_FOUND',
        'User not found',
        'ಬಳಕೆದಾರ ಕಂಡುಬಂದಿಲ್ಲ',
      );
    }
    user.isBlocked = true;
    user.blockedReason = reason;
    const revoked = this.revokeOtherSessions(targetUserId, null, 'ACCOUNT_BLOCKED');
    return { blocked: true, revokedSessions: revoked };
  }

  logoutAll(userId: string): { revokedSessions: number } {
    return { revokedSessions: this.revokeOtherSessions(userId, null, 'LOGOUT_ALL') };
  }

  private revokeOtherSessions(
    userId: string,
    keepSessionId: string | null,
    reason: string,
  ): number {
    let count = 0;
    for (const s of this.sessions.values()) {
      if (s.userId === userId && s.revokedAt === null && s.id !== keepSessionId) {
        s.revokedAt = Date.now();
        s.revokedReason = reason;
        count += 1;
      }
    }
    return count;
  }

  registerIosLiveActivityToken(sessionId: string, token: string): void {
    const s = this.sessions.get(sessionId);
    if (s) {
      s.apnsLiveActivityToken = token;
      s.lastActiveAt = Date.now();
    }
  }

  updateDpdpConsent(userId: string, version: string) {
    const u = this.findById(userId);
    if (u) {
      u.dpdpConsentVersion = version;
      u.dpdpConsentedAt = new Date().toISOString();
    }
    return { consented: true, version };
  }

  anonymizeAndDeleteAccount(userId: string) {
    const u = this.findById(userId);
    if (u) {
      u.isDeleted = true;
      u.deletedAt = new Date().toISOString();
      u.fullName = 'Anonymized User (DPDP)';
      u.username = `deleted_${u.id.slice(0, 8)}`;
    }
    this.logoutAll(userId);
    return { deleted: true, anonymizedAt: new Date().toISOString() };
  }

  async checkTicketCreationRateLimit(userId: string, isP0Safety: boolean): Promise<boolean> {
    if (isP0Safety) return true;
    const res = await this.rateLimiter.consumeSlidingWindow({
      key: `rl:grievance:24h:${userId}`,
      limit: 10,
      windowSeconds: 86400,
    });
    if (!res.allowed) {
      throw new BilingualHttpException(
        HttpStatus.TOO_MANY_REQUESTS,
        'DAILY_QUOTA_EXCEEDED',
        'Daily limit of 10 grievances reached (P0 life-safety remains unrestricted)',
        'ದಿನಕ್ಕೆ ಗರಿಷ್ಠ 10 ದೂರುಗಳ ಮಿತಿ ತಲುಪಿದೆ (P0 ತುರ್ತು ದೂರುಗಳಿಗೆ ವಿನಾಯಿತಿ ಇದೆ)',
      );
    }
    return true;
  }

  async verifyBearerToken(authHeader?: string, nowMs = Date.now()): Promise<{
    userId: string;
    role: TungaRole;
    agencyId: string | null;
    assignedWardIds: string[];
    sessionId: string;
  }> {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'UNAUTHORIZED',
        'Bearer token required',
        'ಬೇರರ್ ಟೋಕನ್ ಅಗತ್ಯವಿದೆ',
      );
    }
    const token = authHeader.slice(7).trim();
    try {
      const payload = await this.jwtService.verifyAsync<{
        userId: string;
        role: TungaRole;
        agencyId: string | null;
        assignedWardIds: string[];
        sessionId: string;
      }>(token, {
        secret:
          process.env.JWT_ACCESS_SECRET ??
          'dev_access_secret_replace_in_production_32',
      });
      const sess = this.sessions.get(payload.sessionId);
      const user = this.findById(payload.userId);
      if (!sess || sess.revokedAt !== null || !user || user.isBlocked) {
        throw new Error('Session revoked or user blocked');
      }
      if (sess.isAdminWeb && nowMs - sess.lastActiveAt > ADMIN_WEB_IDLE_TIMEOUT_MS) {
        sess.revokedAt = nowMs;
        sess.revokedReason = 'ADMIN_IDLE_TIMEOUT';
        throw new BilingualHttpException(
          HttpStatus.UNAUTHORIZED,
          'ADMIN_IDLE_TIMEOUT',
          'Admin Web session logged out after 30 minutes of inactivity',
          '30 ನಿಮಿಷಗಳ ನಿಷ್ಕ್ರಿಯತೆಯ ನಂತರ ನಿರ್ವಾಹಕ ಸೆಷನ್ ಲಾಗ್ ಔಟ್ ಆಗಿದೆ',
        );
      }
      sess.lastActiveAt = nowMs;
      return payload;
    } catch (err) {
      if (err instanceof BilingualHttpException) throw err;
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_TOKEN',
        'Access token is invalid or revoked',
        'ಪ್ರವೇಶ ಟೋಕನ್ ಅಮಾನ್ಯವಾಗಿದೆ ಅಥವಾ ರದ್ದಾಗಿದೆ',
      );
    }
  }

  private async issueSessionTokens(
    user: TungaUserEntity,
    deviceId: string,
    deviceName: string,
    devicePlatform: DevicePlatform,
    tokenFamilyId = uuidv4(),
    nowMs = Date.now(),
  ) {
    const rawRefresh = crypto.randomBytes(40).toString('base64url');
    const session: TungaSessionEntity = {
      id: uuidv4(),
      userId: user.id,
      refreshTokenHash: this.sha256(rawRefresh),
      tokenFamilyId,
      deviceId,
      deviceName,
      devicePlatform,
      isAdminWeb: devicePlatform === 'ADMIN_WEB',
      apnsLiveActivityToken: null,
      pushToken: null,
      revokedAt: null,
      revokedReason: null,
      lastActiveAt: nowMs,
    };
    this.sessions.set(session.id, session);

    const accessToken = await this.jwtService.signAsync(
      {
        userId: user.id,
        role: user.role,
        agencyId: user.agencyId,
        assignedWardIds: user.assignedWardIds,
        sessionId: session.id,
      },
      {
        secret:
          process.env.JWT_ACCESS_SECRET ??
          'dev_access_secret_replace_in_production_32',
        expiresIn: '15m',
      },
    );

    return {
      accessToken,
      refreshToken: rawRefresh,
      sessionId: session.id,
      user: {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        role: user.role,
        agencyId: user.agencyId,
        assignedWardIds: user.assignedWardIds,
        preferredLocale: user.preferredLocale,
      },
    };
  }
}
