import React, { useCallback, useEffect, useState } from 'react';
import { authClient } from '@/data/security/AuthClientService';
import type {
  AdminUserRecord,
  AuditLogRecord,
  CategoryRecord,
  DepartmentRecord,
  GrievanceTicket,
  ServerRole,
  WardCatalogRecord,
} from '@/domain/models/types';
import { useAppState } from '@/ui/context/AppStateContext';
import {
  IOSSheet,
  LargeTitleScaffold,
  SegmentedControl,
  ShimmerLoader,
  SquircleCard,
  StatusBadge,
  triggerHaptic,
  UrgencyPill,
} from '@/ui/design-system/IosPrimitives';
import { useTranslation } from '@/localization/useTranslation';

type AdminSection = 'dashboard' | 'users' | 'departments' | 'categories' | 'wards' | 'complaints' | 'audit';

interface DashboardData {
  counts: {
    totalComplaints: number;
    openComplaints: number;
    escalatedComplaints: number;
    resolvedComplaints: number;
    totalUsers: number;
    staffUsers: number;
    activeDepartments: number;
    activeWards: number;
  };
  byDepartment: { departmentId: string; total: number; open: number }[];
}

const STATIC_DEPARTMENTS: DepartmentRecord[] = [
  { id: 'ENGINEERING_ROADS', code: 'ENGINEERING_ROADS', nameEn: 'Engineering/Roads', nameKn: 'ಇಂಜಿನಿಯರಿಂಗ್/ರಸ್ತೆಗಳು', headUserId: null, isActive: true },
  { id: 'SOLID_WASTE', code: 'SOLID_WASTE', nameEn: 'Solid Waste', nameKn: 'ಘನ ತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ', headUserId: null, isActive: true },
  { id: 'STREETLIGHTS', code: 'STREETLIGHTS', nameEn: 'Streetlights', nameKn: 'ಬೀದಿ ದೀಪಗಳು', headUserId: null, isActive: true },
  { id: 'WATER_SUPPLY_UGD', code: 'WATER_SUPPLY_UGD', nameEn: 'Water Supply and UGD', nameKn: 'ನೀರು ಸರಬರಾಜು ಮತ್ತು ಒಳಚರಂಡಿ', headUserId: null, isActive: true },
  { id: 'STORM_WATER', code: 'STORM_WATER', nameEn: 'Storm Water', nameKn: 'ಮಳೆನೀರು ಚರಂಡಿ', headUserId: null, isActive: true },
  { id: 'HEALTH', code: 'HEALTH', nameEn: 'Health', nameKn: 'ಆರೋಗ್ಯ ವಿಭಾಗ', headUserId: null, isActive: true },
  { id: 'ANIMAL_CONTROL', code: 'ANIMAL_CONTROL', nameEn: 'Animal Control', nameKn: 'ಪ್ರಾಣಿ ನಿಯಂತ್ರಣ', headUserId: null, isActive: true },
  { id: 'PARKS', code: 'PARKS', nameEn: 'Parks', nameKn: 'ಉದ್ಯಾನವನಗಳು', headUserId: null, isActive: true },
  { id: 'TOWN_PLANNING', code: 'TOWN_PLANNING', nameEn: 'Town Planning', nameKn: 'ನಗರ ಯೋಜನೆ', headUserId: null, isActive: true },
  { id: 'REVENUE', code: 'REVENUE', nameEn: 'Revenue', nameKn: 'ಕಂದಾಯ ವಿಭಾಗ', headUserId: null, isActive: true },
  { id: 'MESCOM', code: 'MESCOM', nameEn: 'MESCOM', nameKn: 'ಮೆಸ್ಕಾಂ (ವಿದ್ಯುತ್)', headUserId: null, isActive: true },
];

