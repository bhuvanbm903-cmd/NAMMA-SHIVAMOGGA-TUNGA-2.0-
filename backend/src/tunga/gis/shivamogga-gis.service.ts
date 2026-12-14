import { HttpStatus, Injectable } from '@nestjs/common';
import { BilingualHttpException } from '@/common/errors/api-error';
import { haversineMeters } from '@/modules/geo/geo.service';
import {
  SHIVAMOGGA_GEOFENCE,
  TUNGA_35_WARDS,
  TUNGA_AGENCIES,
  TungaAgencyId,
  TungaUrgencyTier,
  TungaWardSeed,
} from './shivamogga-gis.data';

function pointInRing(lng: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export interface TungaRoutingDecision {
  ward: TungaWardSeed;
  agencyId: TungaAgencyId;
  departmentCode: string;
  urgencyTier: TungaUrgencyTier;
  slaHours: number;
  monsoonAdjusted: boolean;
  aiHazardsDetected: string[];
}

@Injectable()
export class ShivamoggaGisRouterService {
  public monsoonModeEnabled = false;

  assertWithinShivamoggaGeofence(lat: number, lng: number): void {
    if (
      lat < SHIVAMOGGA_GEOFENCE.minLat ||
      lat > SHIVAMOGGA_GEOFENCE.maxLat ||
      lng < SHIVAMOGGA_GEOFENCE.minLng ||
      lng > SHIVAMOGGA_GEOFENCE.maxLng
    ) {
      throw new BilingualHttpException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'OUTSIDE_SHIVAMOGGA_GEOFENCE',
        'Coordinates fall outside Shivamogga agglomeration bounds (13.85-14.00N, 75.50-75.65E)',
        'ನಿರ್ದೇಶಾಂಕಗಳು ಶಿವಮೊಗ್ಗ ನಗರ ವ್ಯಾಪ್ತಿಯ ಹೊರಗಿವೆ',
      );
    }
  }

  resolveWard(lat: number, lng: number): TungaWardSeed {
    this.assertWithinShivamoggaGeofence(lat, lng);
    const polyMatches = TUNGA_35_WARDS.filter((w) =>
      pointInRing(lng, lat, w.polygon),
    );
    const candidates = polyMatches.length > 0 ? polyMatches : TUNGA_35_WARDS;

    let best = candidates[0];
    let bestDist = Number.POSITIVE_INFINITY;
    for (const w of candidates) {
      const d = haversineMeters(lat, lng, w.centroidLat, w.centroidLng);
      if (d < bestDist) {
        bestDist = d;
        best = w;
      }
    }
    return best;
  }

  routeGrievance(params: {
    lat: number;
    lng: number;
    category: string;
    subcategory?: string;
    title: string;
    description: string;
    voiceTranscript?: string;
  }): TungaRoutingDecision {
    const ward = this.resolveWard(params.lat, params.lng);
    const combined = `${params.category} ${params.subcategory ?? ''} ${params.title} ${params.description} ${params.voiceTranscript ?? ''}`.toLowerCase();

    let agencyId: TungaAgencyId = 'SMC_ENG';
    let urgencyTier: TungaUrgencyTier = 'P2_NORMAL';
    let slaHours = 72;
    const hazards: string[] = [];

    // AI + Rule Hazard Detection
    if (
      combined.includes('live wire') ||
      combined.includes('snapped wire') ||
      combined.includes('broken wire') ||
      combined.includes('transformer spark') ||
      combined.includes('ಜೀವಂತ ತಂತಿ')
    ) {
      agencyId = 'MESCOM_CSD';
      urgencyTier = 'P0_LIFE_SAFETY';
      slaHours = 2;
      hazards.push('ELECTRICAL_LIFE_SAFETY');
    } else if (
      combined.includes('tunga flood') ||
      combined.includes('gajanur') ||
      combined.includes('inundation') ||
      combined.includes('ಪ್ರವಾಹ')
    ) {
      agencyId = 'DC_DISASTER';
      urgencyTier = 'P0_LIFE_SAFETY';
      slaHours = 1;
      hazards.push('FLOOD_LIFE_SAFETY');
    } else if (
      combined.includes('open manhole') ||
      combined.includes('manhole overflow') ||
      combined.includes('raw sewage') ||
      combined.includes('kuwsdb') ||
      combined.includes('mandli') ||
      combined.includes('water main') ||
      combined.includes('ಮ್ಯಾನ್‌ಹೋಲ್')
    ) {
      agencyId = 'KUWSDB_TUNGA';
      urgencyTier = combined.includes('open manhole') || combined.includes('raw sewage')
        ? 'P0_LIFE_SAFETY'
        : 'P1_HIGH';
      slaHours = 6;
      if (urgencyTier === 'P0_LIFE_SAFETY') hazards.push('OPEN_MANHOLE_HAZARD');
    } else if (
      combined.includes('tree fell') ||
      combined.includes('fallen tree') ||
      combined.includes('branch')
    ) {
      agencyId = 'SMC_HORT';
      const roadBlocked = combined.includes('road blocked') || combined.includes('tree fell on road');
      urgencyTier = roadBlocked ? 'P0_LIFE_SAFETY' : 'P2_NORMAL';
      slaHours = roadBlocked ? 4 : 48;
      if (roadBlocked) hazards.push('ROAD_OBSTRUCTION_TREE');
    } else if (
      combined.includes('smart led') ||
      combined.includes('smart streetlight') ||
      combined.includes('iccc') ||
      combined.includes('smart market') ||
      combined.includes('sscl')
    ) {
      agencyId = 'SSCL_ICCC';
      urgencyTier = 'P2_NORMAL';
      slaHours = 24;
    } else if (
      combined.includes('garbage') ||
      combined.includes('auto-tipper') ||
      combined.includes('black spot') ||
      combined.includes('stray') ||
      combined.includes('fogging')
    ) {
      agencyId = 'SMC_SWM';
      urgencyTier = 'P2_NORMAL';
      slaHours = 24;
    } else if (
      combined.includes('suda') ||
      ward.wardId.startsWith('SUDA-')
    ) {
      agencyId = 'SUDA';
      urgencyTier = 'P3_MAINTENANCE';
      slaHours = 72;
    } else if (
      combined.includes('traffic signal') ||
      combined.includes('illegal parking') ||
      combined.includes('city bus')
    ) {
      agencyId = 'SMG_TRAFFIC';
      urgencyTier = combined.includes('signal') ? 'P1_HIGH' : 'P2_NORMAL';
      slaHours = combined.includes('signal') ? 12 : 24;
    } else if (
      combined.includes('encroachment') ||
      combined.includes('khata') ||
      combined.includes('trade license')
    ) {
      agencyId = 'SMC_TP_REV';
      urgencyTier = 'P3_MAINTENANCE';
      slaHours = 72;
    } else if (
      combined.includes('power outage') ||
      combined.includes('mescom') ||
      combined.includes('transformer')
    ) {
      agencyId = 'MESCOM_CSD';
      urgencyTier = 'P1_HIGH';
      slaHours = 12;
    }

    let monsoonAdjusted = false;
    if (this.monsoonModeEnabled && TUNGA_AGENCIES[agencyId].monsoonSensitive) {
      slaHours = Math.max(1, Math.floor(slaHours / 2));
      monsoonAdjusted = true;
    }

    return {
      ward,
      agencyId,
      departmentCode: agencyId,
      urgencyTier,
      slaHours,
      monsoonAdjusted,
      aiHazardsDetected: hazards,
    };
  }
}
