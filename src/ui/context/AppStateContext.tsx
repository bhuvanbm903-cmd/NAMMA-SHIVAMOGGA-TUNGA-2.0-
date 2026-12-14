import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  HybridRestGrievanceRepository,
  type CreateTicketInput,
  type IGrievanceRepository,
  type SubmitProofInput,
} from '@/data/repositories/GrievanceRepository';
import { authClient } from '@/data/security/AuthClientService';
import { getWardById, SHIVAMOGGA_WARDS } from '@/data/seed/wards35';
import type {
  CivicBroadcast,
  DpdpConsentState,
  GeoPoint,
  GrievanceTicket,
  IssueCategoryId,
  MediaAttachment,
  OfflineDraft,
  TicketStatus,
  UserRole,
  UserSession,
  WardRegistry,
} from '@/domain/models/types';

export interface SnapFixDraftState {
  step: 1 | 2 | 3 | 4;
  photos: MediaAttachment[];
  voiceNote: MediaAttachment | null;
  videoNote: MediaAttachment | null;
  title: string;
  description: string;
  explicitCategory?: IssueCategoryId;
  pin: GeoPoint | null;
  isAnonymous: boolean;
  duplicateDismissed: boolean;
}
import type { AppTabId } from '@/ui/design-system/IosPrimitives';

interface AppStateContextValue {
  repository: IGrievanceRepository;
  wards: WardRegistry[];
  tickets: GrievanceTicket[];
  broadcasts: CivicBroadcast[];
  offlineDrafts: OfflineDraft[];
  loading: boolean;
  consent: DpdpConsentState;
  setConsent: (next: DpdpConsentState) => void;
  session: UserSession | null;
  signIn: (user: UserSession) => void;
  signOut: () => void;
  switchRole: (role: UserRole) => void;
  selectedWardId: number;
  setSelectedWardId: (wardId: number) => void;
  currentWard: WardRegistry;
  activeTab: AppTabId;
  setActiveTab: (tab: AppTabId) => void;
  selectedTicketId: string | null;
  openTicketDetail: (ticketId: string) => void;
  closeTicketDetail: () => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  largeDynamicType: boolean;
  setLargeDynamicType: (large: boolean) => void;
  offlineMode: boolean;
  setOfflineMode: (offline: boolean) => void;
  emergencyPreselect: boolean;
  setEmergencyPreselect: (val: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  createTicket: (input: CreateTicketInput) => Promise<GrievanceTicket>;
  upvoteTicket: (ticketId: string) => Promise<void>;
  transitionStatus: (ticketId: string, toStatus: TicketStatus, notes?: string) => Promise<void>;
  submitOfficialProof: (input: Omit<SubmitProofInput, 'actorUid' | 'actorName' | 'actorRole'>) => Promise<void>;
  verifyTicketFixed: (ticketId: string, rating: number, feedback?: string) => Promise<void>;
  reopenTicket: (ticketId: string, reason: string) => Promise<void>;
  saveOfflineDraft: (draft: OfflineDraft) => void;
  syncOfflineDrafts: () => Promise<number>;
  publishBroadcast: (broadcast: Omit<CivicBroadcast, 'broadcastId' | 'issuedAtEpoch'>) => Promise<void>;
  addComment: (ticketId: string, bodyText: string) => Promise<void>;
  refreshData: () => Promise<void>;
  reportDraft: SnapFixDraftState;
  setReportDraft: React.Dispatch<React.SetStateAction<SnapFixDraftState>>;
  resetReportDraft: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

const CONSENT_KEY = 'tunga2_dpdp_consent';
const SESSION_KEY = 'tunga2_session';
const THEME_KEY = 'tunga2_dark_mode';

export const AppStateProvider: React.FC<{
  repository?: IGrievanceRepository;
  initialSession?: UserSession | null;
  initialConsent?: DpdpConsentState;
  children: React.ReactNode;
}> = ({ repository: injectedRepo, initialSession, initialConsent, children }) => {
  const repository = useMemo(
    () => injectedRepo ?? new HybridRestGrievanceRepository(),
    [injectedRepo],
  );

  const [wards, setWards] = useState<WardRegistry[]>(SHIVAMOGGA_WARDS);
  const [tickets, setTickets] = useState<GrievanceTicket[]>([]);
  const [broadcasts, setBroadcasts] = useState<CivicBroadcast[]>([]);
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineDraft[]>([]);
  const [loading, setLoading] = useState(true);

  const [consent, setConsentState] = useState<DpdpConsentState>(() => {
    if (initialConsent) return initialConsent;
    try {
      const raw = localStorage.getItem(CONSENT_KEY);
      if (raw) return JSON.parse(raw) as DpdpConsentState;
    } catch {
      // ignore
    }
    return {
      accepted: false,
      gpsEnabled: true,
      cameraMediaEnabled: true,
      anonymousDefault: false,
    };
  });

  const [session, setSessionState] = useState<UserSession | null>(() => {
    if (initialSession !== undefined) return initialSession;
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) return JSON.parse(raw) as UserSession;
    } catch {
      // ignore
    }
    return null;
  });