export const AdminWebScreen: React.FC = () => {
  const { t } = useTranslation();
  const { session, tickets: appTickets, wards: appWards, openTicketDetail, showToast, transitionStatus } = useAppState();
  const isSuperAdmin = String(session?.role ?? '').toLowerCase() === 'super_admin';

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [wards, setWards] = useState<WardCatalogRecord[]>([]);
  const [complaints, setComplaints] = useState<GrievanceTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  // Create Staff modal state
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newTempPwd, setNewTempPwd] = useState('');
  const [newRole, setNewRole] = useState<ServerRole>('ward_engineer');
  const [newDeptId, setNewDeptId] = useState('ENGINEERING_ROADS');
  const [newWardId, setNewWardId] = useState<string>('12');

  // Create Department state
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptEn, setNewDeptEn] = useState('');
  const [newDeptKn, setNewDeptKn] = useState('');

  // Create Category state
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatDept, setNewCatDept] = useState('ENGINEERING_ROADS');
  const [newCatEn, setNewCatEn] = useState('');
  const [newCatKn, setNewCatKn] = useState('');

  const loadSection = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, deptRes, catRes, wardRes] = await Promise.all([
        authClient.authedFetch('/admin/dashboard'),
        authClient.authedFetch('/admin/departments'),
        authClient.authedFetch('/admin/categories'),
        authClient.authedFetch('/admin/wards'),
      ]);
      if (!dashRes.ok) {
        const err = (await dashRes.json().catch(() => ({}))) as { error?: string };
        if (dashRes.status === 404 && typeof err.error !== 'string') {
          const deptMap = new Map<string, { departmentId: string; total: number; open: number }>();
          for (const tk of appTickets) {
            const key = tk.departmentId ?? tk.agencyId ?? 'ENGINEERING_ROADS';
            const entry = deptMap.get(key) ?? { departmentId: key, total: 0, open: 0 };
            entry.total += 1;
            if (tk.status !== 'CITIZEN_VERIFIED') entry.open += 1;
            deptMap.set(key, entry);
          }
          setDashboard({
            counts: {
              totalComplaints: appTickets.length,
              openComplaints: appTickets.filter((tk) => tk.status !== 'CITIZEN_VERIFIED').length,
              escalatedComplaints: appTickets.filter((tk) => tk.status === 'ESCALATED' || tk.status === 'REOPENED').length,
              resolvedComplaints: appTickets.filter((tk) => tk.status === 'CITIZEN_VERIFIED').length,
              totalUsers: 1,
              staffUsers: 1,
              activeDepartments: STATIC_DEPARTMENTS.length,
              activeWards: appWards.length,
            },
            byDepartment: Array.from(deptMap.values()),
          });
          setDepartments((prev) => (prev.length > 0 ? prev : STATIC_DEPARTMENTS));
          setWards((prev) =>
            prev.length > 0
              ? prev
              : appWards.map((w) => ({
                  wardNumber: w.wardId,
                  nameEn: w.nameEn,
                  nameKn: w.nameKn,
                  zone: w.smcZone,
                  isActive: true,
                })),
          );
          setComplaints(appTickets);
          setUsers(
            session
              ? [
                  {
                    id: session.uid,
                    username: session.username ?? 'BHUVAN_BM',
                    fullName: session.name,
                    phone: session.phone || null,
                    role: (String(session.role).toLowerCase() as ServerRole) || 'super_admin',
                    departmentId: session.departmentId ?? null,
                    wardId: session.assignedWardId,
                    isDemo: Boolean(session.isDemo),
                    isBlocked: false,
                    mustChangePassword: false,
                    failedAttempts: 0,
                    createdAt: Date.now(),
                  },
                ]
              : [],
          );
          setAuditLogs(
            appTickets.flatMap((tk) =>
              tk.auditTimeline.map((ev) => ({
                id: ev.eventId,
                actorUserId: ev.actorUid,
                actorUsername: ev.actorName,
                actorRole: String(ev.actorRole),
                action: ev.actionType,
                entityType: 'tickets',
                entityId: tk.ticketId,
                oldValue: null,
                newValue: { notes: ev.notes },
                createdAt: ev.timestampEpoch,
              })),
            ),
          );
          return;
        }
        throw new Error(err.error ?? `Admin API error (${dashRes.status})`);
      }
      setDashboard((await dashRes.json()) as DashboardData);
      if (deptRes.ok) setDepartments((await deptRes.json()) as DepartmentRecord[]);
      if (catRes.ok) setCategories((await catRes.json()) as CategoryRecord[]);
      if (wardRes.ok) setWards((await wardRes.json()) as WardCatalogRecord[]);

      if (isSuperAdmin) {
        const uRes = await authClient.authedFetch('/admin/users');
        if (uRes.ok) setUsers((await uRes.json()) as AdminUserRecord[]);
      }

      const [cRes, aRes] = await Promise.all([
        authClient.authedFetch('/admin/complaints'),
        authClient.authedFetch('/admin/audit'),
      ]);
      if (cRes.ok) setComplaints((await cRes.json()) as GrievanceTicket[]);
      if (aRes.ok) setAuditLogs((await aRes.json()) as AuditLogRecord[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, appTickets, appWards, session]);

  useEffect(() => {
    void loadSection();
  }, [loadSection]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authClient.authedFetch('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          username: newUsername.trim(),
          fullName: newFullName.trim(),
          phone: newPhone.trim() || undefined,
          temporaryPassword: newTempPwd,
          role: newRole,
          departmentId: ['field_worker', 'ward_engineer', 'department_head'].includes(newRole)
            ? newDeptId
            : null,
          wardId: ['field_worker', 'ward_engineer'].includes(newRole)
            ? Number(newWardId)
            : null,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Create user failed');
      triggerHaptic('success');
      showToast('Staff account created (password change required on first login).');
      setCreateUserOpen(false);
      setNewUsername('');
      setNewFullName('');
      setNewPhone('');
      setNewTempPwd('');
      await loadSection();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error creating user');
    }
  };

  const handleToggleBlock = async (u: AdminUserRecord) => {
    const res = await authClient.authedFetch(`/admin/users/${encodeURIComponent(u.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isBlocked: !u.isBlocked }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      showToast(json.error ?? 'Failed to update user');
      return;
    }
    triggerHaptic('success');
    showToast(u.isBlocked ? `${u.username} unblocked.` : `${u.username} blocked immediately.`);
    await loadSection();
  };

  const handleResetPassword = async (u: AdminUserRecord) => {
    const tempPwd = window.prompt(`Enter new temporary password (min 8 chars) for ${u.username}:`);
    if (!tempPwd) return;
    const res = await authClient.authedFetch(`/admin/users/${encodeURIComponent(u.id)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ temporaryPassword: tempPwd }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      showToast(json.error ?? 'Reset failed');
      return;
    }
    triggerHaptic('success');
    showToast(`Password reset for ${u.username}. Active sessions revoked.`);
    await loadSection();
  };

  const handleUpdateUserRoleScope = async (u: AdminUserRecord, patch: { role?: ServerRole; departmentId?: string | null; wardId?: number | null }) => {
    const res = await authClient.authedFetch(`/admin/users/${encodeURIComponent(u.id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      showToast(json.error ?? 'Update failed');
      return;
    }
    triggerHaptic('success');
    showToast('Updated role & scope.');
    await loadSection();
  };

  const handleToggleDeptActive = async (d: DepartmentRecord) => {
    const res = await authClient.authedFetch(`/admin/departments/${encodeURIComponent(d.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !d.isActive }),
    });
    if (res.ok) {
      showToast(`${d.nameEn} ${d.isActive ? 'deactivated' : 'activated'}.`);
      await loadSection();
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authClient.authedFetch('/admin/departments', {
      method: 'POST',
      body: JSON.stringify({ code: newDeptCode, nameEn: newDeptEn, nameKn: newDeptKn }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      showToast(json.error ?? 'Failed to add department');
      return;
    }
    setNewDeptCode('');
    setNewDeptEn('');
    setNewDeptKn('');
    await loadSection();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authClient.authedFetch('/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ departmentId: newCatDept, code: newCatCode, nameEn: newCatEn, nameKn: newCatKn }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      showToast(json.error ?? 'Failed to add category');
      return;
    }
    setNewCatCode('');
    setNewCatEn('');
    setNewCatKn('');
    await loadSection();
  };

  const handleToggleCatActive = async (c: CategoryRecord) => {
    const res = await authClient.authedFetch(`/admin/categories/${encodeURIComponent(c.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (res.ok) await loadSection();
  };

  const handleToggleWardActive = async (w: WardCatalogRecord) => {
    const res = await authClient.authedFetch(`/admin/wards/${w.wardNumber}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !w.isActive }),
    });
    if (res.ok) await loadSection();
  };

  const handleEscalateComplaint = async (ticketId: string) => {
    const res = await authClient.authedFetch(`/staff/complaints/${encodeURIComponent(ticketId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: 'ESCALATED', notes: 'Escalated from Commissioner / Admin Console' }),
    });
    if (res.status === 404) {
      await transitionStatus(ticketId, 'ESCALATED', 'Escalated from Commissioner / Admin Console');
      showToast(`Ticket ${ticketId} escalated.`);
      await loadSection();
      return;
    }
    if (res.ok) {
      showToast(`Ticket ${ticketId} escalated.`);
      await loadSection();
    }
  };

  return (
    <LargeTitleScaffold
      title={isSuperAdmin ? 'Super Admin' : 'Commissioner'}
      trailingAction={
        section !== 'dashboard' ? (
          <button
            type="button"
            onClick={() => setSection('dashboard')}
            style={{
              border: 'none',
              background: 'transparent',
              color: '#007AFF',
              fontWeight: 600,
              fontSize: 15,
              cursor: 'pointer',
            }}
          >
            ‹ Dashboard
          </button>
        ) : undefined
      }
      subtitlePill={
        <span className="ios-caption" style={{ color: '#007AFF', fontWeight: 700 }}>
          {session?.username ?? session?.name} • {String(session?.role).toUpperCase()}
        </span>
      }
    >
      <div style={{ marginBottom: 12 }}>
        <SegmentedControl<AdminSection>
          value={section}
          onChange={setSection}
          options={
            isSuperAdmin
              ? [
                  { value: 'dashboard', label: 'Stats' },
                  { value: 'users', label: 'Users' },
                  { value: 'departments', label: 'Depts' },
                  { value: 'categories', label: 'Cats' },
                  { value: 'wards', label: 'Wards' },
                  { value: 'complaints', label: 'Tickets' },
                  { value: 'audit', label: 'Audit' },
                ]
              : [
                  { value: 'dashboard', label: 'Stats' },
                  { value: 'complaints', label: 'Tickets' },
                  { value: 'departments', label: 'Depts' },
                  { value: 'audit', label: 'Audit' },
                ]
          }
        />
      </div>

      {error && (
        <SquircleCard style={{ borderColor: '#FF3B30', marginBottom: 12 }}>
          <div className="ios-caption" style={{ color: '#FF3B30', fontWeight: 700 }}>
            {error}
          </div>
        </SquircleCard>
      )}

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <ShimmerLoader height={90} />
          <ShimmerLoader height={120} />
        </div>
      ) : (
        <>
          {section === 'dashboard' && dashboard && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <SquircleCard>
                  <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>Open Complaints</div>
                  <div className="ios-title-2" style={{ color: '#FF9500', marginTop: 4 }}>{dashboard.counts.openComplaints}</div>
                </SquircleCard>
                <SquircleCard>
                  <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>Resolved Complaints</div>
                  <div className="ios-title-2" style={{ color: '#34C759', marginTop: 4 }}>{dashboard.counts.resolvedComplaints}</div>
                </SquircleCard>
                <SquircleCard>
                  <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>Escalated / Reopened</div>
                  <div className="ios-title-2" style={{ color: '#FF3B30', marginTop: 4 }}>{dashboard.counts.escalatedComplaints}</div>
                </SquircleCard>
                <SquircleCard>
                  <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>Users / Staff</div>
                  <div className="ios-title-2" style={{ color: '#007AFF', marginTop: 4 }}>
                    {dashboard.counts.totalUsers} ({dashboard.counts.staffUsers} staff)
                  </div>
                </SquircleCard>
              </div>

              <SquircleCard>
                <div className="ios-headline" style={{ marginBottom: 8 }}>Complaints by Department</div>
                {dashboard.byDepartment.length === 0 ? (
                  <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>No complaints logged yet.</div>
                ) : (
                  dashboard.byDepartment.map((row) => (
                    <div key={row.departmentId} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '0.5px solid var(--hairline)' }}>
                      <span className="ios-caption" style={{ fontWeight: 600 }}>{row.departmentId}</span>
                      <span className="ios-caption" style={{ color: '#007AFF', fontWeight: 700 }}>{row.open} open / {row.total} total</span>
                    </div>
                  ))
                )}
              </SquircleCard>
            </div>
          )}

          {section === 'users' && isSuperAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                data-testid="admin-open-create-user-btn"
                onClick={() => setCreateUserOpen(true)}
                style={{
                  border: 'none',
                  borderRadius: 14,
                  padding: '12px',
                  background: '#007AFF',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Create Staff / User Account
              </button>

              {users.length === 0 ? (
                <SquircleCard><div className="ios-caption">No users found.</div></SquircleCard>
              ) : (
                users.map((u) => (
                  <SquircleCard key={u.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span className="ios-headline">{u.fullName} (@{u.username})</span>
                      <span
                        className="ios-footnote"
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: u.isBlocked ? 'rgba(255,59,48,0.16)' : 'rgba(52,199,89,0.16)',
                          color: u.isBlocked ? '#FF3B30' : '#34C759',
                          fontWeight: 700,
                        }}
                      >
                        {u.isBlocked ? 'BLOCKED' : u.role}
                      </span>
                    </div>
                    <div className="ios-caption" style={{ color: 'var(--label-secondary)', marginBottom: 8 }}>
                      Dept: {u.departmentId ?? 'City-wide'} • Ward: {u.wardId ?? 'All'}
                      {u.mustChangePassword ? ' • Temp Password Pending' : ''}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                      <select
                        value={u.role}
                        onChange={(e) => void handleUpdateUserRoleScope(u, { role: e.target.value as ServerRole })}
                        style={{ padding: '6px', borderRadius: 8, border: '0.5px solid var(--separator)', fontSize: 11 }}
                      >
                        <option value="citizen">citizen</option>
                        <option value="field_worker">field_worker</option>
                        <option value="ward_engineer">ward_engineer</option>
                        <option value="department_head">department_head</option>
                        <option value="commissioner">commissioner</option>
                        <option value="super_admin">super_admin</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleResetPassword(u)}
                        style={{
                          border: '0.5px solid var(--separator)',
                          borderRadius: 8,
                          padding: '6px',
                          background: 'var(--bg-grouped)',
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Reset Pwd
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleBlock(u)}
                        style={{
                          border: 'none',
                          borderRadius: 8,
                          padding: '6px',
                          background: u.isBlocked ? '#34C759' : '#FF3B30',
                          color: '#FFFFFF',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {u.isBlocked ? 'Unblock' : 'Block'}
                      </button>
                    </div>
                  </SquircleCard>
                ))
              )}
            </div>
          )}

          {section === 'departments' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {isSuperAdmin && (
                <SquircleCard>
                  <div className="ios-headline" style={{ marginBottom: 8 }}>Add Department</div>
                  <form onSubmit={(e) => void handleCreateDept(e)} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input value={newDeptCode} onChange={(e) => setNewDeptCode(e.target.value)} placeholder="Code (e.g. SMART_BUS)" required style={{ padding: 9, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
                    <input value={newDeptEn} onChange={(e) => setNewDeptEn(e.target.value)} placeholder="Name (English)" required style={{ padding: 9, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
                    <input value={newDeptKn} onChange={(e) => setNewDeptKn(e.target.value)} placeholder="Name (Kannada)" required style={{ padding: 9, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
                    <button type="submit" style={{ border: 'none', borderRadius: 10, padding: 10, background: '#007AFF', color: '#fff', fontWeight: 700 }}>Save Department</button>
                  </form>
                </SquircleCard>
              )}
              {departments.map((d) => (
                <SquircleCard key={d.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="ios-headline">{d.nameEn}</div>
                      <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>{d.nameKn} • {d.code}</div>
                    </div>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleToggleDeptActive(d)}
                        style={{
                          border: 'none',
                          borderRadius: 999,
                          padding: '6px 12px',
                          background: d.isActive ? 'rgba(52,199,89,0.16)' : 'rgba(255,59,48,0.16)',
                          color: d.isActive ? '#34C759' : '#FF3B30',
                          fontWeight: 700,
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        {d.isActive ? 'Active' : 'Inactive'}
                      </button>
                    )}
                  </div>
                </SquircleCard>
              ))}
            </div>
          )}

          {section === 'categories' && isSuperAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <SquircleCard>
                <div className="ios-headline" style={{ marginBottom: 8 }}>Add Category</div>
                <form onSubmit={(e) => void handleCreateCategory(e)} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <select value={newCatDept} onChange={(e) => setNewCatDept(e.target.value)} style={{ padding: 9, borderRadius: 10, border: '0.5px solid var(--separator)' }}>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.nameEn}</option>
                    ))}
                  </select>
                  <input value={newCatCode} onChange={(e) => setNewCatCode(e.target.value)} placeholder="Code (e.g. broken_curb)" required style={{ padding: 9, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
                  <input value={newCatEn} onChange={(e) => setNewCatEn(e.target.value)} placeholder="Category (English)" required style={{ padding: 9, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
                  <input value={newCatKn} onChange={(e) => setNewCatKn(e.target.value)} placeholder="Category (Kannada)" required style={{ padding: 9, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
                  <button type="submit" style={{ border: 'none', borderRadius: 10, padding: 10, background: '#007AFF', color: '#fff', fontWeight: 700 }}>Add Category</button>
                </form>
              </SquircleCard>
              {categories.map((c) => (
                <SquircleCard key={c.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="ios-headline">{c.nameEn}</div>
                      <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>{c.departmentId} • {c.urgencyTier} • {c.slaHours}h</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleCatActive(c)}
                      style={{
                        border: 'none',
                        borderRadius: 999,
                        padding: '6px 12px',
                        background: c.isActive ? 'rgba(52,199,89,0.16)' : 'rgba(255,59,48,0.16)',
                        color: c.isActive ? '#34C759' : '#FF3B30',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      {c.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                </SquircleCard>
              ))}
            </div>
          )}

          {section === 'wards' && isSuperAdmin && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {wards.map((w) => (
                <SquircleCard key={w.wardNumber}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div className="ios-headline">Ward {w.wardNumber} • {w.nameEn}</div>
                      <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>{w.nameKn} • {w.zone} Zone</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleWardActive(w)}
                      style={{
                        border: 'none',
                        borderRadius: 999,
                        padding: '5px 10px',
                        background: w.isActive ? 'rgba(52,199,89,0.16)' : 'rgba(255,59,48,0.16)',
                        color: w.isActive ? '#34C759' : '#FF3B30',
                        fontWeight: 700,
                        fontSize: 11,
                      }}
                    >
                      {w.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                </SquircleCard>
              ))}
            </div>
          )}

          {section === 'complaints' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {complaints.length === 0 ? (
                <SquircleCard><div className="ios-caption">No complaints found.</div></SquircleCard>
              ) : (
                complaints.map((tk) => (
                  <SquircleCard key={tk.ticketId}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span className="ios-footnote" style={{ color: '#007AFF', fontWeight: 700 }}>
                        {tk.ticketId} • W{tk.wardId} • {tk.departmentId ?? tk.agencyId}
                      </span>
                      <UrgencyPill tier={tk.urgencyTier} label={t.urgencies[tk.urgencyTier]} />
                    </div>
                    <div className="ios-headline" style={{ marginBottom: 6 }}>{tk.title}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <StatusBadge status={tk.status} label={t.statuses[tk.status]} />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" onClick={() => openTicketDetail(tk.ticketId)} style={{ border: '0.5px solid var(--separator)', borderRadius: 8, padding: '5px 10px', background: 'var(--bg-grouped)', fontSize: 12, fontWeight: 600 }}>Open</button>
                        {tk.status !== 'CITIZEN_VERIFIED' && (
                          <button type="button" onClick={() => void handleEscalateComplaint(tk.ticketId)} style={{ border: 'none', borderRadius: 8, padding: '5px 10px', background: '#FF3B30', color: '#fff', fontSize: 12, fontWeight: 700 }}>Escalate</button>
                        )}
                      </div>
                    </div>
                  </SquircleCard>
                ))
              )}
            </div>
          )}

          {section === 'audit' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {auditLogs.length === 0 ? (
                <SquircleCard><div className="ios-caption">No audit events recorded yet.</div></SquircleCard>
              ) : (
                auditLogs.map((a) => (
                  <SquircleCard key={a.id}>
                    <div className="ios-footnote" style={{ color: '#007AFF', fontWeight: 700 }}>
                      {a.action} • {new Date(a.createdAt).toLocaleString()}
                    </div>
                    <div className="ios-caption" style={{ fontWeight: 600 }}>
                      {a.actorUsername ?? 'system'} ({a.actorRole ?? 'system'}) → {a.entityType}/{a.entityId}
                    </div>
                    {a.oldValue != null && (
                      <div className="ios-footnote" style={{ color: 'var(--label-secondary)', wordBreak: 'break-word' }}>
                        Old: {JSON.stringify(a.oldValue)}
                      </div>
                    )}
                    {a.newValue != null && (
                      <div className="ios-footnote" style={{ color: '#0D9488', wordBreak: 'break-word' }}>
                        New: {JSON.stringify(a.newValue)}
                      </div>
                    )}
                  </SquircleCard>
                ))
              )}
            </div>
          )}
        </>
      )}

      <IOSSheet open={createUserOpen} onClose={() => setCreateUserOpen(false)} title="Create Staff Account" detent="large">
        <form onSubmit={(e) => void handleCreateUser(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input value={newFullName} onChange={(e) => setNewFullName(e.target.value)} placeholder="Full Name" required style={{ padding: 10, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
          <input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="Username (unique)" required style={{ padding: 10, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
          <input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Phone (+91...)" style={{ padding: 10, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
          <input type="password" value={newTempPwd} onChange={(e) => setNewTempPwd(e.target.value)} placeholder="Temporary Password (min 8 chars)" minLength={8} required style={{ padding: 10, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
          <select value={newRole} onChange={(e) => setNewRole(e.target.value as ServerRole)} style={{ padding: 10, borderRadius: 10, border: '0.5px solid var(--separator)' }}>
            <option value="field_worker">Field Worker</option>
            <option value="ward_engineer">Ward Engineer</option>
            <option value="department_head">Department Head</option>
            <option value="commissioner">Commissioner</option>
            <option value="super_admin">Super Admin</option>
          </select>
          {['field_worker', 'ward_engineer', 'department_head'].includes(newRole) && (
            <select value={newDeptId} onChange={(e) => setNewDeptId(e.target.value)} style={{ padding: 10, borderRadius: 10, border: '0.5px solid var(--separator)' }}>
              {departments.filter((d) => d.isActive).map((d) => (
                <option key={d.id} value={d.id}>{d.nameEn}</option>
              ))}
            </select>
          )}
          {['field_worker', 'ward_engineer'].includes(newRole) && (
            <input type="number" min={1} max={35} value={newWardId} onChange={(e) => setNewWardId(e.target.value)} placeholder="Ward Number (1-35)" required style={{ padding: 10, borderRadius: 10, border: '0.5px solid var(--separator)' }} />
          )}
          <button type="submit" style={{ border: 'none', borderRadius: 12, padding: 12, background: '#007AFF', color: '#fff', fontWeight: 700 }}>
            Create Staff User
          </button>
        </form>
      </IOSSheet>
    </LargeTitleScaffold>
  );
};
