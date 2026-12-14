import { RoleCode } from '@prisma/client';

export interface ActiveScopePosting {
  postingId: string;
  role: RoleCode;
  departmentId: string;
  wardId: string | null;
  zoneId: string | null;
}

export interface AuthenticatedActor {
  userId: string;
  roles: RoleCode[];
  postings: ActiveScopePosting[];
  preferredLang: 'kn' | 'en';
  sessionId: string;
}

export interface TokenPairResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: {
    id: string;
    name: string;
    preferredLang: 'kn' | 'en';
    roles: RoleCode[];
  };
}
