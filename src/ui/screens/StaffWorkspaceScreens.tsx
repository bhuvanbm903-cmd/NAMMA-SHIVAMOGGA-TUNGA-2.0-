import React, { useCallback, useEffect, useState } from 'react';
import { authClient } from '@/data/security/AuthClientService';
import { processUploadedPhotoFile } from '@/data/repositories/GrievanceRepository';
import type { GeoPoint, GrievanceTicket, MediaAttachment } from '@/domain/models/types';
import { haversineDistanceMeters } from '@/domain/services/geo';
import { useTranslation } from '@/localization/useTranslation';
import { useAppState } from '@/ui/context/AppStateContext';
import {
  IOSSheet,
  LargeTitleScaffold,
  ShimmerLoader,
  SquircleCard,
  StatusBadge,
  triggerHaptic,
  UrgencyPill,
} from '@/ui/design-system/IosPrimitives';
import { SfCameraIcon, SfLockIcon, SfPinIcon } from '@/ui/design-system/SfIcons';
import { ShivamoggaVectorMap } from '@/ui/design-system/ShivamoggaVectorMap';

interface StaffMemberSummary {
  id: string;
  username: string;
  fullName: string;
  role: string;
  departmentId: string | null;
  wardId: number | null;
}

export const StaffQueueScreen: React.FC = () => {
  const { t } = useTranslation();
  const { session, tickets: fallbackTickets, openTicketDetail, showToast, refreshData, transitionStatus, submitOfficialProof } = useAppState();
  const role = String(session?.role ?? '').toLowerCase();

  const [queue, setQueue] = useState<GrievanceTicket[]>([]);
  const [team, setTeam] = useState<StaffMemberSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [proofTicket, setProofTicket] = useState<GrievanceTicket | null>(null);
  const [proofMedia, setProofMedia] = useState<MediaAttachment[]>([]);
  const [officialGps, setOfficialGps] = useState<GeoPoint | null>(null);
  const [fetchingGps, setFetchingGps] = useState(false);
  const [crewLog, setCrewLog] = useState('');
  const [remarks, setRemarks] = useState('');
  const [proofError, setProofError] = useState<string | null>(null);
  const proofInputRef = React.useRef<HTMLInputElement | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authClient.authedFetch('/staff/complaints');
      if (res.status === 404) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (typeof body.error !== 'string') {
          const deptFilter = session?.departmentId;
          const scoped = deptFilter && ['department_head', 'ward_engineer', 'field_worker'].includes(role)
            ? fallbackTickets.filter((tk) => (tk.departmentId ?? tk.agencyId) === deptFilter || tk.department === deptFilter)
            : fallbackTickets;
          setQueue(scoped);
          return;
        }
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `Failed to load queue (${res.status})`);
      }
      setQueue((await res.json()) as GrievanceTicket[]);

      if (['ward_engineer', 'department_head', 'commissioner', 'super_admin'].includes(role)) {
        const tRes = await authClient.authedFetch('/staff/team');
        if (tRes.ok) setTeam((await tRes.json()) as StaffMemberSummary[]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load scoped staff queue.');
    } finally {
      setLoading(false);
    }
  }, [role, session?.departmentId, fallbackTickets]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleStatusUpdate = async (ticketId: string, status: 'IN_PROGRESS' | 'ESCALATED') => {
    const res = await authClient.authedFetch(`/staff/complaints/${encodeURIComponent(ticketId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, notes: `Updated to ${status}` }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.status === 404 && typeof json.error !== 'string') {
      await transitionStatus(ticketId, status, `Updated to ${status}`);
      triggerHaptic('success');
      showToast(`Ticket updated to ${status}`);
      await loadQueue();
      return;
    }
    if (!res.ok) {
      showToast(json.error ?? 'Failed to update status');
      return;
    }
    triggerHaptic('success');
    showToast(`Ticket updated to ${status}`);
    await loadQueue();
    await refreshData();
  };

  const handleAssignWorker = async (ticketId: string, assigneeId: string) => {
    if (!assigneeId) return;
    const res = await authClient.authedFetch(`/staff/complaints/${encodeURIComponent(ticketId)}/assign`, {
      method: 'POST',
      body: JSON.stringify({ assigneeId }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      showToast(json.error ?? 'Assignment failed');
      return;
    }
    triggerHaptic('success');
    showToast('Task assigned.');
    await loadQueue();
    await refreshData();
  };

  const handleUpdateStaffWard = async (member: StaffMemberSummary, wardId: number) => {
    const res = await authClient.authedFetch(`/staff/team/${encodeURIComponent(member.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ wardId }),
    });
    if (res.ok) {
      showToast(`Assigned ${member.fullName} to Ward ${wardId}.`);
      await loadQueue();
    }
  };

  const handleProofCamera = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !proofTicket) return;
    setProofError(null);
    const att = await processUploadedPhotoFile(file, officialGps ?? proofTicket.geoPoint, 'live_camera');
    setProofMedia([att]);
  };

  const handleFetchGps = () => {
    setProofError(null);
    if (!navigator.geolocation) {
      setProofError('Device GPS unavailable.');
      return;
    }
    setFetchingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFetchingGps(false);
        setOfficialGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        setFetchingGps(false);
        setProofError(err.code === err.PERMISSION_DENIED ? 'Location permission denied.' : 'Unable to fetch GPS.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleSubmitProof = async () => {
    if (!proofTicket) return;
    setProofError(null);
    if (!officialGps) {
      setProofError('Tap "Fetch Device GPS" first.');
      return;
    }
    const res = await authClient.authedFetch(`/staff/complaints/${encodeURIComponent(proofTicket.ticketId)}/proof`, {
      method: 'POST',
      body: JSON.stringify({
        officialGeoPoint: officialGps,
        afterMedia: proofMedia,
        remarks,
        crewLog,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.status === 404 && typeof json.error !== 'string') {
      try {
        await submitOfficialProof({
          ticketId: proofTicket.ticketId,
          officialGeoPoint: officialGps,
          afterMedia: proofMedia,
          remarks,
          crewLog,
        });
      } catch (err) {
        setProofError(err instanceof Error ? err.message : 'Proof rejected');
        return;
      }
    } else if (!res.ok) {
      setProofError(json.error ?? 'Proof rejected');
      return;
    }
    triggerHaptic('success');
    showToast('Proof uploaded!');
    setProofTicket(null);
    setProofMedia([]);
    setOfficialGps(null);
    setCrewLog('');
    setRemarks('');
    await loadQueue();
    await refreshData();
  };

  return (
    <>
      <LargeTitleScaffold
        title="Staff Queue"
        subtitlePill={
          <span className="ios-caption" style={{ color: '#007AFF', fontWeight: 700 }}>
            {role.replace(/_/g, ' ').toUpperCase()}
            {session?.departmentId ? ` • ${session.departmentId}` : ''}
            {session?.assignedWardId ? ` • Ward ${session.assignedWardId}` : ''}
          </span>
        }
      >
        {error && (
          <SquircleCard style={{ borderColor: '#FF3B30', marginBottom: 12 }}>
            <div className="ios-caption" style={{ color: '#FF3B30', fontWeight: 700 }}>{error}</div>
          </SquircleCard>
        )}

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <ShimmerLoader height={100} />
            <ShimmerLoader height={100} />
          </div>
        ) : queue.length === 0 ? (
          <SquircleCard>
            <div className="ios-subheadline" style={{ textAlign: 'center', color: 'var(--label-secondary)' }}>
              No complaints currently inside your role & ward/department scope.
            </div>
          </SquircleCard>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {queue.map((tk) => (
              <SquircleCard key={tk.ticketId} testId={`staff-ticket-${tk.ticketId}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span className="ios-footnote" style={{ color: '#007AFF', fontWeight: 700 }}>
                    {tk.ticketId} • W{tk.wardId} • {tk.departmentId ?? tk.agencyId}
                  </span>
                  <UrgencyPill tier={tk.urgencyTier} label={t.urgencies[tk.urgencyTier]} />
                </div>
                <div className="ios-headline" style={{ marginBottom: 6 }}>{tk.title}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <StatusBadge status={tk.status} label={t.statuses[tk.status]} />
                  <button
                    type="button"
                    onClick={() => openTicketDetail(tk.ticketId)}
                    style={{ border: 'none', background: 'transparent', color: '#007AFF', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                  >
                    Details ›
                  </button>
                </div>

                {['ward_engineer', 'department_head', 'commissioner', 'super_admin'].includes(role) && team.length > 0 && (
                  <select
                    value={tk.assignedWorkerId ?? ''}
                    onChange={(e) => void handleAssignWorker(tk.ticketId, e.target.value)}
                    style={{ width: '100%', padding: '8px', borderRadius: 10, border: '0.5px solid var(--separator)', marginBottom: 8, fontSize: 12 }}
                  >
                    <option value="">Assign Field Worker / Staff...</option>
                    {team.map((m) => (
                      <option key={m.id} value={m.id}>{m.fullName} ({m.role} • W{m.wardId ?? 'All'})</option>
                    ))}
                  </select>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {tk.status !== 'IN_PROGRESS' && tk.status !== 'PROOF_SUBMITTED' && tk.status !== 'CITIZEN_VERIFIED' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusUpdate(tk.ticketId, 'IN_PROGRESS')}
                      style={{ border: '0.5px solid var(--separator)', borderRadius: 10, padding: 9, background: 'var(--bg-grouped)', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                    >
                      Start Work
                    </button>
                  )}
                  {tk.status !== 'PROOF_SUBMITTED' && tk.status !== 'CITIZEN_VERIFIED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setProofTicket(tk);
                        setProofMedia([]);
                        setOfficialGps(null);
                        setProofError(null);
                      }}
                      style={{ border: 'none', borderRadius: 10, padding: 9, background: '#0D9488', color: '#fff', fontWeight: 700, fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, cursor: 'pointer' }}
                    >
                      <SfCameraIcon size={14} color="#FFFFFF" />
                      <span>Upload Proof</span>
                    </button>
                  )}
                </div>
              </SquircleCard>
            ))}
          </div>
        )}

        {role === 'department_head' && team.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <h2 className="ios-headline" style={{ marginBottom: 8 }}>Department Staff Ward Assignments</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {team.map((m) => (
                <SquircleCard key={m.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="ios-subheadline" style={{ fontWeight: 600 }}>{m.fullName}</div>
                      <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>{m.role}</div>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={35}
                      defaultValue={m.wardId ?? 12}
                      onBlur={(e) => void handleUpdateStaffWard(m, Number(e.target.value))}
                      style={{ width: 64, padding: 6, borderRadius: 8, border: '0.5px solid var(--separator)', textAlign: 'center' }}
                    />
                  </div>
                </SquircleCard>
              ))}
            </div>
          </div>
        )}
      </LargeTitleScaffold>

      <IOSSheet open={proofTicket !== null} onClose={() => setProofTicket(null)} title="Proof of Work" detent="large">
        {proofTicket && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="ios-caption" style={{ color: '#FF9500', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
              <SfLockIcon size={14} color="#FF9500" />
              <span>Live camera photo within 50m required</span>
            </div>
            <input ref={proofInputRef} type="file" accept="image/*" capture="environment" onChange={(e) => void handleProofCamera(e)} style={{ display: 'none' }} />
            <button type="button" onClick={() => proofInputRef.current?.click()} style={{ border: 'none', borderRadius: 12, padding: 12, background: '#007AFF', color: '#fff', fontWeight: 700 }}>
              Capture Live After-Repair Photo
            </button>
            {proofMedia[0] && (
              <img src={proofMedia[0].dataUrl} alt="Repair proof" style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 12 }} />
            )}
            <button type="button" disabled={fetchingGps} onClick={handleFetchGps} style={{ border: '0.5px solid var(--separator)', borderRadius: 12, padding: 10, background: 'var(--bg-card)', color: '#0D9488', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <SfPinIcon size={15} color="#0D9488" />
              <span>
                {fetchingGps
                  ? 'Reading GPS...'
                  : officialGps && proofTicket.geoPoint
                    ? `GPS: ${Math.round(haversineDistanceMeters(proofTicket.geoPoint, officialGps))}m from pin`
                    : 'Fetch Device GPS'}
              </span>
            </button>
            <input value={crewLog} onChange={(e) => setCrewLog(e.target.value)} placeholder="Crew & materials log" style={{ padding: 10, borderRadius: 12, border: '0.5px solid var(--separator)' }} />
            <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Completion remarks" style={{ padding: 10, borderRadius: 12, border: '0.5px solid var(--separator)' }} />
            {proofError && <div className="ios-caption" style={{ color: '#FF3B30', fontWeight: 600 }}>{proofError}</div>}
            <button type="button" onClick={() => void handleSubmitProof()} style={{ border: 'none', borderRadius: 12, padding: 13, background: '#34C759', color: '#fff', fontWeight: 700 }}>
              Submit Proof
            </button>
          </div>
        )}
      </IOSSheet>
    </>
  );
};

export const StaffMapScreen: React.FC = () => {
  const { wards, tickets: fallbackTickets, session, openTicketDetail } = useAppState();
  const [tickets, setTickets] = useState<GrievanceTicket[]>([]);

  useEffect(() => {
    void authClient
      .authedFetch('/staff/complaints')
      .then(async (res) => {
        if (res.ok) return (await res.json()) as GrievanceTicket[];
        if (res.status === 404) {
          const deptFilter = session?.departmentId;
          const role = String(session?.role ?? '').toLowerCase();
          return deptFilter && ['department_head', 'ward_engineer', 'field_worker'].includes(role)
            ? fallbackTickets.filter((tk) => (tk.departmentId ?? tk.agencyId) === deptFilter || tk.department === deptFilter)
            : fallbackTickets;
        }
        return [];
      })
      .then(setTickets)
      .catch(() => setTickets(fallbackTickets));
  }, [session?.uid, session?.role, session?.departmentId, fallbackTickets]);

  return (
    <LargeTitleScaffold
      title="Field Map"
      subtitlePill={
        <span className="ios-caption" style={{ color: '#0D9488', fontWeight: 700 }}>
          {tickets.length} scoped complaints in your jurisdiction
        </span>
      }
    >
      <ShivamoggaVectorMap
        wards={wards}
        tickets={tickets}
        onSelectTicket={(tk) => openTicketDetail(tk.ticketId)}
        height={420}
      />
    </LargeTitleScaffold>
  );
};
