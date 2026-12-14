import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createSeedTickets } from '@/data/seed/seedTickets';
import { SHIVAMOGGA_WARDS } from '@/data/seed/wards35';
import type { MediaAttachment } from '@/domain/models/types';
import { isWithinShivamoggaGeofence, resolveWardForLocation } from '@/domain/services/geo';
import {
  detectSpatialSemanticDuplicates,
  routeGrievance,
} from '@/domain/services/routingEngine';
import { checkDailyRateLimit, screenContentForAbuse } from '@/domain/services/security';
import {
  applyOfficialProofOfWork,
  canActorPerformTransition,
  evaluateSlaEscalations,
  reopenAndEscalateByCitizen,
  verifyTicketFixedByCitizen,
} from '@/domain/services/slaEngine';

function makeMedia(source: 'live_camera' | 'gallery'): MediaAttachment {
  return {
    id: `m-${source}`,
    kind: 'photo',
    dataUrl: 'data:image/svg+xml;utf8,<svg></svg>',
    mimeType: 'image/svg+xml',
    sizeBytes: 4200,
    sha256: 'abc123def4567890abc123def4567890',
    capturedAtEpoch: Date.now(),
    captureSource: source,
  };
}

describe('Shivamogga 35-Ward & Multi-Agency Auto-Router', () => {
  it('seeds all 35 Shivamogga wards inside the 13.85N-14.00N / 75.50E-75.65E geofence', () => {
    expect(SHIVAMOGGA_WARDS).toHaveLength(35);
    expect(SHIVAMOGGA_WARDS[11].wardId).toBe(12);
    expect(SHIVAMOGGA_WARDS[11].nameEn).toBe('Vidyanagar');
    for (const ward of SHIVAMOGGA_WARDS) {
      expect(isWithinShivamoggaGeofence(ward.centroid)).toBe(true);
    }
  });

  it('auto-routes broken wire to MESCOM P0 (2h SLA) and manhole overflow to KUWSDB P1', () => {
    const wireRoute = routeGrievance({
      text: 'Snapped broken wire sparking near Vidyanagar main road',
      geoPoint: SHIVAMOGGA_WARDS[11].centroid,
      wards: SHIVAMOGGA_WARDS,
    });
    expect(wireRoute.wardId).toBe(12);
    expect(wireRoute.agencyId).toBe('MESCOM');
    expect(wireRoute.urgencyTier).toBe('P0');
    expect(wireRoute.slaHours).toBe(2);
    expect(wireRoute.isLifeSafety).toBe(true);

    const ugdRoute = routeGrievance({
      text: 'UGD manhole overflow near Mandli cross',
      geoPoint: SHIVAMOGGA_WARDS[27].centroid,
      wards: SHIVAMOGGA_WARDS,
    });
    expect(ugdRoute.wardId).toBe(28);
    expect(ugdRoute.agencyId).toBe('KUWSDB');
    expect(ugdRoute.urgencyTier).toBe('P1');
    expect(ugdRoute.slaHours).toBe(12);
  });

  it('routes Smart City, SUDA, Traffic, and Disaster Cell grievances accurately', () => {
    const sscl = routeGrievance({
      text: 'Smart LED streetlight dark in Gandhi Bazaar',
      geoPoint: SHIVAMOGGA_WARDS[18].centroid,
      wards: SHIVAMOGGA_WARDS,
    });
    expect(sscl.agencyId).toBe('SSCL');

    const suda = routeGrievance({
      text: 'SUDA outer layout park encroachment',
      geoPoint: SHIVAMOGGA_WARDS[6].centroid,
      wards: SHIVAMOGGA_WARDS,
    });
    expect(suda.agencyId).toBe('SUDA');

    const traffic = routeGrievance({
      text: 'Malfunctioning traffic signal at Gopi Circle',
      geoPoint: SHIVAMOGGA_WARDS[16].centroid,
      wards: SHIVAMOGGA_WARDS,
    });
    expect(traffic.agencyId).toBe('TRAFFIC_KSRTC');

    const flood = routeGrievance({
      text: 'Tunga river flood waterlogging in Urgadur',
      geoPoint: SHIVAMOGGA_WARDS[28].centroid,
      wards: SHIVAMOGGA_WARDS,
    });
    expect(flood.agencyId).toBe('DISASTER_CELL');
    expect(flood.urgencyTier).toBe('P0');
  });

  it('resolves GPS coordinates to exact Ward via polygon containment', () => {
    const ward = resolveWardForLocation({ lat: 13.9288, lng: 75.5681 }, SHIVAMOGGA_WARDS);
    expect(ward.wardId).toBe(17);
  });
});

