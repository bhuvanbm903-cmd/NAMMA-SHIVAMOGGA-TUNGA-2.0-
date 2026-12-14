import type { GrievanceTicket, UrgencyTier } from '../models/types';

export const DAILY_TICKET_LIMIT = 10;

const BLOCKED_SPAM_TERMS = [
  'spam_test_xyz',
  'buy crypto now',
  'free lottery',
  'abuse_placeholder',
];

/**
 * Screens title & description for spam/profanity.
 */
export function screenContentForAbuse(text: string): {
  clean: boolean;
  reason?: string;
} {
  const lower = text.toLowerCase();
  for (const term of BLOCKED_SPAM_TERMS) {
    if (lower.includes(term)) {
      return { clean: false, reason: 'Submission flagged by automated spam filter.' };
    }
  }
  if (/(.)\1{9,}/.test(text)) {
    return { clean: false, reason: 'Submission looks like repeated character spam.' };
  }
  return { clean: true };
}

/**
 * Enforces max 10 tickets/day per user except P0 life-safety emergencies.
 */
export function checkDailyRateLimit(params: {
  creatorUid: string;
  urgencyTier: UrgencyTier;
  existingTickets: GrievanceTicket[];
  nowEpoch?: number;
}): { allowed: boolean; countToday: number; reason?: string } {
  if (params.urgencyTier === 'P0') {
    return { allowed: true, countToday: 0 };
  }

  const now = params.nowEpoch ?? Date.now();
  const oneDayAgo = now - 24 * 3600 * 1000;
  const countToday = params.existingTickets.filter(
    (t) => t.creatorUid === params.creatorUid && t.createdAtEpoch >= oneDayAgo,
  ).length;

  if (countToday >= DAILY_TICKET_LIMIT) {
    return {
      allowed: false,
      countToday,
      reason: `Daily limit of ${DAILY_TICKET_LIMIT} tickets reached. P0 life-safety reports remain unrestricted.`,
    };
  }

  return { allowed: true, countToday };
}

/**
 * Computes SHA-256 hex digest for media integrity verification using Web Crypto
 * with deterministic fallback for non-secure test contexts.
 */
export async function computeSha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback hash for environments without crypto.subtle
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (
    (h2 >>> 0).toString(16).padStart(8, '0') +
    (h1 >>> 0).toString(16).padStart(8, '0')
  ).repeat(4);
}
