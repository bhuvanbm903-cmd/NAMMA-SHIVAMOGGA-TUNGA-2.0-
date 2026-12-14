import { Capacitor, registerPlugin } from '@capacitor/core';

export interface StoredAuthTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken?: string;
  sessionId: string;
  accessExpiresAtEpoch: number;
  deviceId: string;
  adminIdleTimeoutMinutes?: number;
}

interface TungaKeystorePluginInterface {
  setTokens(options: { key: string; value: string }): Promise<void>;
  getTokens(options: { key: string }): Promise<{ value: string | null }>;
  clearTokens(options: { key: string }): Promise<void>;
}

const TungaKeystore = registerPlugin<TungaKeystorePluginInterface>('TungaKeystore');

const TOKEN_STORAGE_KEY = 'tunga2_secure_tokens';

/**
 * Stores ONLY short-lived access + rotating refresh tokens in iOS Keychain / Android Keystore
 * (with web fallback for browser dev mode). Never stores user passwords on the device.
 */
export class SecureTokenVault {
  async saveTokens(tokens: StoredAuthTokens): Promise<void> {
    const serialized = JSON.stringify(tokens);
    if (Capacitor.isNativePlatform()) {
      try {
        await TungaKeystore.setTokens({ key: TOKEN_STORAGE_KEY, value: serialized });
        return;
      } catch {
        // fallback if native plugin unavailable in preview
      }
    }
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, serialized);
    } catch {
      // ignore storage quota errors
    }
  }

  async loadTokens(): Promise<StoredAuthTokens | null> {
    if (Capacitor.isNativePlatform()) {
      try {
        const res = await TungaKeystore.getTokens({ key: TOKEN_STORAGE_KEY });
        if (res.value) return JSON.parse(res.value) as StoredAuthTokens;
      } catch {
        // fallback
      }
    }
    try {
      const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as StoredAuthTokens;
    } catch {
      // ignore
    }
    return null;
  }

  async clearTokens(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      try {
        await TungaKeystore.clearTokens({ key: TOKEN_STORAGE_KEY });
      } catch {
        // ignore
      }
    }
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