describe('150m Spatial + Semantic Duplicate Detector', () => {
  it('detects active matching issues within 150m and excludes distant ones', () => {
    const baseNow = 1_780_000_000_000;
    const seeds = createSeedTickets(baseNow);

    // 35m away from Savalanga Road pothole (SMG-2026-W10-00472)
    const nearMatches = detectSpatialSemanticDuplicates({
      geoPoint: { lat: 13.94125, lng: 75.56565 },
      category: 'pothole',
      title: 'Pothole near Savalanga Road cross',
      description: 'Deep crater slowing buses on Savalanga Road',
      existingTickets: seeds,
    });
    expect(nearMatches.length).toBeGreaterThan(0);
    expect(nearMatches[0].ticket.ticketId).toBe('SMG-2026-W10-00472');
    expect(nearMatches[0].distanceMeters).toBeLessThanOrEqual(150);

    // > 2km away in Urgadur
    const farMatches = detectSpatialSemanticDuplicates({
      geoPoint: SHIVAMOGGA_WARDS[28].centroid,
      category: 'pothole',
      title: 'Pothole in Urgadur',
      description: 'Road hole',
      existingTickets: seeds,
    });
    expect(farMatches).toHaveLength(0);
  });
});

describe('Anti-Premature Closure, 50m Proof Lock & 72h Reopen Escalation', () => {
  const baseNow = 1_780_000_000_000;

  it('blocks gallery uploads and >50m GPS proof submissions, and enforces RBAC', () => {
    const seeds = createSeedTickets(baseNow);
    const activeTicket = seeds.find((t) => t.ticketId === 'SMG-2026-W10-00472')!;

    // RBAC: Citizen cannot mark IN_PROGRESS
    const citizenCheck = canActorPerformTransition('CITIZEN', 'ASSIGNED', 'IN_PROGRESS');
    expect(citizenCheck.allowed).toBe(false);

    // RBAC: Official cannot bypass citizen verification
    const officialDirectClose = canActorPerformTransition(
      'WARD_ENGINEER',
      'PROOF_SUBMITTED',
      'CITIZEN_VERIFIED',
    );
    expect(officialDirectClose.allowed).toBe(false);

    // Gallery upload blocked
    const galleryRes = applyOfficialProofOfWork({
      ticket: activeTicket,
      actorUid: 'off-1',
      actorName: 'Er. Naveen H.',
      actorRole: 'WARD_ENGINEER',
      officialGeoPoint: activeTicket.geoPoint,
      afterMedia: [makeMedia('gallery')],
      remarks: 'Patched pothole with cold mix',
      crewLog: 'SMC Crew 1',
      nowEpoch: baseNow,
    });
    expect(galleryRes.validation.valid).toBe(false);
    expect(galleryRes.validation.errors.join(' ')).toContain('Gallery uploads are blocked');

    // >50m GPS blocked (~150m north)
    const farGpsRes = applyOfficialProofOfWork({
      ticket: activeTicket,
      actorUid: 'off-1',
      actorName: 'Er. Naveen H.',
      actorRole: 'WARD_ENGINEER',
      officialGeoPoint: {
        lat: activeTicket.geoPoint.lat + 0.0014,
        lng: activeTicket.geoPoint.lng,
      },
      afterMedia: [makeMedia('live_camera')],
      remarks: 'Patched pothole with cold mix',
      crewLog: 'SMC Crew 1',
      nowEpoch: baseNow,
    });
    expect(farGpsRes.validation.valid).toBe(false);
    expect(farGpsRes.validation.distanceMeters).toBeGreaterThan(50);

    // Valid live camera within 50m (~8m)
    const validRes = applyOfficialProofOfWork({
      ticket: activeTicket,
      actorUid: 'off-1',
      actorName: 'Er. Naveen H.',
      actorRole: 'WARD_ENGINEER',
      officialGeoPoint: {
        lat: activeTicket.geoPoint.lat + 0.00006,
        lng: activeTicket.geoPoint.lng + 0.00004,
      },
      afterMedia: [makeMedia('live_camera')],
      remarks: 'Hot-mix patch compacted cleanly',
      crewLog: 'SMC Ward 10 Crew',
      nowEpoch: baseNow,
    });
    expect(validRes.validation.valid).toBe(true);
    expect(validRes.ticket?.status).toBe('PROOF_SUBMITTED');
    expect(validRes.ticket?.verificationDeadlineEpoch).toBe(baseNow + 72 * 3600 * 1000);
  });

  it('handles citizen 72h verify vs reopen & automatic tier escalation', () => {
    const seeds = createSeedTickets(baseNow);
    const proofTicket = seeds.find((t) => t.ticketId === 'SMG-2026-W17-00478')!;
    expect(proofTicket.escalationTier).toBe(1);

    const reopened = reopenAndEscalateByCitizen({
      ticket: proofTicket,
      citizenUid: 'citizen-ananya',
      citizenName: 'Ananya Kulkarni',
      reason: 'Patch washed away after evening rain',
      nowEpoch: baseNow,
    });
    expect(reopened.status).toBe('REOPENED');
    expect(reopened.escalationTier).toBe(2);
    expect(reopened.auditTimeline.at(-1)?.actionType).toBe('REOPENED');

    // Expired 72h window cannot reopen
    expect(() =>
      reopenAndEscalateByCitizen({
        ticket: proofTicket,
        citizenUid: 'citizen-ananya',
        citizenName: 'Ananya Kulkarni',
        reason: 'Too late',
        nowEpoch: (proofTicket.verificationDeadlineEpoch ?? baseNow) + 60_000,
      }),
    ).toThrow(/72-hour/);

    // Verify fixed closes ticket with rating
    const verified = verifyTicketFixedByCitizen({
      ticket: proofTicket,
      citizenUid: 'citizen-ananya',
      citizenName: 'Ananya Kulkarni',
      rating: 5,
      feedback: 'Clean road repair',
      nowEpoch: baseNow,
    });
    expect(verified.status).toBe('CITIZEN_VERIFIED');
    expect(verified.citizenRating).toBe(5);
  });

  it('auto-escalates overdue SLA tickets via background SLA watchdog', () => {
    const seeds = createSeedTickets(baseNow);
    // SMG-2026-W28-00475 is seeded with slaDeadlineEpoch = baseNow - 2h
    const sweep = evaluateSlaEscalations(seeds, baseNow);
    expect(sweep.escalatedTicketIds).toContain('SMG-2026-W28-00475');
    const escalated = sweep.updatedTickets.find(
      (t) => t.ticketId === 'SMG-2026-W28-00475',
    )!;
    expect(escalated.status).toBe('ESCALATED');
    expect(escalated.escalationTier).toBe(2);
    expect(escalated.auditTimeline.at(-1)?.actionType).toBe('SLA_BREACH_ESCALATED');
  });

  it('enforces daily rate limit (10/day) while exempting P0 life-safety', () => {
    const baseTickets = Array.from({ length: 10 }, (_, idx) => ({
      ...createSeedTickets(baseNow)[0],
      ticketId: `SMG-2026-W12-9000${idx}`,
      creatorUid: 'citizen-rate-test',
      createdAtEpoch: baseNow - 1000,
    }));

    const blockedP2 = checkDailyRateLimit({
      creatorUid: 'citizen-rate-test',
      urgencyTier: 'P2',
      existingTickets: baseTickets,
      nowEpoch: baseNow,
    });
    expect(blockedP2.allowed).toBe(false);

    const allowedP0 = checkDailyRateLimit({
      creatorUid: 'citizen-rate-test',
      urgencyTier: 'P0',
      existingTickets: baseTickets,
      nowEpoch: baseNow,
    });
    expect(allowedP0.allowed).toBe(true);
    expect(screenContentForAbuse('buy crypto now').clean).toBe(false);
  });
});

describe('Strict Shivamogga Localization Guard (Zero Bengaluru References)', () => {
  it('contains zero Bengaluru/BBMP/BESCOM/BWSSB/BMTC/BDA references across codebase', () => {
    const banned = [
      'bengaluru',
      'bangalore',
      'bbmp',
      'bescom',
      'bwssb',
      'bmtc',
      'sahaaya',
      /\bbda\b/i,
    ];
    const roots = ['src', 'server', 'index.html'];
    const files: string[] = [];

    const walk = (target: string) => {
      const full = path.resolve(process.cwd(), target);
      if (!fs.existsSync(full)) return;
      const stat = fs.statSync(full);
      if (stat.isFile()) {
        if (/\.(ts|tsx|mjs|js|cjs|json|html|css)$/i.test(full)) {
          files.push(full);
        }
      } else {
        for (const entry of fs.readdirSync(full)) {
          if (entry === 'backups' || entry === 'uploads' || entry === 'node_modules') continue;
          walk(path.join(target, entry));
        }
      }
    };
    roots.forEach(walk);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of banned) {
        if (typeof pattern === 'string') {
          expect(content.toLowerCase()).not.toContain(pattern);
        } else {
          expect(content).not.toMatch(pattern);
        }
      }
    }
  });
});
