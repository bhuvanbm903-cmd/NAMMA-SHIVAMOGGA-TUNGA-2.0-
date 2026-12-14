import React, { useEffect, useMemo, useRef, useState } from 'react';
import { processUploadedPhotoFile } from '@/data/repositories/GrievanceRepository';
import { authClient, type LoggedInDevice } from '@/data/security/AuthClientService';
import { SHIVAMOGGA_AGENCIES } from '@/data/seed/agencies';
import { getTicketDisplayText } from '@/data/seed/seedTickets';
import type {
  AgencyId,
  AppLanguage,
  GeoPoint,
  GrievanceTicket,
  MediaAttachment,
  UserRole,
} from '@/domain/models/types';
import { haversineDistanceMeters } from '@/domain/services/geo';
import { useTranslation } from '@/localization/useTranslation';
import { useAppState } from '@/ui/context/AppStateContext';
import {
  InsetGroupedList,
  InsetRow,
  IOSSheet,
  IOSSwitch,
  LargeTitleScaffold,
  SegmentedControl,
  SquircleCard,
  StatusBadge,
  triggerHaptic,
  UrgencyPill,
} from '@/ui/design-system/IosPrimitives';
import {
  SfCameraIcon,
  SfDownloadIcon,
  SfLockIcon,
  SfMegaphoneIcon,
  SfPinIcon,
  SfPrinterIcon,
} from '@/ui/design-system/SfIcons';
import { ShivamoggaVectorMap } from '@/ui/design-system/ShivamoggaVectorMap';

