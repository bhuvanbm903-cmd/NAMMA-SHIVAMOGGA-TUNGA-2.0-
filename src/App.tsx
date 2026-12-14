import React, { useMemo } from 'react';
import { LocalizationProvider, useTranslation } from '@/localization/useTranslation';
import { AppStateProvider, useAppState } from '@/ui/context/AppStateContext';
import { GlassTabBar, type AppTabId } from '@/ui/design-system/IosPrimitives';
import { AdminWebScreen } from '@/ui/screens/AdminWebScreen';
import { CivicHubScreen } from '@/ui/screens/CivicHubScreen';
import { HomeScreen } from '@/ui/screens/HomeScreen';
import { ForcePasswordChangeView, OnboardingView } from '@/ui/screens/OnboardingView';
import { ProfileCommandScreen } from '@/ui/screens/ProfileCommandScreen';
import { ReportScreen } from '@/ui/screens/ReportScreen';
import { StaffMapScreen, StaffQueueScreen } from '@/ui/screens/StaffWorkspaceScreens';
import { TicketDetailView } from '@/ui/screens/TicketDetailView';
import { TrackScreen } from '@/ui/screens/TrackScreen';

const TungaShell: React.FC = () => {
  const { t } = useTranslation();
  const {
    session,
    activeTab,
    setActiveTab,
    tickets,
    selectedTicketId,
    toastMessage,
  } = useAppState();

  const openComplaintsCount = useMemo(
    () => tickets.filter((tk) => tk.status !== 'CITIZEN_VERIFIED').length,
    [tickets],
  );

  const role = String(session?.role ?? '').toLowerCase();
  const isAdminRole = ['super_admin', 'commissioner', 'commissioner_admin'].includes(role);
  const isStaffRole = ['field_worker', 'ward_engineer', 'department_head', 'agency_nodal'].includes(role);

  const visibleTabs: AppTabId[] = isAdminRole
    ? ['admin', 'queue', 'map', 'profile']
    : isStaffRole
      ? ['queue', 'map', 'profile']
      : ['home', 'report', 'track', 'civicHub', 'profile'];

  return (
    <div className="iphone-stage">
      <div className="iphone-viewport">
        {!session ? (
          <OnboardingView />
        ) : session.mustChangePassword ? (
          <ForcePasswordChangeView />
        ) : (
          <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            {!isAdminRole && !isStaffRole && activeTab === 'home' && <HomeScreen />}
            {!isAdminRole && !isStaffRole && activeTab === 'report' && <ReportScreen />}
            {!isAdminRole && !isStaffRole && activeTab === 'track' && <TrackScreen />}
            {!isAdminRole && !isStaffRole && activeTab === 'civicHub' && <CivicHubScreen />}
            {isAdminRole && activeTab === 'admin' && <AdminWebScreen />}
            {(isStaffRole || isAdminRole) && activeTab === 'queue' && <StaffQueueScreen />}
            {(isStaffRole || isAdminRole) && activeTab === 'map' && <StaffMapScreen />}
            {activeTab === 'profile' && <ProfileCommandScreen />}

            {selectedTicketId && <TicketDetailView />}

            <GlassTabBar
              activeTab={visibleTabs.includes(activeTab) ? activeTab : visibleTabs[0]}
              onSelect={setActiveTab}
              visibleTabs={visibleTabs}
              openComplaintsCount={openComplaintsCount}
              labels={{
                home: t.tabs.home,
                report: t.tabs.report,
                track: t.tabs.track,
                civicHub: t.tabs.civicHub,
                profile: t.tabs.profile,
                queue: 'Queue',
                map: 'Map',
                admin: 'Admin',
              }}
            />
          </div>
        )}

        {toastMessage && (
          <div
            role="status"
            style={{
              position: 'absolute',
              top: 56,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(28, 28, 30, 0.92)',
              color: '#FFFFFF',
              padding: '8px 14px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
              zIndex: 80,
              maxWidth: '88%',
              textAlign: 'center',
            }}
          >
            {toastMessage}
          </div>
        )}
      </div>
    </div>
  );
};

export const App: React.FC = () => (
  <LocalizationProvider>
    <AppStateProvider>
      <TungaShell />
    </AppStateProvider>
  </LocalizationProvider>
);

export default App;
