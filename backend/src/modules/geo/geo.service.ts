import { HttpStatus, Injectable } from '@nestjs/common';
import { BilingualHttpException } from '@/common/errors/api-error';
import { PrismaService } from '@/common/prisma/prisma.service';

export interface WardLookupResult {
  id: string;
  wardNumber: number;
  zoneId: string;
  zoneCode: string;
  nameEn: string;
  nameKn: string;
}

export interface WardPolygonSample {
  id: string;
  wardNumber: number;
  zoneId: string;
  zoneCode: string;
  nameEn: string;
  nameKn: string;
  ring: [number, number][]; // [lng, lat]
  centroidLat: number;
  centroidLng: number;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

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

export abstract class IGeoStore {
  abstract lookupWard(lat: number, lng: number): Promise<WardLookupResult | null>;
  abstract listWards(): Promise<WardPolygonSample[]>;
  abstract upsertWardFromGeoJson(input: {
    wardNumber: number;
    zoneId: string;
    nameEn: string;
    nameKn: string;
    ring: [number, number][];
    centroidLat: number;
    centroidLng: number;
  }): Promise<WardPolygonSample>;
}

@Injectable()
export class PrismaGeoStore extends IGeoStore {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async lookupWard(lat: number, lng: number): Promise<WardLookupResult | null> {
    const rows = await this.prisma.$queryRaw<WardLookupResult[]>`
      SELECT
        w.id,
        w.ward_number AS "wardNumber",
        w.zone_id AS "zoneId",
        z.code AS "zoneCode",
        w.name_en AS "nameEn",
        w.name_kn AS "nameKn"
      FROM wards w
      JOIN zones z ON z.id = w.zone_id
      WHERE w.deleted_at IS NULL
        AND w.boundary IS NOT NULL
        AND ST_Contains(w.boundary, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326))
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  async listWards(): Promise<WardPolygonSample[]> {
    const rows = await this.prisma.ward.findMany({
      where: { deletedAt: null },
      include: { zone: true },
      orderBy: { wardNumber: 'asc' },
    });
    return rows.map((w) => ({
      id: w.id,
      wardNumber: w.wardNumber,
      zoneId: w.zoneId,
      zoneCode: w.zone.code,
      nameEn: w.nameEn,
      nameKn: w.nameKn,
      ring: [],
      centroidLat: w.centroidLat,
      centroidLng: w.centroidLng,
    }));
  }

  async upsertWardFromGeoJson(input: {
    wardNumber: number;
    zoneId: string;
    nameEn: string;
    nameKn: string;
    ring: [number, number][];
    centroidLat: number;
    centroidLng: number;
  }): Promise<WardPolygonSample> {
    const wktRing = input.ring.map(([x, y]) => `${x} ${y}`).join(', ');
    const wkt = `MULTIPOLYGON(((${wktRing})))`;
    const ward = await this.prisma.ward.upsert({
      where: { wardNumber: input.wardNumber },
      update: {
        zoneId: input.zoneId,
        nameEn: input.nameEn,
        nameKn: input.nameKn,
        centroidLat: input.centroidLat,
        centroidLng: input.centroidLng,
        deletedAt: null,
      },
      create: {
        wardNumber: input.wardNumber,
        zoneId: input.zoneId,
        nameEn: input.nameEn,
        nameKn: input.nameKn,
        centroidLat: input.centroidLat,
        centroidLng: input.centroidLng,
      },
      include: { zone: true },
    });

    await this.prisma.$executeRaw`
      UPDATE wards
      SET boundary = ST_GeomFromText(${wkt}, 4326)
      WHERE id = ${ward.id}::uuid
    `;

    return {
      id: ward.id,
      wardNumber: ward.wardNumber,
      zoneId: ward.zoneId,
      zoneCode: ward.zone.code,
      nameEn: ward.nameEn,
      nameKn: ward.nameKn,
      ring: input.ring,
      centroidLat: ward.centroidLat,
      centroidLng: ward.centroidLng,
    };
  }
}

@Injectable()
export class InMemoryGeoStore extends IGeoStore {
  private readonly wards: WardPolygonSample[] = [
    {
      id: 'ward-12',
      wardNumber: 12,
      zoneId: 'zone-north',
      zoneCode: 'ZONE_NORTH',
      nameEn: 'Vidyanagar (Sample Ward 12)',
      nameKn: 'ವಿದ್ಯಾನಗರ (ಮಾದರಿ ವಾರ್ಡ್ 12)',
      ring: [
        [75.576, 13.932],
        [75.586, 13.932],
        [75.586, 13.941],
        [75.576, 13.941],
        [75.576, 13.932],
      ],
      centroidLat: 13.9365,
      centroidLng: 75.581,
    },
    {
      id: 'ward-17',
      wardNumber: 17,
      zoneId: 'zone-central',
      zoneCode: 'ZONE_CENTRAL',
      nameEn: 'Gopi Circle Central (Sample Ward 17)',
      nameKn: 'ಗೋಪಿ ವೃತ್ತ ಕೇಂದ್ರ (ಮಾದರಿ ವಾರ್ಡ್ 17)',
      ring: [
        [75.563, 13.924],
        [75.573, 13.924],
        [75.573, 13.932],
        [75.563, 13.932],
        [75.563, 13.924],
      ],
      centroidLat: 13.9288,
      centroidLng: 75.5681,
    },
  ];

  async lookupWard(lat: number, lng: number): Promise<WardLookupResult | null> {
    const match = this.wards.find((w) => pointInRing(lng, lat, w.ring));
    if (!match) return null;
    return {
      id: match.id,
      wardNumber: match.wardNumber,
      zoneId: match.zoneId,
      zoneCode: match.zoneCode,
      nameEn: match.nameEn,
      nameKn: match.nameKn,
    };
  }

  async listWards(): Promise<WardPolygonSample[]> {
    return [...this.wards];
  }

  async upsertWardFromGeoJson(input: {
    wardNumber: number;
    zoneId: string;
    nameEn: string;
    nameKn: string;
    ring: [number, number][];
    centroidLat: number;
    centroidLng: number;
  }): Promise<WardPolygonSample> {
    const existing = this.wards.find((w) => w.wardNumber === input.wardNumber);
    if (existing) {
      Object.assign(existing, input);
      return existing;
    }
    const created: WardPolygonSample = {
      id: `ward-${input.wardNumber}`,
      wardNumber: input.wardNumber,
      zoneId: input.zoneId,
      zoneCode: `ZONE_${input.zoneId.toUpperCase()}`,
      nameEn: input.nameEn,
      nameKn: input.nameKn,
      ring: input.ring,
      centroidLat: input.centroidLat,
      centroidLng: input.centroidLng,
    };
    this.wards.push(created);
    return created;
  }
}

@Injectable()
export class GeoService {
  constructor(private readonly geoStore: IGeoStore) {}

  async resolveWardOrThrow(lat: number, lng: number): Promise<WardLookupResult> {
    const ward = await this.geoStore.lookupWard(lat, lng);
    if (!ward) {
      throw new BilingualHttpException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'OUTSIDE_CITY_BOUNDARY',
        'Coordinates fall outside Shivamogga City municipal ward boundaries',
        'ನಿರ್ದೇಶಾಂಕಗಳು ಶಿವಮೊಗ್ಗ ನಗರ ವಾರ್ಡ್ ಗಡಿಯ ಹೊರಗಿವೆ',
      );
    }
    return ward;
  }

  listWards(): Promise<WardPolygonSample[]> {
    return this.geoStore.listWards();
  }

  upsertWard(input: {
    wardNumber: number;
    zoneId: string;
    nameEn: string;
    nameKn: string;
    ring: [number, number][];
    centroidLat: number;
    centroidLng: number;
  }): Promise<WardPolygonSample> {
    return this.geoStore.upsertWardFromGeoJson(input);
  }
}
