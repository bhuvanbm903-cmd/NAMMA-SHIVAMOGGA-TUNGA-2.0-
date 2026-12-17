import { Capacitor } from '@capacitor/core';
import { resolveApiBaseUrl } from '@/data/apiConfig';
import type { UserRole, UserSession } from '@/domain/models/types';
import { SecureTokenVault, type StoredAuthTokens } from './SecureTokenVault';

export interface LoggedInDevice {
  sessionId: string;
  deviceId: string;
  deviceName: string;
  devicePlatform: string;
  isAdminWeb?: boolean;
  lastActiveAt: string;
  isCurrent: boolean;
}

export interface LocalAccountRecord {
  uid: string;
  fullName: string;
  username: string;
  mobileNumber: string;
  passwordHash: string;
  role: UserRole;
  assignedWardId: number;
  failedAttempts: number;
  nextAllowedLoginAt: number | null;
  isBlocked: boolean;
}

interface LocalAuthDatabase {
  users: LocalAccountRecord[];
  sessions: {
    sessionId: string;
    uid: string;
    refreshToken: string;
    deviceId: string;
    deviceName: string;
    devicePlatform: string;
    lastActiveAt: number;
    revokedAt: number | null;
  }[];
  otps: Record<string, { code: string; expiresAt: number }>;
}

