import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import { BilingualHttpException } from '@/common/errors/api-error';
import { CryptoService } from '@/common/security/crypto.service';
import {
  extractRolesFromPostings,
  IAuthStore,
  StoredUserRecord,
} from './auth.store';
import {
  ActiveScopePosting,
  AuthenticatedActor,
  TokenPairResponse,
} from './auth.types';

export abstract class IOtpSender {
  abstract sendOtp(phoneNormalized: string, otpCode: string, lang: 'kn' | 'en'): Promise<void>;
}

@Injectable()
export class MockOtpSender extends IOtpSender {
  // Stored in memory only for automated verification; NEVER logged to console.
  public readonly lastDispatched = new Map<string, string>();

  async sendOtp(phoneNormalized: string, otpCode: string): Promise<void> {
    this.lastDispatched.set(phoneNormalized, otpCode);
  }
}

@Injectable()
export class AuthService {
  constructor(
    private readonly store: IAuthStore,
    private readonly cryptoService: CryptoService,
    private readonly jwtService: JwtService,
    private readonly otpSender: IOtpSender,
  ) {}

  async requestOtp(phoneRaw: string, ipAddress: string): Promise<{ expiresInSeconds: number }> {
    const normalized = this.cryptoService.normalizePhone(phoneRaw);
    const phoneHmac = this.cryptoService.hmacPhone(normalized);
    const oneHourAgo = new Date(Date.now() - 3600 * 1000);

    const maxPerPhone = Number(process.env.OTP_RATE_LIMIT_PHONE_PER_HOUR ?? 5);
    const maxPerIp = Number(process.env.OTP_RATE_LIMIT_IP_PER_HOUR ?? 20);

    const [phoneCount, ipCount] = await Promise.all([
      this.store.countRecentOtpsByPhone(phoneHmac, oneHourAgo),
      this.store.countRecentOtpsByIp(ipAddress, oneHourAgo),
    ]);

    if (phoneCount >= maxPerPhone || ipCount >= maxPerIp) {
      throw new BilingualHttpException(
        HttpStatus.TOO_MANY_REQUESTS,
        'OTP_RATE_LIMITED',
        'Too many OTP requests. Please wait before requesting again.',
        'ಹೆಚ್ಚಿನ OTP ವಿನಂತಿಗಳು ಬಂದಿವೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.',
      );
    }

    const ttlSeconds = Number(process.env.OTP_TTL_SECONDS ?? 300);
    const maxAttempts = Number(process.env.OTP_MAX_ATTEMPTS ?? 5);
    const otpCode = String(crypto.randomInt(100000, 999999));

    await this.store.createOtpRequest({
      phoneHmac,
      otpHash: this.cryptoService.hashOtp(otpCode, phoneHmac),
      attempts: 0,
      maxAttempts,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000),
      consumedAt: null,
      ipAddress,
    });

