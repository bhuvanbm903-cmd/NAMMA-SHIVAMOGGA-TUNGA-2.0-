import { TungaAgencyId, TungaUrgencyTier } from '../src/tunga/gis/shivamogga-gis.data';
export type TungaStatus = 'SUBMITTED' | 'AUTO_ROUTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'PROOF_SUBMITTED' | 'CITIZEN_VERIFIED' | 'REOPENED' | 'ESCALATED' | 'CLOSED';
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
export declare function computeMultilingualEmbedding(text: string): number[];
export declare function cosineSimilarity(a: number[], b: number[]): number;
export declare function computeAuditRowHash(prevHash: string, entry: Omit<TungaAuditLedgerEntry, 'prevRowHash' | 'rowHash'>): string;
export declare function buildSeed30Grievances(now?: Date): TungaGrievanceEntity[];
