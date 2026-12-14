export type AppLanguage = 'kn' | 'en' | 'hi';

export type ServerRole =
  | 'citizen'
  | 'field_worker'
  | 'ward_engineer'
  | 'department_head'
  | 'commissioner'
  | 'super_admin';

export type UserRole =
  | ServerRole
  | 'CITIZEN'
  | 'WARD_ENGINEER'
  | 'AGENCY_NODAL'
  | 'COMMISSIONER_ADMIN';

export type AgencyId =
  | 'SMC'
  | 'SSCL'
  | 'MESCOM'
  | 'KUWSDB'
  | 'SUDA'
  | 'TRAFFIC_KSRTC'
  | 'DISASTER_CELL';

export type DepartmentId =
  | 'SMC_ENGINEERING'
  | 'SMC_SWM'
  | 'SMC_HORTICULTURE'
  | 'SMC_REVENUE'
  | 'SSCL_SMART_CITY'
  | 'MESCOM_POWER'
  | 'KUWSDB_WATER'
  | 'SUDA_PLANNING'
  | 'TRAFFIC_TRANSIT'
  | 'DISASTER_MONSOON';

export type UrgencyTier = 'P0' | 'P1' | 'P2' | 'P3';

export type TicketStatus =
  | 'SUBMITTED'
  | 'ROUTED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'PROOF_SUBMITTED'
  | 'CITIZEN_VERIFIED'
  | 'REOPENED'
  | 'ESCALATED';

export type EscalationTier = 1 | 2 | 3;

export type IssueCategoryId =
  | 'pothole'
  | 'road_damage'
  | 'footpath_damage'
  | 'swd_drain'
  | 'garbage_missed'
  | 'black_spot_dumping'
  | 'open_burning'
  | 'stray_animals'
  | 'fallen_tree'
  | 'park_upkeep'
  | 'encroachment'
  | 'smart_streetlight'
  | 'iccc_cctv'
  | 'smart_market'
  | 'smart_bus_shelter'
  | 'live_wire'
  | 'power_outage'
  | 'transformer_fault'
  | 'tilted_pole'
  | 'water_leak'
  | 'water_supply_gap'
  | 'contaminated_water'
  | 'ugd_overflow'
  | 'tunga_sewage'
  | 'suda_layout_issue'
  | 'traffic_signal'
  | 'illegal_parking'
  | 'bus_stop_damage'
  | 'flood_waterlogging';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface LocalizedText {
  en: string;
  kn: string;
  hi: string;
}

export interface CorporatorInfo {
  name: string;
  nameKn: string;
  phone: string;
  wardEngineer: string;
  wardEngineerPhone: string;
  healthInspector: string;
  healthInspectorPhone: string;
}

export interface WaterSchedule {
  days: LocalizedText;
  window: string;
  source: LocalizedText;
  nextReleaseLabel: LocalizedText;
}

export interface WardRegistry {
  wardId: number; // 1..35
  nameEn: string;
  nameKn: string;
  nameHi: string;
  localities: string[];
  centroid: GeoPoint;
  polygon: GeoPoint[];
  smcZone: 'North' | 'South' | 'Central' | 'East';
  mescomSubDiv: 'CSD-1 (Durgigudi)' | 'CSD-2 (Vidyanagar)' | 'CSD-3 (Mandli-Gopala)';
  corporatorInfo: CorporatorInfo;
  waterSchedule: WaterSchedule;
  autoTipperWindow: string;
  resolutionRatePct: number;
  avgSlaHours: number;
  pendingCount: number;
}

export interface MediaAttachment {
  id: string;
  kind: 'photo' | 'video' | 'audio';
  dataUrl: string;
  previewUrl?: string;
  url?: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  capturedAtEpoch: number;
  captureSource: 'live_camera' | 'gallery' | 'voice_recorder' | 'video_recorder';
  durationSeconds?: number;
  exifLat?: number;
  exifLng?: number;
  transcript?: string;
}

export interface AuditEvent {
  eventId: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole | 'SYSTEM';
  actionType:
    | 'CREATED'
    | 'AUTO_ROUTED'
    | 'ASSIGNED'
    | 'IN_PROGRESS'
    | 'PROOF_SUBMITTED'
    | 'CITIZEN_VERIFIED'
    | 'REOPENED'
    | 'ESCALATED'
    | 'SLA_BREACH_ESCALATED'
    | 'UPVOTED'
    | 'PRIORITY_BOOSTED';
  timestampEpoch: number;
  gpsVerifiedDistanceMeters?: number;
  notes: string;
}