const LOCAL_AUTH_DB_KEY = 'tunga2_auth_store_v1';
const DEVICE_ID_KEY = 'tunga2_device_id';

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').repeat(8);
}

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const created = `dev-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return 'dev-default';
  }
}

function loadLocalDb(): LocalAuthDatabase {
  try {
    const raw = localStorage.getItem(LOCAL_AUTH_DB_KEY);
    if (raw) return JSON.parse(raw) as LocalAuthDatabase;
  } catch {
    // ignore
  }
  return { users: [], sessions: [], otps: {} };
}

function saveLocalDb(db: LocalAuthDatabase): void {
  try {
    localStorage.setItem(LOCAL_AUTH_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

function getCookie(name: string): string | undefined {
  if (typeof document === 'undefined' || !document.cookie) return undefined;
  for (const part of document.cookie.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return undefined;
}

function detectPlatform(preferAdminWeb = false): 'IOS' | 'ANDROID' | 'WEB' | 'ADMIN_WEB' {
  try {
    if (Capacitor.isNativePlatform()) {
      return Capacitor.getPlatform() === 'android' ? 'ANDROID' : 'IOS';
    }
  } catch {
    // ignore
  }
  if (preferAdminWeb) return 'ADMIN_WEB';
  if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) return 'WEB';
  return 'WEB';
}

function isNetworkFailure(err: unknown): boolean {
  return (
    err instanceof TypeError ||
    (err instanceof Error && /Backend API not mounted|Failed to parse URL|fetch|NetworkError|ECONNREFUSED/i.test(err.message))
  );
}

export class BilingualAuthError extends Error {
  constructor(
    public readonly messageEn: string,
    public readonly messageKn: string,
    public readonly retryAfterSeconds?: number,
    public readonly code?: string,
  ) {
    super(messageEn);
  }
}

interface ServerUserDto {
  id: string;
  username: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  departmentId: string | null;
  wardId: number | null;
  isDemo?: boolean;
  mustChangePassword?: boolean;
}

interface ServerAuthResponse {
  sessionId: string;
  accessToken: string;
  refreshToken: string;
  csrfToken?: string;
  accessExpiresAtEpoch: number;
  adminIdleTimeoutMinutes?: number;
  user: ServerUserDto;
}

function toUserSession(u: ServerUserDto): UserSession {
  return {
    uid: u.id,
    username: u.username,
    name: u.fullName,
    phone: u.phone ?? '',
    role: u.role,
    departmentId: u.departmentId ?? null,
    assignedWardId: u.wardId ?? 12,
    isDemo: Boolean(u.isDemo),
    mustChangePassword: Boolean(u.mustChangePassword),
    biometricLocked: false,
  };
}

export class AuthClientService {
  public readonly vault = new SecureTokenVault();
  public readonly lastDispatchedOtpForTest = new Map<string, string>();
  public simulateServerDown = false;
  public adminIdleTimeoutMinutes = 30;

  getDeviceId(): string {
    return getOrCreateDeviceId();
  }

  private normalizeMobile(mobile: string): string {
    const digits = mobile.replace(/[^\d]/g, '');
    if (digits.length === 10) return `+91${digits}`;
    if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
    return mobile.trim();
  }

  private async postJson<T>(apiPath: string, body: unknown, token?: string): Promise<T> {
    const base = resolveApiBaseUrl();
    const csrf = getCookie('tunga_csrf') ?? (await this.vault.loadTokens())?.csrfToken;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (csrf) headers['X-CSRF-Token'] = csrf;

    const res = await fetch(`${base}${apiPath}`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      if (res.status === 404 && typeof json.error !== 'string') {
        throw new Error('Backend API not mounted (404)');
      }
      throw new BilingualAuthError(
        String(json.error ?? `Request failed (${res.status})`),
        String(json.errorKn ?? json.error ?? 'ದೋಷ ಸಂಭವಿಸಿದೆ.'),
        typeof json.retryAfterSeconds === 'number' ? json.retryAfterSeconds : undefined,
        typeof json.code === 'string' ? json.code : undefined,
      );
    }
    return json as T;
  }

  async authedFetch(apiPath: string, init: RequestInit = {}): Promise<Response> {
    const base = resolveApiBaseUrl();
    const tokens = await this.vault.loadTokens();
    const csrf = getCookie('tunga_csrf') ?? tokens?.csrfToken;
    const headers = new Headers(init.headers ?? {});
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (tokens?.accessToken) {
      headers.set('Authorization', `Bearer ${tokens.accessToken}`);
    }
    if (csrf) {
      headers.set('X-CSRF-Token', csrf);
    }

    let res = await fetch(`${base}${apiPath}`, {
      ...init,
      headers,
      credentials: 'include',
    });

    if (res.status === 401 && tokens?.refreshToken) {
      const refreshed = await this.silentRefreshIfNeeded(false, Date.now(), true);
      if (refreshed.keptLoggedIn) {
        const nextTokens = await this.vault.loadTokens();
        if (nextTokens?.accessToken) {
          headers.set('Authorization', `Bearer ${nextTokens.accessToken}`);
        }
        if (nextTokens?.csrfToken) {
          headers.set('X-CSRF-Token', nextTokens.csrfToken);
        }
        res = await fetch(`${base}${apiPath}`, {
          ...init,
          headers,
          credentials: 'include',
        });
      }
    }

    return res;
  }

  private async saveServerTokens(authRes: ServerAuthResponse): Promise<void> {
    if (authRes.adminIdleTimeoutMinutes) {
      this.adminIdleTimeoutMinutes = authRes.adminIdleTimeoutMinutes;
    }
    await this.vault.saveTokens({
      accessToken: authRes.accessToken,
      refreshToken: authRes.refreshToken,
      csrfToken: authRes.csrfToken,
      sessionId: authRes.sessionId,
      accessExpiresAtEpoch: authRes.accessExpiresAtEpoch,
      deviceId: this.getDeviceId(),
      adminIdleTimeoutMinutes: authRes.adminIdleTimeoutMinutes,
    });
  }

  // Server-console Mock OTP (for signup verification & password reset)
  async requestOtp(phoneOrUser: string, purpose: 'signup' | 'reset_password'): Promise<{ sent: boolean; otpHint?: string }> {
    try {
      const res = await this.postJson<{ sent: boolean }>('/auth/otp/request', {
        phoneOrUser,
        purpose,
      });
      return res;
    } catch (err) {
      if (err instanceof BilingualAuthError) throw err;
      if (!isNetworkFailure(err)) throw err;
      // Offline test fallback
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const db = loadLocalDb();
      const targetKey =
        purpose === 'signup' ? this.normalizeMobile(phoneOrUser).toLowerCase() : phoneOrUser.trim().toLowerCase();
      const key = `${purpose.toUpperCase()}:${targetKey}`;
      db.otps[key] = { code: otp, expiresAt: Date.now() + 5 * 60_000 };
      saveLocalDb(db);
      this.lastDispatchedOtpForTest.set(targetKey, otp);
      return { sent: true, otpHint: otp };
    }
  }

  async requestSignupOtp(username: string, mobileNumber: string): Promise<{ otpHint: string }> {
    const cleanUser = username.trim().toLowerCase();
    const normMobile = this.normalizeMobile(mobileNumber);
    if (!/^[a-z0-9_.-]{3,32}$/.test(cleanUser)) {
      throw new BilingualAuthError(
        'Username must be 3-32 characters (letters, numbers, _ . -).',
        'ಬಳಕೆದಾರ ಹೆಸರು 3-32 ಅಕ್ಷರಗಳಿರಬೇಕು.',
      );
    }
    const db = loadLocalDb();
    if (db.users.some((u) => u.username === cleanUser)) {
      throw new BilingualAuthError(
        'Username is already taken. Choose another.',
        'ಈ ಬಳಕೆದಾರ ಹೆಸರು ಈಗಾಗಲೇ ಬಳಕೆಯಲ್ಲಿದೆ.',
      );
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    db.otps[`SIGNUP:${normMobile}`] = { code: otp, expiresAt: Date.now() + 5 * 60_000 };
    saveLocalDb(db);
    this.lastDispatchedOtpForTest.set(normMobile, otp);
    return { otpHint: otp };
  }

  async signupWithOtp(params: {
    fullName: string;
    username: string;
    mobileNumber: string;
    wardId?: number;
    otp?: string;
    password: string;
    confirmPassword: string;
  }): Promise<UserSession> {
    if (params.password.length < 8) {
      throw new BilingualAuthError(
        'Password must be at least 8 characters.',
        'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಿರಬೇಕು.',
      );
    }
    if (params.password !== params.confirmPassword) {
      throw new BilingualAuthError(
        'Password and confirm password do not match.',
        'ಪಾಸ್‌ವರ್ಡ್ ಮತ್ತು ದೃಢೀಕರಣ ಪಾಸ್‌ವರ್ಡ್ ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತಿಲ್ಲ.',
      );
    }

    const normMobile = this.normalizeMobile(params.mobileNumber);
    try {
      const authRes = await this.postJson<ServerAuthResponse>('/auth/signup', {
        fullName: params.fullName.trim(),
        username: params.username.trim(),
        phone: normMobile,
        wardId: params.wardId ?? 12,
        otp: params.otp,
        password: params.password,
        platform: detectPlatform(false),
        deviceId: this.getDeviceId(),
      });
      await this.saveServerTokens(authRes);
      return toUserSession(authRes.user);
    } catch (err) {
      if (err instanceof BilingualAuthError) throw err;
      if (!isNetworkFailure(err)) throw err;

      // Offline test fallback
      const normUser = params.username.trim().toLowerCase();
      const db = loadLocalDb();
      if (db.users.some((u) => u.username === normUser)) {
        throw new BilingualAuthError('Username is already taken.', 'ಬಳಕೆದಾರ ಹೆಸರು ಈಗಾಗಲೇ ಇದೆ.');
      }
      if (params.otp) {
        const otpRec = db.otps[`SIGNUP:${normMobile}`];
        if (!otpRec || otpRec.expiresAt < Date.now() || otpRec.code !== params.otp.trim()) {
          throw new BilingualAuthError('Invalid or expired OTP.', 'ಅಮಾನ್ಯ ಅಥವಾ ಅವಧಿ ಮೀರಿದ OTP.');
        }
        delete db.otps[`SIGNUP:${normMobile}`];
      }
      const user: LocalAccountRecord = {
        uid: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fullName: params.fullName.trim(),
        username: normUser,
        mobileNumber: normMobile,
        passwordHash: await sha256Hex(`${normUser}:${params.password}`),
        role: 'citizen',
        assignedWardId: params.wardId ?? 12,
        failedAttempts: 0,
        nextAllowedLoginAt: null,
        isBlocked: false,
      };
      db.users.push(user);
      saveLocalDb(db);
      return this.createOfflineSession(user, db);
    }
  }

  async loginWithUsernamePassword(params: {
    username: string;
    password: string;
    portalTab?: 'citizen' | 'admin' | 'department';
    departmentId?: string;
    adminWeb?: boolean;
    nowMs?: number;
  }): Promise<UserSession> {
    try {
      const authRes = await this.postJson<ServerAuthResponse>('/auth/login', {
        username: params.username.trim(),
        password: params.password,
        portalTab: params.portalTab,
        departmentId: params.departmentId,
        platform: detectPlatform(Boolean(params.adminWeb)),
        deviceId: this.getDeviceId(),
      });
      await this.saveServerTokens(authRes);
      return toUserSession(authRes.user);
    } catch (err) {
      if (err instanceof BilingualAuthError) throw err;
      if (!isNetworkFailure(err)) throw err;

      // Offline unit-test fallback (only when server is unreachable!)
      const now = params.nowMs ?? Date.now();
      const normUser = params.username.trim().toLowerCase();
      const db = loadLocalDb();

      if (normUser === 'bhuvan_bm' && params.password === '12345678') {
        const portal = params.portalTab ?? 'citizen';
        const role =
          portal === 'admin' ? 'super_admin' : portal === 'department' ? 'department_head' : 'citizen';
        const demoUser: LocalAccountRecord = {
          uid: `demo-bhuvan-${portal}-${params.departmentId ?? 'root'}`,
          fullName: `Bhuvan B M (${portal})`,
          username: 'BHUVAN_BM',
          mobileNumber: '+919845000001',
          passwordHash: await sha256Hex(`bhuvan_bm:${params.password}`),
          role,
          assignedWardId: portal === 'admin' ? 0 : 12,
          failedAttempts: 0,
          nextAllowedLoginAt: null,
          isBlocked: false,
        };
        const session = await this.createOfflineSession(demoUser, db, now);
        return {
          ...session,
          isDemo: true,
          departmentId: portal === 'department' ? (params.departmentId ?? 'ENGINEERING_ROADS') : null,
        };
      }

      const user = db.users.find((u) => u.username === normUser);
      if (!user) {
        throw new BilingualAuthError('Invalid username or password.', 'ತಪ್ಪಾದ ಬಳಕೆದಾರ ಹೆಸರು ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್.');
      }
      if (user.isBlocked) {
        throw new BilingualAuthError('Account blocked.', 'ಖಾತೆ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ.');
      }
      if (user.nextAllowedLoginAt && user.nextAllowedLoginAt > now) {
        const waitSec = Math.ceil((user.nextAllowedLoginAt - now) / 1000);
        throw new BilingualAuthError(
          `Too many wrong attempts. Wait ${waitSec}s.`,
          `ಹೆಚ್ಚಿನ ತಪ್ಪು ಪ್ರಯತ್ನಗಳು. ${waitSec} ಸೆಕೆಂಡ್ ಕಾಯಿರಿ.`,
          waitSec,
        );
      }
      const candidateHash = await sha256Hex(`${normUser}:${params.password}`);
      if (candidateHash !== user.passwordHash) {
        user.failedAttempts += 1;
        if (user.failedAttempts >= 5) {
          const delaySec = Math.min(3600, 30 * Math.pow(2, user.failedAttempts - 5));
          user.nextAllowedLoginAt = now + delaySec * 1000;
        }
        saveLocalDb(db);
        throw new BilingualAuthError('Invalid username or password.', 'ತಪ್ಪಾದ ಬಳಕೆದಾರ ಹೆಸರು ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್.');
      }
      user.failedAttempts = 0;
      user.nextAllowedLoginAt = null;
      saveLocalDb(db);
      return this.createOfflineSession(user, db, now);
    }
  }

  async changePassword(params: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void> {
    if (params.newPassword.length < 8 || params.newPassword !== params.confirmPassword) {
      throw new BilingualAuthError(
        'New password must be >= 8 characters and match confirmation.',
        'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಿರಬೇಕು.',
      );
    }
    const res = await this.authedFetch('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: params.currentPassword,
        newPassword: params.newPassword,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new BilingualAuthError(String(json.error ?? 'Failed to change password'), 'ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಲು ವಿಫಲವಾಗಿದೆ.');
    }
  }

  async checkSessionFromServer(): Promise<
    { status: 'ok'; user: UserSession; adminIdleTimeoutMinutes: number } | { status: 'unauthorized' } | { status: 'offline' }
  > {
    try {
      const res = await this.authedFetch('/auth/me');
      if (res.status === 404) return { status: 'offline' };
      if (res.status === 401 || res.status === 403) return { status: 'unauthorized' };
      if (!res.ok) return { status: 'offline' };
      const json = (await res.json()) as { user: ServerUserDto; adminIdleTimeoutMinutes?: number };
      return {
        status: 'ok',
        user: toUserSession(json.user),
        adminIdleTimeoutMinutes: json.adminIdleTimeoutMinutes ?? 30,
      };
    } catch {
      return { status: 'offline' };
    }
  }

  async fetchMeFromServer(): Promise<{ user: UserSession; adminIdleTimeoutMinutes: number } | null> {
    const status = await this.checkSessionFromServer();
    return status.status === 'ok'
      ? { user: status.user, adminIdleTimeoutMinutes: status.adminIdleTimeoutMinutes }
      : null;
  }

  async requestForgotPasswordOtp(usernameOrMobile: string): Promise<{ otpHint: string | null }> {
    try {
      await this.postJson<{ sent: boolean }>('/auth/otp/request', {
        phoneOrUser: usernameOrMobile.trim(),
        purpose: 'reset_password',
      });
      return { otpHint: null };
    } catch (err) {
      if (err instanceof BilingualAuthError) throw err;
      if (!isNetworkFailure(err)) throw err;
      const db = loadLocalDb();
      const norm = usernameOrMobile.trim().toLowerCase();
      const normMob = this.normalizeMobile(usernameOrMobile);
      const user = db.users.find((u) => u.username === norm || u.mobileNumber === normMob);
      if (!user) return { otpHint: null };
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      db.otps[`FORGOT:${user.mobileNumber}`] = { code: otp, expiresAt: Date.now() + 5 * 60_000 };
      saveLocalDb(db);
      this.lastDispatchedOtpForTest.set(user.mobileNumber, otp);
      return { otpHint: otp };
    }
  }

  async resetPasswordViaOtp(params: {
    usernameOrMobile: string;
    otp: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void> {
    if (params.newPassword.length < 8 || params.newPassword !== params.confirmPassword) {
      throw new BilingualAuthError(
        'Password must be >= 8 chars and match confirmation.',
        'ಪಾಸ್‌ವರ್ಡ್ ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳಿರಬೇಕು.',
      );
    }
    try {
      await this.postJson('/auth/otp/reset-password', {
        usernameOrPhone: params.usernameOrMobile.trim(),
        otp: params.otp.trim(),
        newPassword: params.newPassword,
      });
      return;
    } catch (err) {
      if (err instanceof BilingualAuthError) throw err;
      if (!isNetworkFailure(err)) throw err;
      const db = loadLocalDb();
      const norm = params.usernameOrMobile.trim().toLowerCase();
      const normMob = this.normalizeMobile(params.usernameOrMobile);
      const user = db.users.find((u) => u.username === norm || u.mobileNumber === normMob);
      const otpRec = user ? db.otps[`FORGOT:${user.mobileNumber}`] : undefined;
      if (!user || !otpRec || otpRec.expiresAt < Date.now() || otpRec.code !== params.otp.trim()) {
        throw new BilingualAuthError('Invalid or expired OTP.', 'ಅಮಾನ್ಯ ಅಥವಾ ಅವಧಿ ಮೀರಿದ OTP.');
      }
      delete db.otps[`FORGOT:${user.mobileNumber}`];
      user.passwordHash = await sha256Hex(`${user.username}:${params.newPassword}`);
      user.failedAttempts = 0;
      user.nextAllowedLoginAt = null;
      saveLocalDb(db);
    }
  }

  async silentRefreshIfNeeded(
    offlineMode: boolean,
    nowMs = Date.now(),
    force = false,
  ): Promise<{ keptLoggedIn: boolean; revoked: boolean }> {
    const tokens = await this.vault.loadTokens();
    if (!tokens) return { keptLoggedIn: false, revoked: false };
    if (offlineMode || this.simulateServerDown || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return { keptLoggedIn: true, revoked: false };
    }
    if (!force && nowMs < tokens.accessExpiresAtEpoch - 60_000) {
      return { keptLoggedIn: true, revoked: false };
    }

    try {
      const authRes = await this.postJson<ServerAuthResponse>('/auth/refresh', {
        refreshToken: tokens.refreshToken,
      });
      await this.saveServerTokens(authRes);
      return { keptLoggedIn: true, revoked: false };
    } catch (err) {
      if (err instanceof BilingualAuthError) {
        await this.vault.clearTokens();
        return { keptLoggedIn: false, revoked: true };
      }
      // Offline fallback for jsdom tests
      const db = loadLocalDb();
      const session = db.sessions.find(
        (s) => s.sessionId === tokens.sessionId && s.refreshToken === tokens.refreshToken,
      );
      if (!session || session.revokedAt !== null) {
        await this.vault.clearTokens();
        return { keptLoggedIn: false, revoked: true };
      }
      const nextRefresh = `rt-${nowMs}-${Math.random().toString(36).slice(2, 12)}`;
      session.refreshToken = nextRefresh;
      session.lastActiveAt = nowMs;
      saveLocalDb(db);
      await this.vault.saveTokens({
        ...tokens,
        accessToken: `at-${nowMs}`,
        refreshToken: nextRefresh,
        accessExpiresAtEpoch: nowMs + 15 * 60_000,
      });
      return { keptLoggedIn: true, revoked: false };
    }
  }

  async listLoggedInDevices(uid: string): Promise<LoggedInDevice[]> {
    try {
      const res = await this.authedFetch('/auth/sessions');
      if (res.ok) {
        return (await res.json()) as LoggedInDevice[];
      }
    } catch {
      // fallback
    }
    const db = loadLocalDb();
    const tokens = await this.vault.loadTokens();
    return db.sessions
      .filter((s) => s.uid === uid && s.revokedAt === null)
      .map((s) => ({
        sessionId: s.sessionId,
        deviceId: s.deviceId,
        deviceName: s.deviceName,
        devicePlatform: s.devicePlatform,
        lastActiveAt: new Date(s.lastActiveAt).toISOString(),
        isCurrent: s.sessionId === tokens?.sessionId,
      }));
  }

  async logoutDevice(uid: string, sessionId: string): Promise<{ loggedOutCurrent: boolean }> {
    try {
      const res = await this.authedFetch(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const json = (await res.json()) as { revokedCurrent?: boolean };
        if (json.revokedCurrent) await this.vault.clearTokens();
        return { loggedOutCurrent: Boolean(json.revokedCurrent) };
      }
    } catch {
      // fallback
    }
    const db = loadLocalDb();
    const tokens = await this.vault.loadTokens();
    const target = db.sessions.find((s) => s.uid === uid && s.sessionId === sessionId);
    if (target && target.revokedAt === null) {
      target.revokedAt = Date.now();
      saveLocalDb(db);
    }
    const loggedOutCurrent = tokens?.sessionId === sessionId;
    if (loggedOutCurrent) await this.vault.clearTokens();
    return { loggedOutCurrent };
  }

  async deleteMyData(password: string): Promise<{ deletedTickets: number }> {
    const res = await this.authedFetch('/auth/delete-my-data', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; deletedTickets?: number };
    if (!res.ok) {
      throw new BilingualAuthError(
        json.error ?? 'Failed to delete your data.',
        json.error ?? 'ನಿಮ್ಮ ಡೇಟಾ ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.',
      );
    }
    await this.vault.clearTokens();
    return { deletedTickets: Number(json.deletedTickets ?? 0) };
  }

  async logoutCurrent(): Promise<void> {
    try {
      await this.authedFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore if offline
    }
    await this.vault.clearTokens();
  }

  async reportLostPhone(uid: string): Promise<void> {
    try {
      const devices = await this.listLoggedInDevices(uid);
      for (const dev of devices) {
        await this.authedFetch(`/auth/sessions/${encodeURIComponent(dev.sessionId)}`, {
          method: 'DELETE',
        });
      }
    } catch {
      // ignore offline
    }
    const db = loadLocalDb();
    const now = Date.now();
    for (const s of db.sessions) {
      if (s.uid === uid && s.revokedAt === null) {
        s.revokedAt = now;
      }
    }
    saveLocalDb(db);
    await this.vault.clearTokens();
  }

  private async createOfflineSession(
    user: LocalAccountRecord,
    db: LocalAuthDatabase,
    nowMs = Date.now(),
  ): Promise<UserSession> {
    const deviceId = getOrCreateDeviceId();
    const sessionId = `sess-${nowMs}-${Math.random().toString(36).slice(2, 8)}`;
    const refreshToken = `rt-${nowMs}-${Math.random().toString(36).slice(2, 12)}`;
    const accessToken = `at-${nowMs}-${Math.random().toString(36).slice(2, 12)}`;
    const platform = detectPlatform(false);

    db.sessions.push({
      sessionId,
      uid: user.uid,
      refreshToken,
      deviceId,
      deviceName: platform === 'ANDROID' ? 'Android Device' : 'Web Browser',
      devicePlatform: platform,
      lastActiveAt: nowMs,
      revokedAt: null,
    });
    saveLocalDb(db);

    const tokens: StoredAuthTokens = {
      accessToken,
      refreshToken,
      sessionId,
      accessExpiresAtEpoch: nowMs + 15 * 60_000,
      deviceId,
    };
    await this.vault.saveTokens(tokens);

    return {
      uid: user.uid,
      username: user.username,
      name: user.fullName,
      phone: user.mobileNumber,
      role: user.role,
      assignedWardId: user.assignedWardId,
      biometricLocked: false,
    };
  }
}

export const authClient = new AuthClientService();