export const ProfileCommandScreen: React.FC = () => {
  const { language, setLanguage, t } = useTranslation();
  const {
    wards,
    tickets,
    session,
    signOut,
    darkMode,
    setDarkMode,
    largeDynamicType,
    setLargeDynamicType,
    offlineMode,
    setOfflineMode,
    offlineDrafts,
    syncOfflineDrafts,
    transitionStatus,
    submitOfficialProof,
    publishBroadcast,
    openTicketDetail,
    showToast,
  } = useAppState();

  const currentRole: UserRole = session?.role ?? 'citizen';
  const [proofTicket, setProofTicket] = useState<GrievanceTicket | null>(null);
  const [proofMedia, setProofMedia] = useState<MediaAttachment[]>([]);
  const [officialGps, setOfficialGps] = useState<GeoPoint | null>(null);
  const [fetchingProofGps, setFetchingProofGps] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [crewLog, setCrewLog] = useState('');
  const [proofError, setProofError] = useState<string | null>(null);
  const proofCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [brcAgency, setBrcAgency] = useState<AgencyId>('SMC');
  const [brcTitle, setBrcTitle] = useState('');
  const [brcBody, setBrcBody] = useState('');
  const [devices, setDevices] = useState<LoggedInDevice[]>([]);
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    void authClient.listLoggedInDevices(session.uid).then(setDevices);
  }, [session]);

  const officialQueue = useMemo(() => {
    const rank = { P0: 0, P1: 1, P2: 2, P3: 3 };
    return tickets
      .filter((tk) => tk.status !== 'CITIZEN_VERIFIED')
      .sort((a, b) => rank[a.urgencyTier] - rank[b.urgencyTier] || a.slaDeadlineEpoch - b.slaDeadlineEpoch);
  }, [tickets]);

  const sortedWardsByScore = useMemo(
    () => [...wards].sort((a, b) => b.resolutionRatePct - a.resolutionRatePct),
    [wards],
  );
  const top5Wards = sortedWardsByScore.slice(0, 5);
  const bottom5Wards = [...sortedWardsByScore].reverse().slice(0, 5);

  const agencyBreakdown = useMemo(() => {
    const agencies: AgencyId[] = ['SMC', 'SSCL', 'MESCOM', 'KUWSDB', 'SUDA', 'TRAFFIC_KSRTC', 'DISASTER_CELL'];
    return agencies.map((id) => {
      const list = tickets.filter((tk) => tk.agencyId === id);
      const met = list.filter((tk) => tk.status === 'CITIZEN_VERIFIED' || tk.slaDeadlineEpoch > Date.now()).length;
      const pct = list.length === 0 ? 92 : Math.round((met / list.length) * 100);
      return { id, count: list.length, pct };
    });
  }, [tickets]);

  const handleProofCameraFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !proofTicket) return;
    setProofError(null);
    triggerHaptic('impact');
    const att = await processUploadedPhotoFile(
      file,
      officialGps ?? proofTicket.geoPoint,
      'live_camera',
    );
    setProofMedia([att]);
  };

  const handleFetchProofGps = () => {
    setProofError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setProofError('Device GPS unavailable.');
      return;
    }
    setFetchingProofGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFetchingProofGps(false);
        setOfficialGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        triggerHaptic('success');
      },
      (err) => {
        setFetchingProofGps(false);
        setProofError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Enable GPS to verify 50m proximity.'
            : 'Unable to obtain GPS fix.',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleSubmitProof = async () => {
    if (!proofTicket) return;
    setProofError(null);
    if (!officialGps) {
      setProofError('Tap "Fetch Device GPS" to verify you are within 50m of the site.');
      return;
    }

    try {
      await submitOfficialProof({
        ticketId: proofTicket.ticketId,
        officialGeoPoint: officialGps,
        afterMedia: proofMedia,
        remarks,
        crewLog,
      });
      triggerHaptic('success');
      showToast(`Proof uploaded for ${proofTicket.ticketId} (72h verification started)!`);
      setProofTicket(null);
      setProofMedia([]);
      setOfficialGps(null);
      setRemarks('');
      setCrewLog('');
    } catch (err) {
      triggerHaptic('warning');
      setProofError(err instanceof Error ? err.message : 'Validation failed');
    }
  };

  const handleExportCsv = () => {
    const header = 'TicketID,Ward,Agency,Urgency,Status,EscalationTier,Upvotes\n';
    const rows = tickets
      .map(
        (tk) =>
          `${tk.ticketId},W${tk.wardId},${tk.agencyId},${tk.urgencyTier},${tk.status},${tk.escalationTier},${tk.upvoteCount}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `namma-shivamogga-iccc-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV Governance Audit downloaded!');
  };

  const handleExportPdf = () => {
    showToast('Preparing Printable Governance Audit Report...');
    if (typeof window.print === 'function') {
      window.print();
    }
  };

  const handlePublishBroadcast = async () => {
    if (!brcTitle.trim() || !brcBody.trim()) return;
    await publishBroadcast({
      agencyId: brcAgency,
      targetWards: [],
      severity: 'warning',
      titleEn: brcTitle.trim(),
      titleKn: brcTitle.trim(),
      titleHi: brcTitle.trim(),
      bodyEn: brcBody.trim(),
      bodyKn: brcBody.trim(),
      bodyHi: brcBody.trim(),
      expiresAtEpoch: Date.now() + 24 * 3600 * 1000,
    });
    triggerHaptic('success');
    setBrcTitle('');
    setBrcBody('');
    showToast('Broadcast pushed to Shivamogga wards!');
  };

  return (
    <>
      <LargeTitleScaffold
        title={t.profile.largeTitle}
        subtitlePill={
          <span className="ios-caption" style={{ color: '#007AFF', fontWeight: 700 }}>
            {session?.name ?? 'Citizen'} • {currentRole} • {session?.isDemo ? 'Demo Mode' : 'Real Account'}
          </span>
        }
      >
        {/* Official Field App Inbox */}
        {['WARD_ENGINEER', 'AGENCY_NODAL', 'ward_engineer', 'field_worker', 'department_head'].includes(currentRole) && (
          <div style={{ marginBottom: 18 }}>
            <h2 className="ios-headline" style={{ marginBottom: 10 }}>
              {t.profile.officialInboxTitle}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {officialQueue.slice(0, 8).map((tk) => (
                <SquircleCard key={tk.ticketId} testId={`official-ticket-${tk.ticketId}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="ios-footnote" style={{ color: '#007AFF', fontWeight: 700 }}>
                      {tk.ticketId} • Ward {tk.wardId}
                    </span>
                    <UrgencyPill tier={tk.urgencyTier} label={t.urgencies[tk.urgencyTier]} />
                  </div>
                  <div className="ios-headline" style={{ marginBottom: 6 }}>
                    {getTicketDisplayText(tk, language).title}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <StatusBadge status={tk.status} label={t.statuses[tk.status]} />
                    <button
                      type="button"
                      onClick={() => openTicketDetail(tk.ticketId)}
                      className="ios-caption"
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#007AFF',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {language === 'kn' ? 'ವಿವರ ›' : language === 'hi' ? 'विवरण ›' : 'Details ›'}
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {['SUBMITTED', 'ROUTED', 'ASSIGNED', 'REOPENED', 'ESCALATED'].includes(tk.status) && (
                      <button
                        type="button"
                        onClick={() => void transitionStatus(tk.ticketId, 'IN_PROGRESS', 'Field crew arrived at site.')}
                        style={{
                          border: '0.5px solid var(--separator)',
                          borderRadius: 10,
                          padding: '9px',
                          background: 'var(--bg-grouped)',
                          color: 'var(--label-primary)',
                          fontWeight: 600,
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        {language === 'kn' ? 'ಕೆಲಸ ಆರಂಭಿಸಿ' : language === 'hi' ? 'कार्य शुरू करें' : 'Start Work'}
                      </button>
                    )}
                    {tk.status !== 'PROOF_SUBMITTED' && (
                      <button
                        type="button"
                        data-testid={`open-proof-sheet-${tk.ticketId}`}
                        onClick={() => {
                          setProofTicket(tk);
                          setProofMedia([]);
                          setOfficialGps(null);
                          setProofError(null);
                        }}
                        style={{
                          border: 'none',
                          borderRadius: 10,
                          padding: '9px',
                          background: '#0D9488',
                          color: '#FFFFFF',
                          fontWeight: 700,
                          fontSize: 12,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
                          cursor: 'pointer',
                        }}
                      >
                        <SfCameraIcon size={14} color="#FFFFFF" />
                        <span>{language === 'kn' ? 'ಪುರಾವೆ ಸಲ್ಲಿಸಿ' : language === 'hi' ? 'प्रमाण अपलोड' : 'Upload Proof'}</span>
                      </button>
                    )}
                  </div>
                </SquircleCard>
              ))}
            </div>
          </div>
        )}

        {/* Commissioner / SSCL ICCC Command Dashboard */}
        {['COMMISSIONER_ADMIN', 'commissioner', 'super_admin'].includes(currentRole) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 18 }}>
            <h2 className="ios-title-2">{t.profile.icccTitle}</h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                data-testid="export-csv-btn"
                onClick={handleExportCsv}
                style={{
                  border: 'none',
                  borderRadius: 12,
                  padding: '11px',
                  background: '#007AFF',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <SfDownloadIcon size={15} color="#FFFFFF" />
                <span>{t.profile.exportCsvBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                style={{
                  border: '0.5px solid var(--separator)',
                  borderRadius: 12,
                  padding: '11px',
                  background: 'var(--bg-card)',
                  color: 'var(--label-primary)',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <SfPrinterIcon size={15} color="currentColor" />
                <span>{t.profile.exportPdfBtn}</span>
              </button>
            </div>

            {/* Spatial Hotspot Heatmap */}
            <SquircleCard>
              <div className="ios-headline" style={{ marginBottom: 8 }}>
                {t.profile.hotspotMap}
              </div>
              <ShivamoggaVectorMap
                wards={wards}
                tickets={tickets}
                showHeatmap
                height={200}
              />
            </SquircleCard>

            {/* Agency SLA Compliance */}
            <SquircleCard>
              <div className="ios-headline" style={{ marginBottom: 10 }}>
                {t.profile.agencyCompliance}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {agencyBreakdown.map((item) => {
                  const ag = SHIVAMOGGA_AGENCIES[item.id];
                  return (
                    <div key={item.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                        <span className="ios-caption" style={{ fontWeight: 600 }}>
                          {ag.shortName} ({item.count})
                        </span>
                        <span className="ios-caption" style={{ color: ag.accentColor, fontWeight: 700 }}>
                          {item.pct}%
                        </span>
                      </div>
                      <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-pill)' }}>
                        <div
                          style={{
                            width: `${item.pct}%`,
                            height: '100%',
                            borderRadius: 999,
                            background: ag.accentColor,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </SquircleCard>

            {/* Top 5 & Bottom 5 Ward Leaderboard */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <SquircleCard>
                <div className="ios-caption" style={{ color: '#34C759', fontWeight: 700, marginBottom: 6 }}>
                  {t.profile.top5Wards}
                </div>
                {top5Wards.map((w) => (
                  <div key={w.wardId} className="ios-footnote" style={{ marginBottom: 4 }}>
                    W{w.wardId} {w.nameEn}: <strong>{w.resolutionRatePct}%</strong>
                  </div>
                ))}
              </SquircleCard>
              <SquircleCard>
                <div className="ios-caption" style={{ color: '#FF3B30', fontWeight: 700, marginBottom: 6 }}>
                  {t.profile.bottom5Wards}
                </div>
                {bottom5Wards.map((w) => (
                  <div key={w.wardId} className="ios-footnote" style={{ marginBottom: 4 }}>
                    W{w.wardId} {w.nameEn}: <strong>{w.resolutionRatePct}%</strong>
                  </div>
                ))}
              </SquircleCard>
            </div>

            {/* Ward Broadcast Composer */}
            <SquircleCard>
              <div className="ios-headline" style={{ marginBottom: 8 }}>
                {t.profile.broadcastComposer}
              </div>
              <select
                value={brcAgency}
                onChange={(e) => setBrcAgency(e.target.value as AgencyId)}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: 10,
                  border: '0.5px solid var(--separator)',
                  background: 'var(--bg-grouped)',
                  color: 'var(--label-primary)',
                  marginBottom: 8,
                }}
              >
                {Object.values(SHIVAMOGGA_AGENCIES).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.shortName}
                  </option>
                ))}
              </select>
              <input
                value={brcTitle}
                onChange={(e) => setBrcTitle(e.target.value)}
                placeholder="Alert headline (Kannada / English / Hindi)"
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: 10,
                  border: '0.5px solid var(--separator)',
                  background: 'var(--bg-grouped)',
                  color: 'var(--label-primary)',
                  marginBottom: 8,
                }}
              />
              <textarea
                rows={2}
                value={brcBody}
                onChange={(e) => setBrcBody(e.target.value)}
                placeholder="Ward advisory details..."
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: 10,
                  border: '0.5px solid var(--separator)',
                  background: 'var(--bg-grouped)',
                  color: 'var(--label-primary)',
                  marginBottom: 8,
                }}
              />
              <button
                type="button"
                onClick={() => void handlePublishBroadcast()}
                style={{
                  width: '100%',
                  border: 'none',
                  borderRadius: 12,
                  padding: '11px',
                  background: '#5856D6',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <SfMegaphoneIcon size={15} color="#FFFFFF" />
                <span>{t.profile.sendBroadcastBtn}</span>
              </button>
            </SquircleCard>
          </div>
        )}

        {/* iPhone Display, Language & Offline Queue Settings */}
        <InsetGroupedList header={t.profile.appearanceTitle}>
          <InsetRow
            title={t.profile.languageLabel}
            trailing={
              <div style={{ width: 205 }}>
                <SegmentedControl<AppLanguage>
                  value={language}
                  onChange={setLanguage}
                  options={[
                    { value: 'kn', label: 'ಕನ್ನಡ' },
                    { value: 'en', label: 'EN' },
                    { value: 'hi', label: 'हिन्दी' },
                  ]}
                />
              </div>
            }
          />
          <InsetRow
            title={t.profile.darkModeLabel}
            trailing={<IOSSwitch checked={darkMode} onChange={setDarkMode} ariaLabel={t.profile.darkModeLabel} />}
          />
          <InsetRow
            title={t.profile.dynamicTypeLabel}
            trailing={
              <IOSSwitch
                checked={largeDynamicType}
                onChange={setLargeDynamicType}
                ariaLabel={t.profile.dynamicTypeLabel}
              />
            }
          />
          <InsetRow
            title={t.profile.offlineNetworkLabel}
            trailing={
              <IOSSwitch
                checked={offlineMode}
                onChange={setOfflineMode}
                ariaLabel={t.profile.offlineNetworkLabel}
              />
            }
          />
          <InsetRow
            title={t.profile.offlineDraftsTitle}
            subtitle={`${offlineDrafts.length} encrypted draft(s)`}
            trailing={
              offlineDrafts.length > 0 ? (
                <button
                  type="button"
                  onClick={async () => {
                    const count = await syncOfflineDrafts();
                    showToast(count > 0 ? `Synced ${count} offline draft(s)!` : 'Disable offline mode to sync');
                  }}
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '6px 12px',
                    background: '#007AFF',
                    color: '#FFFFFF',
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {t.profile.syncNowBtn}
                </button>
              ) : null
            }
            showSeparator={false}
          />
        </InsetGroupedList>

        <InsetGroupedList
          header={language === 'kn' ? 'ಲಾಗಿನ್ ಆದ ಸಾಧನಗಳು ಮತ್ತು ಭದ್ರತೆ' : 'Logged-in Devices & Security'}
        >
          {devices.length === 0 ? (
            <InsetRow
              title={language === 'kn' ? 'ಈ ಸಾಧನ (ಶಾಶ್ವತ ಲಾಗಿನ್)' : 'This Device (Stay Logged In Active)'}
              subtitle="Token stored in Keychain / Keystore"
              showSeparator={true}
            />
          ) : (
            devices.map((d) => (
              <InsetRow
                key={d.sessionId}
                title={`${d.deviceName} (${d.devicePlatform})`}
                subtitle={d.isCurrent ? 'Current device' : `Active ${new Date(d.lastActiveAt).toLocaleDateString()}`}
                trailing={
                  <button
                    type="button"
                    data-testid={`logout-device-${d.sessionId}`}
                    onClick={async () => {
                      if (!session) return;
                      const res = await authClient.logoutDevice(session.uid, d.sessionId);
                      if (res.loggedOutCurrent) {
                        signOut();
                      } else {
                        setDevices(await authClient.listLoggedInDevices(session.uid));
                        showToast('Device logged out');
                      }
                    }}
                    style={{
                      border: '0.5px solid rgba(255,59,48,0.4)',
                      borderRadius: 999,
                      padding: '5px 10px',
                      background: 'rgba(255,59,48,0.1)',
                      color: '#FF3B30',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Log out this device
                  </button>
                }
              />
            ))
          )}
          <InsetRow
            title={language === 'kn' ? 'ಕಳೆದುಹೋದ ಫೋನ್ ವರದಿ ಮಾಡಿ' : 'Report Lost Phone'}
            subtitle="Immediately ends all active sessions"
            trailing={
              <button
                type="button"
                data-testid="report-lost-phone-btn"
                onClick={async () => {
                  if (session) await authClient.reportLostPhone(session.uid);
                  signOut();
                }}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '6px 12px',
                  background: '#FF3B30',
                  color: '#FFFFFF',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Revoke All
              </button>
            }
            showSeparator={false}
          />
        </InsetGroupedList>

        <button
          type="button"
          data-testid="logout-current-btn"
          onClick={() => signOut()}
          style={{
            width: '100%',
            border: '0.5px solid rgba(255,59,48,0.4)',
            borderRadius: 14,
            padding: '13px',
            background: 'rgba(255,59,48,0.1)',
            color: '#FF3B30',
            fontWeight: 700,
            cursor: 'pointer',
            marginBottom: 10,
          }}
        >
          {language === 'kn' ? 'ಲಾಗ್ ಔಟ್' : 'Log Out'}
        </button>

        <button
          type="button"
          data-testid="delete-my-data-btn"
          onClick={() => {
            setDeletePassword('');
            setDeleteError(null);
            setDeleteSheetOpen(true);
          }}
          style={{
            width: '100%',
            border: 'none',
            borderRadius: 14,
            padding: '13px',
            background: '#FF3B30',
            color: '#FFFFFF',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Delete my data
        </button>
      </LargeTitleScaffold>

      {/* Owner-Only Permanent Account & Data Deletion Sheet */}
      <IOSSheet
        open={deleteSheetOpen}
        onClose={() => setDeleteSheetOpen(false)}
        title="Delete my data"
        detent="medium"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="ios-caption" style={{ color: 'var(--label-secondary)', lineHeight: 1.45 }}>
            This permanently erases your account, profile, submissions, comments, and uploaded media files. Only you can erase your data. Enter your password to confirm.
          </p>
          <input
            type="password"
            data-testid="delete-data-password-input"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Confirm your password"
            style={{
              width: '100%',
              padding: '11px 12px',
              borderRadius: 12,
              border: '0.5px solid var(--separator)',
              background: 'var(--bg-grouped)',
              color: 'var(--label-primary)',
            }}
          />
          {deleteError && (
            <div className="ios-caption" style={{ color: '#FF3B30', fontWeight: 700 }}>
              {deleteError}
            </div>
          )}
          <button
            type="button"
            disabled={deleteBusy || !deletePassword}
            data-testid="confirm-delete-data-btn"
            onClick={async () => {
              setDeleteError(null);
              setDeleteBusy(true);
              try {
                await authClient.deleteMyData(deletePassword);
                triggerHaptic('success');
                setDeleteSheetOpen(false);
                signOut();
                showToast('Your account and uploaded data have been permanently deleted.');
              } catch (err) {
                setDeleteError(err instanceof Error ? err.message : 'Password verification failed');
              } finally {
                setDeleteBusy(false);
              }
            }}
            style={{
              border: 'none',
              borderRadius: 12,
              padding: '12px',
              background: '#FF3B30',
              color: '#FFFFFF',
              fontWeight: 700,
              cursor: deleteBusy || !deletePassword ? 'not-allowed' : 'pointer',
              opacity: deleteBusy || !deletePassword ? 0.6 : 1,
            }}
          >
            {deleteBusy ? 'Deleting...' : 'Confirm Permanent Deletion'}
          </button>
        </div>
      </IOSSheet>

      {/* Official Mandatory Proof-of-Work Lock Sheet */}
      <IOSSheet
        open={proofTicket !== null}
        onClose={() => setProofTicket(null)}
        title={t.profile.uploadProofTitle}
        detent="large"
      >
        {proofTicket && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="ios-caption" style={{ color: '#FF9500', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
              <SfLockIcon size={14} color="#FF9500" />
              <span>{t.profile.liveCameraOnlyHint}</span>
            </div>

            <input
              ref={proofCameraInputRef}
              data-testid="proof-camera-input"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleProofCameraFile(e)}
              style={{ display: 'none' }}
            />

            <button
              type="button"
              data-testid="capture-live-proof-btn"
              onClick={() => proofCameraInputRef.current?.click()}
              style={{
                border: 'none',
                borderRadius: 12,
                padding: '12px',
                background: '#007AFF',
                color: '#FFFFFF',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <SfCameraIcon size={16} color="#FFFFFF" />
              <span>{t.profile.captureLiveRepairBtn}</span>
            </button>

            {proofMedia[0] && (
              <img
                src={proofMedia[0].dataUrl}
                alt="Live After Repair"
                style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 12 }}
              />
            )}

            <button
              type="button"
              data-testid="fetch-proof-gps-btn"
              disabled={fetchingProofGps}
              onClick={handleFetchProofGps}
              style={{
                border: '0.5px solid var(--separator)',
                borderRadius: 12,
                padding: '10px 12px',
                background: 'var(--bg-card)',
                color: '#0D9488',
                fontWeight: 700,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <SfPinIcon size={15} color="#0D9488" />
              <span>
                {fetchingProofGps
                  ? 'Reading device GPS...'
                  : officialGps
                    ? `GPS Verified: ${Math.round(haversineDistanceMeters(proofTicket.geoPoint, officialGps))}m from pin`
                    : 'Fetch Device GPS'}
              </span>
            </button>

            <input
              data-testid="proof-crew-input"
              value={crewLog}
              onChange={(e) => setCrewLog(e.target.value)}
              placeholder={t.profile.crewLogPlaceholder}
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                border: '0.5px solid var(--separator)',
                background: 'var(--bg-card)',
                color: 'var(--label-primary)',
              }}
            />

            <textarea
              data-testid="proof-remarks-input"
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={t.profile.remarksPlaceholder}
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                border: '0.5px solid var(--separator)',
                background: 'var(--bg-card)',
                color: 'var(--label-primary)',
              }}
            />

            {proofError && (
              <div
                data-testid="proof-validation-error"
                className="ios-caption"
                style={{
                  color: '#FF3B30',
                  background: 'rgba(255, 59, 48, 0.12)',
                  padding: '8px 10px',
                  borderRadius: 10,
                  fontWeight: 600,
                }}
              >
                ⚠️ {proofError}
              </div>
            )}

            <button
              type="button"
              data-testid="submit-proof-btn"
              onClick={() => void handleSubmitProof()}
              style={{
                border: 'none',
                borderRadius: 14,
                padding: '13px',
                background: '#34C759',
                color: '#FFFFFF',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {t.profile.submitProofBtn}
            </button>
          </div>
        )}
      </IOSSheet>
    </>
  );
};
