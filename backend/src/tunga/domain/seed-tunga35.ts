import * as crypto from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import {
  TUNGA_35_WARDS,
  TungaAgencyId,
  TungaUrgencyTier,
} from '../gis/shivamogga-gis.data';

export type TungaStatus =
  | 'SUBMITTED'
  | 'AUTO_ROUTED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PROOF_SUBMITTED'
  | 'CITIZEN_VERIFIED'
  | 'REOPENED'
  | 'ESCALATED'
  | 'CLOSED';

export interface TungaMediaItem {
  id: string;
  grievanceId: string;
  stage: 'BEFORE' | 'AFTER_PROOF';
  storageKey: string;
  blurredStorageKey: string;
  sha256Hash: string;
  exifLat: number;
  exifLng: number;
  exifCapturedAt: string;
  gpsDistanceMeters: number | null;
  captureAttestationValid: boolean;
}

export interface TungaAuditLedgerEntry {
  id: string;
  grievanceId: string;
  actorId: string | null;
  actorRole: string;
  fromStatus: TungaStatus | null;
  toStatus: TungaStatus;
  actionType: string;
  metadataJson: Record<string, unknown>;
  prevRowHash: string;
  rowHash: string;
  createdAt: string;
}

export interface TungaGrievanceEntity {
  id: string;
  trackingCode: string;
  creatorId: string | null;
  isAnonymous: boolean;
  agencyId: TungaAgencyId;
  departmentCode: string;
  category: string;
  urgencyTier: TungaUrgencyTier;
  status: TungaStatus;
  latitude: number;
  longitude: number;
  wardId: string;
  addressText: string;
  landmark: string;
  title: string;
  description: string;
  voiceTranscript: string | null;
  detectedLanguage: 'kn' | 'en' | 'hi';
  embedding: number[];
  duplicateClusterId: string | null;
  upvoteCount: number;
  upvoterIds: string[];
  priorityScore: number;
  assignedOfficerId: string | null;
  escalationTier: number;
  slaDeadlineAt: string;
  proofSubmittedAt: string | null;
  citizenVerifyDeadlineAt: string | null;
  reopenCount: number;
  citizenRating: number | null;
  media: TungaMediaItem[];
  auditLogs: TungaAuditLedgerEntry[];
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

const SAMPLE_TEMPLATES: {
  wardNum: number;
  agencyId: TungaAgencyId;
  category: string;
  urgency: TungaUrgencyTier;
  status: TungaStatus;
  title: string;
  landmark: string;
}[] = [
  { wardNum: 17, agencyId: 'SMC_ENG', category: 'pothole', urgency: 'P2_NORMAL', status: 'PROOF_SUBMITTED', title: 'Deep pothole near Gopi Circle bus bay', landmark: 'Gopi Circle B.H. Road' },
  { wardNum: 7, agencyId: 'MESCOM_CSD', category: 'transformer_fault', urgency: 'P0_LIFE_SAFETY', status: 'IN_PROGRESS', title: 'Transformer sparking on 100 Feet Road, Vinoba Nagar', landmark: 'Vinoba Nagar 100 Ft Cross' },
  { wardNum: 28, agencyId: 'KUWSDB_TUNGA', category: 'water_main_leak', urgency: 'P1_HIGH', status: 'ASSIGNED', title: 'Burst drinking water main near Krishnarajendra WTP, Mandli', landmark: 'Mandli WTP Road' },
  { wardNum: 19, agencyId: 'SSCL_ICCC', category: 'smart_streetlight', urgency: 'P2_NORMAL', status: 'PROOF_SUBMITTED', title: 'Smart LED streetlight bank dark in Gandhi Bazaar Smart Market', landmark: 'Gandhi Bazaar Smart Arch' },
  { wardNum: 10, agencyId: 'SMC_ENG', category: 'pothole', urgency: 'P2_NORMAL', status: 'IN_PROGRESS', title: 'Road crater near Usha Nursing Home Cross, Savalanga Road', landmark: 'Savalanga Road' },
  { wardNum: 29, agencyId: 'DC_DISASTER', category: 'flood_waterlogging', urgency: 'P0_LIFE_SAFETY', status: 'ESCALATED', title: 'Tunga floodplain waterlogging in Urgadur low-lying belt', landmark: 'Urgadur Bridge' },
  { wardNum: 12, agencyId: 'SMC_SWM', category: 'garbage_missed', urgency: 'P2_NORMAL', status: 'ASSIGNED', title: 'Garbage auto-tipper missed 3rd Cross, Vidyanagar', landmark: 'Vidyanagar 3rd Cross' },
  { wardNum: 14, agencyId: 'SMC_HORT', category: 'fallen_tree', urgency: 'P1_HIGH', status: 'CITIZEN_VERIFIED', title: 'Fallen tree branch cleared on Durgigudi 2nd Cross', landmark: 'Durgigudi Park Extension' },
  { wardNum: 18, agencyId: 'SMG_TRAFFIC', category: 'traffic_signal', urgency: 'P1_HIGH', status: 'ASSIGNED', title: 'Signal controller blinking amber at Amir Ahmed Circle', landmark: 'Amir Ahmed Circle' },
  { wardNum: 25, agencyId: 'KUWSDB_TUNGA', category: 'tunga_sewage', urgency: 'P0_LIFE_SAFETY', status: 'IN_PROGRESS', title: 'UGD manhole overflow near Kote Anjaneya bank', landmark: 'Kote Tunga Steps' },
  { wardNum: 1, agencyId: 'SUDA', category: 'suda_layout', urgency: 'P3_MAINTENANCE', status: 'AUTO_ROUTED', title: 'SUDA civic amenity park fence damaged in Navule', landmark: 'Navule Krishi Cross' },
  { wardNum: 2, agencyId: 'SMC_SWM', category: 'black_spot', urgency: 'P2_NORMAL', status: 'ASSIGNED', title: 'Black-spot waste dumping near Bommanakatte KHB', landmark: 'KHB Colony Cross' },
  { wardNum: 3, agencyId: 'MESCOM_CSD', category: 'tilted_pole', urgency: 'P1_HIGH', status: 'IN_PROGRESS', title: 'Tilted 11kV electric pole near Kashipura railway gate', landmark: 'Kashipura Gate' },
  { wardNum: 4, agencyId: 'SMC_ENG', category: 'swd_drain', urgency: 'P2_NORMAL', status: 'ASSIGNED', title: 'Storm water drain silted at Sominkoppa circle', landmark: 'Sominkoppa Circle' },
  { wardNum: 5, agencyId: 'SMG_TRAFFIC', category: 'bus_shelter', urgency: 'P3_MAINTENANCE', status: 'AUTO_ROUTED', title: 'Damaged bus shelter roof at Gadikoppa NH-206', landmark: 'Gadikoppa Stop' },
  { wardNum: 6, agencyId: 'KUWSDB_TUNGA', category: 'water_gap', urgency: 'P2_NORMAL', status: 'ASSIGNED', title: 'Low water pressure in Alkola Police Quarters lane', landmark: 'Alkola Circle' },
  { wardNum: 8, agencyId: 'SMC_ENG', category: 'footpath_damage', urgency: 'P3_MAINTENANCE', status: 'ASSIGNED', title: 'Broken footpath slabs in Gopala Main Road', landmark: 'Gopala 100 Ft Cross' },
  { wardNum: 9, agencyId: 'SMC_HORT', category: 'park_upkeep', urgency: 'P3_MAINTENANCE', status: 'CITIZEN_VERIFIED', title: 'Kuvempu Nagar park walkway lights repaired', landmark: 'Kuvempu Nagar Park' },
  { wardNum: 11, agencyId: 'SSCL_ICCC', category: 'iccc_cctv', urgency: 'P2_NORMAL', status: 'IN_PROGRESS', title: 'ICCC CCTV pole offline near Jayanagar Tank Road', landmark: 'Jayanagar 1st Cross' },
  { wardNum: 13, agencyId: 'SMC_TP_REV', category: 'encroachment', urgency: 'P3_MAINTENANCE', status: 'ASSIGNED', title: 'Footpath encroachment near Basavanagudi 5th Cross', landmark: 'Basavanagudi Park' },
  { wardNum: 15, agencyId: 'MESCOM_CSD', category: 'power_outage', urgency: 'P1_HIGH', status: 'ASSIGNED', title: 'Frequent voltage fluctuation on Jail Road', landmark: 'Jail Road Main' },
  { wardNum: 16, agencyId: 'SMC_SWM', category: 'stray_animals', urgency: 'P2_NORMAL', status: 'ASSIGNED', title: 'Stray cattle congregation near Tilak Nagar field', landmark: 'Science Field Rd' },
  { wardNum: 20, agencyId: 'SMC_ENG', category: 'swd_drain', urgency: 'P2_NORMAL', status: 'IN_PROGRESS', title: 'Culvert slab cracked in Lashkar Mohalla old market', landmark: 'Old Market Rd' },
  { wardNum: 21, agencyId: 'SMG_TRAFFIC', category: 'illegal_parking', urgency: 'P2_NORMAL', status: 'ASSIGNED', title: 'Ambulance bottleneck outside McGann Hospital gate', landmark: 'Mission Compound' },
  { wardNum: 22, agencyId: 'KUWSDB_TUNGA', category: 'turbid_water', urgency: 'P1_HIGH', status: 'ASSIGNED', title: 'Turbid morning tap water in Rajarajeshwari Nagar', landmark: 'Shantiniketan Cross' },
  { wardNum: 23, agencyId: 'SMC_ENG', category: 'pothole', urgency: 'P2_NORMAL', status: 'ASSIGNED', title: 'Pothole cluster on RML Nagar 2nd Stage main road', landmark: 'Tunga Canal Rd' },
  { wardNum: 24, agencyId: 'SMC_SWM', category: 'open_burning', urgency: 'P1_HIGH', status: 'IN_PROGRESS', title: 'Open waste burning near Millaghatta industrial edge', landmark: 'Millaghatta Cross' },
  { wardNum: 27, agencyId: 'DC_DISASTER', category: 'flood_waterlogging', urgency: 'P0_LIFE_SAFETY', status: 'IN_PROGRESS', title: 'Low-lying drain backflow alert in Hosamane', landmark: 'Hosamane River Belt' },
  { wardNum: 31, agencyId: 'SSCL_ICCC', category: 'smart_streetlight', urgency: 'P2_NORMAL', status: 'ASSIGNED', title: 'LED feeder timer drift in Ravindra Nagar', landmark: 'Ravindra Nagar East' },
  { wardNum: 34, agencyId: 'KUWSDB_TUNGA', category: 'ugd_overflow', urgency: 'P1_HIGH', status: 'ASSIGNED', title: 'UGD chamber overflow near Seegehatti river road', landmark: 'Seegehatti East Bank' },
];

export function computeMultilingualEmbedding(text: string): number[] {
  const dim = 128;
  const vec = new Array<number>(dim).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);

