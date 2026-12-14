import React, { useMemo, useState } from 'react';
import { SHIVAMOGGA_AGENCIES } from '@/data/seed/agencies';
import { getTicketDisplayText } from '@/data/seed/seedTickets';
import type { GrievanceTicket } from '@/domain/models/types';
import { useTranslation } from '@/localization/useTranslation';
import { useAppState } from '@/ui/context/AppStateContext';
import {
  LargeTitleScaffold,
  SegmentedControl,
  SquircleCard,
  StatusBadge,
  UrgencyPill,
} from '@/ui/design-system/IosPrimitives';
import { ShivamoggaVectorMap } from '@/ui/design-system/ShivamoggaVectorMap';

type StatusFilter = 'all' | 'active' | 'verify' | 'closed';
type ViewMode = 'list' | 'map';

export function formatSlaCountdown(slaEpoch: number, nowEpoch = Date.now()): {
  overdue: boolean;
  label: string;
} {
  const diffMs = slaEpoch - nowEpoch;
  const absHours = Math.abs(diffMs) / 3600000;
  const hrs = Math.floor(absHours);
  const mins = Math.floor((absHours - hrs) * 60);
  return {
    overdue: diffMs < 0,
    label: `${hrs}h ${mins}m`,
  };
}

export const TrackScreen: React.FC = () => {
  const { language, t } = useTranslation();
  const { wards, tickets, openTicketDetail } = useAppState();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [query, setQuery] = useState('');

  const filteredTickets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((tk) => {
      if (statusFilter === 'active') {
        if (['PROOF_SUBMITTED', 'CITIZEN_VERIFIED'].includes(tk.status)) return false;
      } else if (statusFilter === 'verify') {
        if (tk.status !== 'PROOF_SUBMITTED') return false;
      } else if (statusFilter === 'closed') {
        if (tk.status !== 'CITIZEN_VERIFIED') return false;
      }

      if (!q) return true;
      return (
        tk.ticketId.toLowerCase().includes(q) ||
        tk.title.toLowerCase().includes(q) ||
        tk.addressLabel.toLowerCase().includes(q) ||
        tk.agencyId.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, query]);

  const renderTicketCard = (ticket: GrievanceTicket) => {
    const sla = formatSlaCountdown(ticket.slaDeadlineEpoch);
    const agency = SHIVAMOGGA_AGENCIES[ticket.agencyId];
    const display = getTicketDisplayText(ticket, language);

    return (
      <SquircleCard
        key={ticket.ticketId}
        onClick={() => openTicketDetail(ticket.ticketId)}
        testId={`track-ticket-${ticket.ticketId}`}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 6,
          }}
        >
          <span className="ios-footnote" style={{ color: agency.accentColor, fontWeight: 700 }}>
            {ticket.ticketId} • W{ticket.wardId}
          </span>
          <UrgencyPill tier={ticket.urgencyTier} label={t.urgencies[ticket.urgencyTier]} />
        </div>
        <div className="ios-headline" style={{ marginBottom: 4 }}>
          {display.title}
        </div>
        <div className="ios-caption" style={{ color: 'var(--label-secondary)', marginBottom: 10 }}>
          {ticket.assignedOfficerRole}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <StatusBadge status={ticket.status} label={t.statuses[ticket.status]} />
          {ticket.status !== 'CITIZEN_VERIFIED' && (
            <span
              className="ios-footnote"
              style={{
                color: sla.overdue ? '#FF3B30' : '#0D9488',
                fontWeight: 700,
              }}
            >
              {sla.overdue ? t.track.slaOverdue : t.track.slaRemaining}: {sla.label}
            </span>
          )}
        </div>
      </SquircleCard>
    );
  };

  return (
    <LargeTitleScaffold title={t.track.largeTitle}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.track.searchPlaceholder}
          style={{
            width: '100%',
            padding: '10px 14px',
            borderRadius: 14,
            border: '0.5px solid var(--hairline)',
            background: 'var(--bg-card)',
            color: 'var(--label-primary)',
            fontSize: 14,
          }}
        />

        <SegmentedControl<StatusFilter>
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: t.track.filterAll },
            { value: 'active', label: t.track.filterActive },
            { value: 'verify', label: t.track.filterVerify },
            { value: 'closed', label: t.track.filterClosed },
          ]}
        />

        <SegmentedControl<ViewMode>
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: 'list', label: t.track.filterList },
            { value: 'map', label: t.track.filterMap },
          ]}
        />
      </div>

      {viewMode === 'map' ? (
        <ShivamoggaVectorMap
          wards={wards}
          tickets={filteredTickets}
          onSelectTicket={(tk) => openTicketDetail(tk.ticketId)}
          height={340}
        />
      ) : filteredTickets.length === 0 ? (
        <SquircleCard>
          <div className="ios-subheadline" style={{ textAlign: 'center', color: 'var(--label-secondary)' }}>
            {t.track.noTicketsFound}
          </div>
        </SquircleCard>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filteredTickets.map(renderTicketCard)}
        </div>
      )}
    </LargeTitleScaffold>
  );
};
