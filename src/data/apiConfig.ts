import { Capacitor } from '@capacitor/core';

export function resolveApiBaseUrl(): string {
  const configured = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    try {
      if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
        return 'http://10.0.2.2:8787/api';
      }
    } catch {
      // ignore in headless test environment
    }
    if (window.location.hostname === '10.0.2.2') {
      return 'http://10.0.2.2:8787/api';
    }
  }
  return '/api';
}
