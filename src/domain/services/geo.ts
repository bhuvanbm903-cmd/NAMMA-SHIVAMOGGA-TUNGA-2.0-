import type { GeoPoint, WardRegistry } from '../models/types';

export const SHIVAMOGGA_BOUNDS = {
  minLat: 13.85,
  maxLat: 14.00,
  minLng: 75.50,
  maxLng: 75.65,
  center: { lat: 13.9299, lng: 75.5681 } as GeoPoint,
} as const;

const EARTH_RADIUS_METERS = 6371000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes exact Haversine distance in meters between two WGS84 coordinates.
 */
export function haversineDistanceMeters(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Checks whether coordinates lie inside Shivamogga municipal geofence.
 */
export function isWithinShivamoggaGeofence(point: GeoPoint): boolean {
  return (
    point.lat >= SHIVAMOGGA_BOUNDS.minLat &&
    point.lat <= SHIVAMOGGA_BOUNDS.maxLat &&
    point.lng >= SHIVAMOGGA_BOUNDS.minLng &&
    point.lng <= SHIVAMOGGA_BOUNDS.maxLng
  );
}

/**
 * Clamps any coordinate pair into the Shivamogga municipal bounds.
 */
export function clampToShivamoggaBounds(point: GeoPoint): GeoPoint {
  return {
    lat: Math.min(SHIVAMOGGA_BOUNDS.maxLat, Math.max(SHIVAMOGGA_BOUNDS.minLat, point.lat)),
    lng: Math.min(SHIVAMOGGA_BOUNDS.maxLng, Math.max(SHIVAMOGGA_BOUNDS.minLng, point.lng)),
  };
}

/**
 * Ray-casting point-in-polygon test against a ward boundary polygon.
 */
export function isPointInPolygon(point: GeoPoint, polygon: GeoPoint[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;

    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Resolves the exact Ward (1..35) using polygon containment first,
 * falling back to nearest ward centroid inside Shivamogga bounds.
 */
export function resolveWardForLocation(
  point: GeoPoint,
  wards: WardRegistry[],
): WardRegistry {
  const clamped = clampToShivamoggaBounds(point);
  const polygonMatches = wards.filter((w) => isPointInPolygon(clamped, w.polygon));
  const candidates = polygonMatches.length > 0 ? polygonMatches : wards;

  let nearest = candidates[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const ward of candidates) {
    const d = haversineDistanceMeters(clamped, ward.centroid);
    if (d < bestDist) {
      bestDist = d;
      nearest = ward;
    }
  }
  return nearest;
}

/**
 * Reverse-geocodes a coordinate within Shivamogga into a realistic street & landmark.
 */
export function reverseGeocodeShivamogga(
  point: GeoPoint,
  wards: WardRegistry[],
): { ward: WardRegistry; addressLabel: string; landmark: string } {
  const ward = resolveWardForLocation(point, wards);
  const locality = ward.localities[0] ?? ward.nameEn;
  const landmark = ward.localities[1]
    ? `Near ${ward.localities[1]}, ${ward.nameEn}`
    : `${ward.nameEn} Main Road`;
  return {
    ward,
    addressLabel: `${locality}, Ward ${ward.wardId} (${ward.nameEn}), Shivamogga 577201`,
    landmark,
  };
}