  const [selectedWardId, setSelectedWardId] = useState<number>(12); // Ward 12 • Vidyanagar default
  const [activeTab, setActiveTab] = useState<AppTabId>('home');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [darkMode, setDarkModeState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [largeDynamicType, setLargeDynamicType] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [emergencyPreselect, setEmergencyPreselect] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [reportDraft, setReportDraft] = useState<SnapFixDraftState>(() => ({
    step: 1,
    photos: [],
    voiceNote: null,
    videoNote: null,
    title: '',
    description: '',
    explicitCategory: undefined,
    pin: null,
    isAnonymous: false,
    duplicateDismissed: false,
  }));

  const resetReportDraft = useCallback(() => {
    setReportDraft({
      step: 1,
      photos: [],
      voiceNote: null,
      videoNote: null,
      title: '',
      description: '',
      explicitCategory: undefined,
      pin: null,
      isAnonymous: false,
      duplicateDismissed: false,
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-dynamic-type',
      largeDynamicType ? 'large' : 'standard',
    );
  }, [largeDynamicType]);

  const refreshData = useCallback(async () => {
    const [w, t, b] = await Promise.all([
      repository.getWards(),
      repository.listTickets(session?.role),
      repository.listBroadcasts(),
    ]);
    setWards(w);
    setTickets(t);
    setBroadcasts(b);
    setOfflineDrafts(repository.listOfflineDrafts());
    setLoading(false);
  }, [repository, session?.role]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Verify live role/scope/block state from server on load/refresh (cookie OR keystore token)
  useEffect(() => {
    let mounted = true;
    const syncMe = async () => {
      if (offlineMode || session?.isGuestEmergency) return;
      const status = await authClient.checkSessionFromServer();
      if (!mounted) return;
      if (status.status === 'unauthorized') {
        setSessionState(null);
        try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
      } else if (status.status === 'ok') {
        setSessionState(status.user);
        setSelectedWardId(status.user.assignedWardId);
        try { localStorage.setItem(SESSION_KEY, JSON.stringify(status.user)); } catch { /* ignore */ }
      }
    };
    void syncMe();
    return () => {
      mounted = false;
    };
  }, [offlineMode]);

  // Set default home tab when role changes
  useEffect(() => {
    if (!session) return;
    const role = String(session.role).toLowerCase();
    if (role === 'super_admin' || role === 'commissioner' || role === 'commissioner_admin') {
      setActiveTab((prev) => (['admin', 'queue', 'map', 'profile'].includes(prev) ? prev : 'admin'));
    } else if (['field_worker', 'ward_engineer', 'department_head', 'agency_nodal'].includes(role)) {
      setActiveTab((prev) => (['queue', 'map', 'profile'].includes(prev) ? prev : 'queue'));
    } else {
      setActiveTab((prev) => (['home', 'report', 'track', 'civicHub', 'profile'].includes(prev) ? prev : 'home'));
    }
  }, [session?.uid, session?.role]);

  // Silent 15-min token refresh + online retry (never logs mobile user out due to offline/inactivity)
  useEffect(() => {
    const attemptRefresh = async () => {
      if (!session || session.isGuestEmergency) return;
      const tokens = await authClient.vault.loadTokens();
      if (!tokens) return;
      const res = await authClient.silentRefreshIfNeeded(offlineMode);
      if (res.revoked) {
        signOut();
      }
    };
    void attemptRefresh();
    const timer = window.setInterval(() => void attemptRefresh(), 60_000);
    const onOnline = () => void attemptRefresh();
    window.addEventListener('online', onOnline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', onOnline);
    };
  }, [session, offlineMode]);

  // All authenticated roles stay logged in across page reloads & app restarts until explicit Log Out.

  // Periodic background SLA sweep every 30s
  useEffect(() => {
    const timer = window.setInterval(async () => {
      const res = await repository.runSlaSweep();
      if (res.escalatedIds.length > 0) {
        setTickets(res.tickets);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [repository]);

  const setConsent = (next: DpdpConsentState) => {
    setConsentState(next);
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const signIn = (user: UserSession) => {
    setSessionState(user);
    setSelectedWardId(user.assignedWardId);
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } catch {
      // ignore
    }
  };

  const signOut = () => {
    void authClient.logoutCurrent();
    setSessionState(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const switchRole = (role: UserRole) => {
    const base = session ?? {
      uid: 'citizen-ananya',
      name: 'Ananya Kulkarni',
      phone: '+91 98450 12345',
      role: 'CITIZEN',
      assignedWardId: 12,
      biometricLocked: false,
    };
    const roleNames: Partial<Record<UserRole, string>> = {
      citizen: 'Citizen',
      field_worker: 'Field Worker',
      ward_engineer: 'Ward Engineer',
      department_head: 'Department Head',
      commissioner: 'Commissioner',
      super_admin: 'Super Admin',
      CITIZEN: 'Ananya Kulkarni (Citizen)',
      WARD_ENGINEER: 'Er. Sandeep Hegde (Ward 12 JE)',
      AGENCY_NODAL: 'MESCOM CSD-2 Nodal AE',
      COMMISSIONER_ADMIN: 'SMC Commissioner (ICCC)',
    };
    const updated: UserSession = {
      ...base,
      uid:
        role === 'CITIZEN' || role === 'citizen'
          ? 'citizen-ananya'
          : role === 'WARD_ENGINEER' || role === 'ward_engineer'
            ? 'official-ward12'
            : role === 'AGENCY_NODAL' || role === 'department_head'
              ? 'official-mescom-1'
              : 'commissioner-smc',
      name: roleNames[role] ?? String(role),
      role,
    };
    signIn(updated);
  };

  const createTicket = async (input: CreateTicketInput) => {
    const created = await repository.createTicket(input);
    await refreshData();
    return created;
  };

  const upvoteTicket = async (ticketId: string) => {
    const actorUid = session?.uid ?? 'guest-citizen';
    const actorName = session?.name ?? 'Shivamogga Citizen';
    await repository.upvoteTicket(ticketId, actorUid, actorName);
    await refreshData();
  };

  const transitionStatus = async (
    ticketId: string,
    toStatus: TicketStatus,
    notes?: string,
  ) => {
    if (!session) throw new Error('Sign in required.');
    await repository.transitionStatus({
      ticketId,
      toStatus,
      actorUid: session.uid,
      actorName: session.name,
      actorRole: session.role,
      notes,
    });
    await refreshData();
  };

  const submitOfficialProof = async (
    input: Omit<SubmitProofInput, 'actorUid' | 'actorName' | 'actorRole'>,
  ) => {
    if (!session) throw new Error('Official sign in required.');
    await repository.submitOfficialProof({
      ...input,
      actorUid: session.uid,
      actorName: session.name,
      actorRole: session.role,
    });
    await refreshData();
  };

  const verifyTicketFixed = async (
    ticketId: string,
    rating: number,
    feedback?: string,
  ) => {
    const uid = session?.uid ?? 'citizen-ananya';
    const name = session?.name ?? 'Shivamogga Citizen';
    await repository.verifyTicketFixed({
      ticketId,
      citizenUid: uid,
      citizenName: name,
      rating,
      feedback,
    });
    await refreshData();
  };

  const reopenTicket = async (ticketId: string, reason: string) => {
    const uid = session?.uid ?? 'citizen-ananya';
    const name = session?.name ?? 'Shivamogga Citizen';
    await repository.reopenTicket({
      ticketId,
      citizenUid: uid,
      citizenName: name,
      reason,
    });
    await refreshData();
  };

  const saveOfflineDraft = (draft: OfflineDraft) => {
    repository.saveOfflineDraft(draft);
    setOfflineDrafts(repository.listOfflineDrafts());
  };

  const syncOfflineDrafts = async (): Promise<number> => {
    if (offlineMode) return 0;
    const drafts = repository.listOfflineDrafts();
    let synced = 0;
    for (const draft of drafts) {
      await repository.createTicket({
        creatorUid: session?.uid ?? 'citizen-ananya',
        creatorName: session?.name ?? 'Ananya Kulkarni',
        isAnonymous: draft.isAnonymous,
        title: draft.title,
        description: draft.description,
        explicitCategory: draft.category,
        geoPoint: draft.geoPoint,
        mediaBefore: draft.mediaBefore,
      });
      repository.removeOfflineDraft(draft.draftId);
      synced++;
    }
    await refreshData();
    return synced;
  };

  const publishBroadcast = async (
    broadcast: Omit<CivicBroadcast, 'broadcastId' | 'issuedAtEpoch'>,
  ) => {
    await repository.publishBroadcast(broadcast);
    await refreshData();
  };

  const addComment = async (ticketId: string, bodyText: string) => {
    if (repository instanceof HybridRestGrievanceRepository) {
      await repository.addComment(ticketId, bodyText);
    }
    await refreshData();
  };

  const currentWard = useMemo(
    () => getWardById(selectedWardId),
    [selectedWardId],
  );

  return (
    <AppStateContext.Provider
      value={{
        repository,
        wards,
        tickets,
        broadcasts,
        offlineDrafts,
        loading,
        consent,
        setConsent,
        session,
        signIn,
        signOut,
        switchRole,
        selectedWardId,
        setSelectedWardId,
        currentWard,
        activeTab,
        setActiveTab,
        selectedTicketId,
        openTicketDetail: (id) => setSelectedTicketId(id),
        closeTicketDetail: () => setSelectedTicketId(null),
        darkMode,
        setDarkMode: setDarkModeState,
        largeDynamicType,
        setLargeDynamicType,
        offlineMode,
        setOfflineMode,
        emergencyPreselect,
        setEmergencyPreselect,
        toastMessage,
        showToast,
        createTicket,
        upvoteTicket,
        transitionStatus,
        submitOfficialProof,
        verifyTicketFixed,
        reopenTicket,
        saveOfflineDraft,
        syncOfflineDrafts,
        publishBroadcast,
        addComment,
        refreshData,
        reportDraft,
        setReportDraft,
        resetReportDraft,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