export interface ProofOfWorkSubmission {
  afterMedia: MediaAttachment[];
  gpsPoint: GeoPoint;
  distanceFromOriginalMeters: number;
  remarks: string;
  crewLog: string;
  submittedByUid: string;
  submittedByName: string;
  submittedAtEpoch: number;
}

export interface GrievanceTicket {
  ticketId: string;
  creatorUid: string;
  creatorName: string;
  isAnonymous: boolean;
  isDemo?: boolean;
  agencyId: AgencyId;
  department: DepartmentId;
  category: IssueCategoryId;
  urgencyTier: UrgencyTier;
  title: string;
  description: string;
  addressLabel: string;
  landmark: string;
  localizedTitle?: LocalizedText;
  localizedDescription?: LocalizedText;
  localizedLandmark?: LocalizedText;
  mediaBefore: MediaAttachment[];
  mediaAfter: MediaAttachment[];
  proofSubmission?: ProofOfWorkSubmission;
  geoPoint: GeoPoint;
  wardId: number;
  status: TicketStatus;
  createdAtEpoch: number;
  updatedAtEpoch: number;
  slaDeadlineEpoch: number;
  verificationDeadlineEpoch?: number; // 72-hour window after PROOF_SUBMITTED
  escalationTier: EscalationTier;
  assignedOfficerName: string;
  assignedOfficerRole: string;
  duplicateClusterId?: string;
  upvoteCount: number;
  upvotedByUids: string[];
  citizenRating?: number;
  citizenFeedback?: string;
  departmentId?: string;
  ownerId?: string;
  assignedWorkerId?: string | null;
  comments?: {
    id: string;
    authorId: string;
    authorName: string;
    authorRole: string;
    body: string;
    createdAtEpoch: number;
  }[];
  auditTimeline: AuditEvent[];
}

export interface CivicBroadcast {
  broadcastId: string;
  agencyId: AgencyId;
  targetWards: number[]; // empty = all 35 wards
  severity: 'info' | 'warning' | 'critical';
  titleEn: string;
  titleKn: string;
  titleHi: string;
  bodyEn: string;
  bodyKn: string;
  bodyHi: string;
  issuedAtEpoch: number;
  expiresAtEpoch: number;
}

export interface DpdpConsentState {
  accepted: boolean;
  gpsEnabled: boolean;
  cameraMediaEnabled: boolean;
  anonymousDefault: boolean;
  acceptedAtEpoch?: number;
}

export interface UserSession {
  uid: string;
  username?: string;
  name: string;
  phone: string;
  role: UserRole;
  departmentId?: string | null;
  assignedWardId: number;
  assignedAgencyId?: AgencyId;
  isDemo?: boolean;
  mustChangePassword?: boolean;
  isGuestEmergency?: boolean;
  biometricLocked: boolean;
}

export interface DepartmentRecord {
  id: string;
  code: string;
  nameEn: string;
  nameKn: string;
  headUserId: string | null;
  isActive: boolean;
}

export interface CategoryRecord {
  id: string;
  departmentId: string;
  code: string;
  nameEn: string;
  nameKn: string;
  urgencyTier: UrgencyTier;
  slaHours: number;
  isActive: boolean;
}

export interface WardCatalogRecord {
  wardNumber: number;
  nameEn: string;
  nameKn: string;
  zone: string;
  isActive: boolean;
}

export interface AdminUserRecord {
  id: string;
  username: string;
  fullName: string;
  phone: string | null;
  role: ServerRole;
  departmentId: string | null;
  wardId: number | null;
  isDemo?: boolean;
  isBlocked: boolean;
  mustChangePassword: boolean;
  failedAttempts: number;
  createdAt: number;
}

export interface AuditLogRecord {
  id: string;
  actorUserId: string | null;
  actorUsername: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValue: unknown;
  newValue: unknown;
  createdAt: number;
}

export interface AgencyMetadata {
  id: AgencyId;
  shortName: string;
  name: LocalizedText;
  helpline: string;
  portalUrl?: string;
  nodalOffice: LocalizedText;
  accentColor: string;
}

export interface OfflineDraft {
  draftId: string;
  category?: IssueCategoryId;
  title: string;
  description: string;
  geoPoint: GeoPoint;
  wardId: number;
  addressLabel: string;
  landmark: string;
  isAnonymous: boolean;
  mediaBefore: MediaAttachment[];
  savedAtEpoch: number;
}

export interface RoutingResult {
  wardId: number;
  agencyId: AgencyId;
  department: DepartmentId;
  category: IssueCategoryId;
  urgencyTier: UrgencyTier;
  slaHours: number;
  assignedOfficerRole: string;
  confidence: number;
  isLifeSafety: boolean;
}

export interface DuplicateMatch {
  ticket: GrievanceTicket;
  distanceMeters: number;
  semanticScore: number;
}