    await this.otpSender.sendOtp(normalized, otpCode, 'kn');
    return { expiresInSeconds: ttlSeconds };
  }

  async verifyOtp(params: {
    phone: string;
    otp: string;
    name?: string;
    preferredLang?: 'kn' | 'en';
    dpdpConsentAccepted?: boolean;
    ipAddress: string;
    userAgent?: string;
  }): Promise<TokenPairResponse> {
    const normalized = this.cryptoService.normalizePhone(params.phone);
    const phoneHmac = this.cryptoService.hmacPhone(normalized);
    const otpRecord = await this.store.findLatestActiveOtp(phoneHmac);

    if (!otpRecord || otpRecord.expiresAt.getTime() < Date.now()) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'OTP_EXPIRED_OR_NOT_FOUND',
        'OTP is invalid or has expired',
        'OTP ಅಮಾನ್ಯವಾಗಿದೆ ಅಥವಾ ಅವಧಿ ಮುಗಿದಿದೆ',
      );
    }

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      throw new BilingualHttpException(
        HttpStatus.TOO_MANY_REQUESTS,
        'OTP_MAX_ATTEMPTS_EXCEEDED',
        'Maximum OTP verification attempts exceeded',
        'ಗರಿಷ್ಠ OTP ಪರಿಶೀಲನಾ ಪ್ರಯತ್ನಗಳು ಮೀರಿವೆ',
      );
    }

    const valid = this.cryptoService.verifyOtpHash(
      params.otp,
      phoneHmac,
      otpRecord.otpHash,
    );
    if (!valid) {
      await this.store.incrementOtpAttempts(otpRecord.id);
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_OTP',
        'Incorrect OTP entered',
        'ತಪ್ಪಾದ OTP ನಮೂದಿಸಲಾಗಿದೆ',
      );
    }

    await this.store.markOtpConsumed(otpRecord.id);

    const user = await this.store.upsertCitizenByPhone({
      phoneEncrypted: this.cryptoService.encryptText(normalized),
      phoneHmac,
      name: params.name ?? 'Shivamogga Citizen',
      preferredLang: params.preferredLang ?? 'kn',
      dpdpConsentVersion: params.dpdpConsentAccepted ? '2023.1' : undefined,
    });

    return this.issueTokenPair(user, params.ipAddress, params.userAgent);
  }

  async staffLogin(params: {
    email: string;
    password: string;
    totpCode: string;
    ipAddress: string;
    userAgent?: string;
  }): Promise<TokenPairResponse> {
    const user = await this.store.findUserByEmail(params.email.toLowerCase().trim());
    if (!user || !user.passwordHash || !user.totpEnabled || !user.totpSecretEncrypted) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_STAFF_CREDENTIALS',
        'Invalid credentials or TOTP not configured',
        'ಅಮಾನ್ಯ ಲಾಗಿನ್ ವಿವರಗಳು ಅಥವಾ TOTP ಸಕ್ರಿಯವಾಗಿಲ್ಲ',
      );
    }

    const passwordOk = await this.cryptoService.verifyPassword(
      user.passwordHash,
      params.password,
    );
    if (!passwordOk) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_STAFF_CREDENTIALS',
        'Invalid credentials or TOTP code',
        'ಅಮಾನ್ಯ ಪಾಸ್‌ವರ್ಡ್ ಅಥವಾ TOTP ಕೋಡ್',
      );
    }

    const secret = this.cryptoService.decryptText(user.totpSecretEncrypted);
    if (!this.cryptoService.verifyTotp(params.totpCode, secret)) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_TOTP',
        'Invalid TOTP authenticator code',
        'ಅಮಾನ್ಯ TOTP ಕೋಡ್',
      );
    }

    return this.issueTokenPair(user, params.ipAddress, params.userAgent);
  }

  /**
   * Admin-only staff account creation with Argon2id password + encrypted TOTP secret.
   */
  async adminCreateStaffAccount(params: {
    phone: string;
    email: string;
    name: string;
    password: string;
    posting: Omit<ActiveScopePosting, 'postingId'>;
  }): Promise<{ user: StoredUserRecord; totpSecret: string }> {
    const normalized = this.cryptoService.normalizePhone(params.phone);
    const totpSecret = this.cryptoService.generateTotpSecret();
    const user = await this.store.createStaffUser({
      phoneEncrypted: this.cryptoService.encryptText(normalized),
      phoneHmac: this.cryptoService.hmacPhone(normalized),
      email: params.email.toLowerCase().trim(),
      name: params.name,
      passwordHash: await this.cryptoService.hashPassword(params.password),
      totpSecretEncrypted: this.cryptoService.encryptText(totpSecret),
      posting: params.posting,
    });
    return { user, totpSecret };
  }

  async refreshTokens(params: {
    refreshToken: string;
    ipAddress: string;
    userAgent?: string;
  }): Promise<TokenPairResponse> {
    const refreshHash = this.cryptoService.hashToken(params.refreshToken);
    const existing = await this.store.findSessionByRefreshHash(refreshHash);

    if (!existing) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_REFRESH_TOKEN',
        'Refresh token is invalid',
        'ರಿಫ್ರೆಶ್ ಟೋಕನ್ ಅಮಾನ್ಯವಾಗಿದೆ',
      );
    }

    // Reuse detection: if an already-revoked refresh token is replayed, revoke entire family!
    if (existing.revokedAt !== null) {
      await this.store.revokeTokenFamily(existing.tokenFamilyId);
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'REFRESH_TOKEN_REUSE_DETECTED',
        'Refresh token reuse detected; all sessions in family revoked',
        'ಟೋಕನ್ ಮರುಬಳಕೆ ಪತ್ತೆಯಾಗಿದೆ; ಎಲ್ಲಾ ಸೆಷನ್‌ಗಳನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
      );
    }

    if (existing.expiresAt.getTime() < Date.now()) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'REFRESH_TOKEN_EXPIRED',
        'Refresh token expired',
        'ರಿಫ್ರೆಶ್ ಟೋಕನ್ ಅವಧಿ ಮುಗಿದಿದೆ',
      );
    }

    const user = await this.store.findUserById(existing.userId);
    if (!user) {
      throw new BilingualHttpException(
        HttpStatus.UNAUTHORIZED,
        'USER_NOT_FOUND',
        'User account is no longer active',
        'ಬಳಕೆದಾರರ ಖಾತೆ ಸಕ್ರಿಯವಾಗಿಲ್ಲ',
      );
    }

    const newRefreshRaw = crypto.randomBytes(48).toString('base64url');
    const ttlDays = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 30);
    const rotated = await this.store.rotateSession(existing.id, {
      userId: user.id,
      refreshTokenHash: this.cryptoService.hashToken(newRefreshRaw),
      tokenFamilyId: existing.tokenFamilyId,
      replacedById: null,
      revokedAt: null,
      expiresAt: new Date(Date.now() + ttlDays * 86400 * 1000),
      ipAddress: params.ipAddress,
      userAgent: params.userAgent ?? null,
    });

    return this.buildSignedResponse(user, rotated.id, newRefreshRaw);
  }

  async logout(refreshToken: string): Promise<{ loggedOut: true }> {
    const refreshHash = this.cryptoService.hashToken(refreshToken);
    const existing = await this.store.findSessionByRefreshHash(refreshHash);
    if (existing) {
      await this.store.revokeSession(existing.id);
    }
    return { loggedOut: true };
  }

  private async issueTokenPair(
    user: StoredUserRecord,
    ipAddress: string,
    userAgent?: string,
  ): Promise<TokenPairResponse> {
    const refreshRaw = crypto.randomBytes(48).toString('base64url');
    const ttlDays = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 30);
    const session = await this.store.createSession({
      userId: user.id,
      refreshTokenHash: this.cryptoService.hashToken(refreshRaw),
      tokenFamilyId: uuidv4(),
      replacedById: null,
      revokedAt: null,
      expiresAt: new Date(Date.now() + ttlDays * 86400 * 1000),
      ipAddress,
      userAgent: userAgent ?? null,
    });

    return this.buildSignedResponse(user, session.id, refreshRaw);
  }

  private async buildSignedResponse(
    user: StoredUserRecord,
    sessionId: string,
    refreshToken: string,
  ): Promise<TokenPairResponse> {
    const postings = await this.store.getActivePostings(user.id);
    const roles = extractRolesFromPostings(postings);

    const payload: AuthenticatedActor = {
      userId: user.id,
      roles,
      postings,
      preferredLang: user.preferredLang,
      sessionId,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret:
        process.env.JWT_ACCESS_SECRET ??
        'dev_access_secret_replace_in_production_32',
      expiresIn: (process.env.JWT_ACCESS_TTL ?? '15m') as '15m',
    });

    return {
      accessToken,
      refreshToken,
      expiresInSeconds: 900,
      user: {
        id: user.id,
        name: user.name,
        preferredLang: user.preferredLang,
        roles,
      },
    };
  }
}