  for (const tok of tokens) {
    const grams = [tok];
    for (let i = 0; i <= tok.length - 3; i++) {
      grams.push(tok.slice(i, i + 3));
    }
    for (const g of grams) {
      const hash = crypto.createHash('md5').update(g).digest();
      const idx = hash.readUInt16BE(0) % dim;
      const sign = hash[2] % 2 === 0 ? 1 : -1;
      vec[idx] += sign;
    }
  }

  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => +(v / norm).toFixed(6));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
  }
  return dot;
}

export function computeAuditRowHash(
  prevHash: string,
  entry: Omit<TungaAuditLedgerEntry, 'prevRowHash' | 'rowHash'>,
): string {
  const payload = JSON.stringify({
    prevHash,
    id: entry.id,
    grievanceId: entry.grievanceId,
    actorId: entry.actorId,
    actorRole: entry.actorRole,
    fromStatus: entry.fromStatus,
    toStatus: entry.toStatus,
    actionType: entry.actionType,
    metadataJson: entry.metadataJson,
    createdAt: entry.createdAt,
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function buildSeed30Grievances(now = new Date()): TungaGrievanceEntity[] {
  return SAMPLE_TEMPLATES.map((tpl, idx) => {
    const ward =
      TUNGA_35_WARDS.find((w) => w.wardNumber === tpl.wardNum) ?? TUNGA_35_WARDS[11];
    const id = uuidv4();
    const created = new Date(now.getTime() - (30 - idx) * 3600_000);
    const slaHours = tpl.urgency === 'P0_LIFE_SAFETY' ? 2 : tpl.urgency === 'P1_HIGH' ? 12 : 48;
    const slaDeadline = new Date(created.getTime() + slaHours * 3600_000);
    const proofSubmittedAt =
      tpl.status === 'PROOF_SUBMITTED'
        ? new Date(now.getTime() - 2 * 3600_000).toISOString()
        : null;
    const verifyDeadline = proofSubmittedAt
      ? new Date(new Date(proofSubmittedAt).getTime() + 72 * 3600_000).toISOString()
      : null;

    const trackingCode = `SMG-2026-W${String(ward.wardNumber).padStart(2, '0')}-${String(1001 + idx).padStart(5, '0')}`;
    const desc = `${tpl.title} reported near ${tpl.landmark} (${ward.nameEn}, Ward ${ward.wardNumber}).`;

    const auditId = uuidv4();
    const prevHash = '0'.repeat(64);
    const baseEntry: Omit<TungaAuditLedgerEntry, 'prevRowHash' | 'rowHash'> = {
      id: auditId,
      grievanceId: id,
      actorId: 'seed-citizen-1',
      actorRole: 'CITIZEN',
      fromStatus: null,
      toStatus: tpl.status,
      actionType: 'SEED_CREATED',
      metadataJson: { trackingCode, wardId: ward.wardId },
      createdAt: created.toISOString(),
    };

    return {
      id,
      trackingCode,
      creatorId: 'seed-citizen-1',
      isAnonymous: false,
      agencyId: tpl.agencyId,
      departmentCode: tpl.agencyId,
      category: tpl.category,
      urgencyTier: tpl.urgency,
      status: tpl.status,
      latitude: ward.centroidLat,
      longitude: ward.centroidLng,
      wardId: ward.wardId,
      addressText: `${tpl.landmark}, Ward ${ward.wardNumber} (${ward.nameEn}), Shivamogga`,
      landmark: tpl.landmark,
      title: tpl.title,
      description: desc,
      voiceTranscript: null,
      detectedLanguage: 'en',
      embedding: computeMultilingualEmbedding(`${tpl.title} ${desc}`),
      duplicateClusterId: null,
      upvoteCount: 3 + (idx % 15),
      upvoterIds: ['seed-citizen-1'],
      priorityScore: (tpl.urgency === 'P0_LIFE_SAFETY' ? 100 : 40) + (idx % 15),
      assignedOfficerId: `officer-ward-${ward.wardNumber}`,
      escalationTier: tpl.status === 'ESCALATED' ? 2 : 1,
      slaDeadlineAt: slaDeadline.toISOString(),
      proofSubmittedAt,
      citizenVerifyDeadlineAt: verifyDeadline,
      reopenCount: 0,
      citizenRating: tpl.status === 'CITIZEN_VERIFIED' ? 5 : null,
      media: [],
      auditLogs: [
        {
          ...baseEntry,
          prevRowHash: prevHash,
          rowHash: computeAuditRowHash(prevHash, baseEntry),
        },
      ],
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
      closedAt: tpl.status === 'CITIZEN_VERIFIED' ? now.toISOString() : null,
    };
  });
}
