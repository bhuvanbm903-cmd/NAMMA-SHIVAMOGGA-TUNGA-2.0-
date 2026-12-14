import React, { useMemo, useState } from 'react';
import { SHIVAMOGGA_AGENCIES } from '@/data/seed/agencies';
import { getTicketDisplayText } from '@/data/seed/seedTickets';
import type { AppLanguage } from '@/domain/models/types';
import { haversineDistanceMeters } from '@/domain/services/geo';
import { useTranslation } from '@/localization/useTranslation';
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
import {
  SfCameraIcon,
  SfPinIcon,
  SfSearchIcon,
  SfWarningIcon,
  SfWavesIcon,
} from '@/ui/design-system/SfIcons';

type FeedSort = 'nearest' | 'upvoted' | 'critical';

export const HomeScreen: React.FC = () => {
  const { language, setLanguage, t } = useTranslation();
  const {
    wards,
    tickets,
    broadcasts,
    loading,
    currentWard,
    setSelectedWardId,
    setActiveTab,
    openTicketDetail,
    upvoteTicket,
    session,
    showToast,
  } = useAppState();

  const [sortBy, setSortBy] = useState<FeedSort>('nearest');
  const [wardPickerOpen, setWardPickerOpen] = useState(false);

  const wardName =
    language === 'kn'
      ? currentWard.nameKn
      : language === 'hi'
        ? currentWard.nameHi
        : currentWard.nameEn;

  const latestBroadcast = broadcasts[0];
  const monsoonText = latestBroadcast
    ? language === 'kn'
      ? latestBroadcast.titleKn
      : language === 'hi'
        ? latestBroadcast.titleHi
        : latestBroadcast.titleEn
    : '';

  const wardActiveCount = useMemo(
    () =>
      tickets.filter(
        (tk) => tk.wardId === currentWard.wardId && tk.status !== 'CITIZEN_VERIFIED',
      ).length + currentWard.pendingCount,
    [tickets, currentWard],
  );

  const sortedTickets = useMemo(() => {
    const list = [...tickets];
    if (sortBy === 'nearest') {
      list.sort(
        (a, b) =>
          haversineDistanceMeters(currentWard.centroid, a.geoPoint) -
          haversineDistanceMeters(currentWard.centroid, b.geoPoint),
      );
    } else if (sortBy === 'upvoted') {
      list.sort((a, b) => b.upvoteCount - a.upvoteCount);
    } else {
      const rank = { P0: 0, P1: 1, P2: 2, P3: 3 };
      list.sort((a, b) => rank[a.urgencyTier] - rank[b.urgencyTier]);
    }
    return list;
  }, [tickets, sortBy, currentWard]);

  return (
    <>
      <LargeTitleScaffold
        title={t.home.largeTitle}
        trailingAction={
          <div
            style={{
              display: 'flex',
              gap: 2,
              padding: 2,
              borderRadius: 999,
              background: 'var(--bg-pill)',
            }}
          >
            {(
              [
                { id: 'kn', label: 'ಕ' },
                { id: 'en', label: 'EN' },
                { id: 'hi', label: 'हि' },
              ] as { id: AppLanguage; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`quick-lang-${opt.id}`}
                onClick={() => {
                  triggerHaptic('selection');
                  setLanguage(opt.id);
                }}
                className="ios-footnote"
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '3px 8px',
                  fontWeight: 700,
                  background: language === opt.id ? 'var(--bg-card)' : 'transparent',
                  color: language === opt.id ? '#007AFF' : 'var(--label-secondary)',
                  cursor: 'pointer',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
        subtitlePill={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              data-testid="ward-pill-btn"
              onClick={() => {
                triggerHaptic('selection');
                setWardPickerOpen(true);
              }}
              className="ios-caption"
              style={{
                border: '0.5px solid rgba(13, 148, 136, 0.35)',
                background: 'rgba(13, 148, 136, 0.14)',
                color: '#0D9488',
                padding: '5px 11px',
                borderRadius: 999,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                cursor: 'pointer',
              }}
            >
              <SfPinIcon size={13} color="#0D9488" />
              <span>{t.home.wardPrefix} {currentWard.wardId} • {wardName}</span>
            </button>
          </div>
        }
      >
        {/* Tunga Weather / Monsoon Alert Strip */}
        {monsoonText && (
          <div
            style={{
              marginBottom: 14,
              padding: '10px 13px',
              borderRadius: 14,
              background: 'rgba(255, 149, 0, 0.14)',
              border: '0.5px solid rgba(255, 149, 0, 0.35)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <SfWavesIcon size={20} color="#FF9500" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="ios-footnote" style={{ color: '#FF9500', fontWeight: 700 }}>
                {t.home.monsoonAlertPrefix}
              </div>
              <div className="ios-caption" style={{ color: 'var(--label-primary)' }}>
                {monsoonText}
              </div>
            </div>
          </div>
        )}

        {/* Quick Action Hero Card (Glassmorphic) */}
        <div
          style={{
            borderRadius: 22,
            padding: '18px 16px',
            marginBottom: 18,
            background:
              'linear-gradient(135deg, rgba(0, 122, 255, 0.94) 0%, rgba(13, 148, 136, 0.94) 100%)',
            color: '#FFFFFF',
            boxShadow: '0 14px 32px rgba(0, 122, 255, 0.25)',
            backdropFilter: 'blur(20px)',
          }}
        >
          <div className="ios-title-2" style={{ color: '#FFFFFF', marginBottom: 4 }}>
            {t.home.reportHeroTitle}
          </div>
          <div
            className="ios-caption"
            style={{ color: 'rgba(255,255,255,0.88)', marginBottom: 14 }}
          >
            {t.home.reportHeroSub}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <button
              type="button"
              data-testid="hero-report-btn"
              onClick={() => {
                triggerHaptic('impact');
                setActiveTab('report');
              }}
              style={{
                border: 'none',
                borderRadius: 13,
                padding: '10px 6px',
                background: '#FFFFFF',
                color: '#007AFF',
                fontWeight: 700,
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <SfCameraIcon size={15} color="#007AFF" />
              <span>{t.tabs.report}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('track');
              }}
              style={{
                border: '1px solid rgba(255,255,255,0.35)',
                borderRadius: 13,
                padding: '10px 6px',
                background: 'rgba(255,255,255,0.16)',
                color: '#FFFFFF',
                fontWeight: 600,
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <SfSearchIcon size={14} color="#FFFFFF" />
              <span>{t.home.trackAction}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('warning');
                showToast('112 / MESCOM 1912 Emergency Desk Ready');
                setActiveTab('civicHub');
              }}
              style={{
                border: '1px solid rgba(255,255,255,0.35)',
                borderRadius: 13,
                padding: '10px 6px',
                background: 'rgba(255, 59, 48, 0.85)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <SfWarningIcon size={14} color="#FFFFFF" />
              <span>{t.home.emergencyAction}</span>
            </button>
          </div>
        </div>

        {/* Live City Pulse Carousel */}
        <div style={{ marginBottom: 18 }}>
          <h2 className="ios-headline" style={{ marginBottom: 10 }}>
            {t.home.livePulseTitle}
          </h2>
          <div
            className="hide-scrollbar"
            style={{
              display: 'flex',
              gap: 10,
              overflowX: 'auto',
              paddingBottom: 4,
            }}
          >
            <SquircleCard style={{ minWidth: 152, flexShrink: 0 }}>
              <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {t.home.activeIssuesStat}
              </div>
              <div className="ios-title-2" style={{ color: '#007AFF', marginTop: 4 }}>
                {wardActiveCount}
              </div>
              <div className="ios-footnote" style={{ color: '#0D9488', marginTop: 4 }}>
                {t.home.wardPrefix} {currentWard.wardId} • {currentWard.smcZone}
              </div>
            </SquircleCard>

            <SquircleCard style={{ minWidth: 158, flexShrink: 0 }}>
              <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {t.home.avgSlaStat}
              </div>
              <div className="ios-title-2" style={{ color: '#34C759', marginTop: 4 }}>
                {currentWard.avgSlaHours} {language === 'kn' ? 'ಗಂಟೆ' : language === 'hi' ? 'घंटे' : 'hrs'}
              </div>
              <div className="ios-footnote" style={{ color: 'var(--label-secondary)', marginTop: 4 }}>
                {currentWard.resolutionRatePct}% {language === 'kn' ? 'SLA ಪೂರ್ಣ' : language === 'hi' ? 'SLA पूर्ण' : 'SLA Met'}
              </div>
            </SquircleCard>

            <SquircleCard style={{ minWidth: 185, flexShrink: 0 }}>
              <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {t.home.waterScheduleStat}
              </div>
              <div className="ios-headline" style={{ color: '#0D9488', marginTop: 4 }}>
                {currentWard.waterSchedule.nextReleaseLabel[language]}
              </div>
              <div className="ios-footnote" style={{ color: 'var(--label-secondary)', marginTop: 4 }}>
                {currentWard.waterSchedule.days[language]}
              </div>
            </SquircleCard>

            <SquircleCard style={{ minWidth: 190, flexShrink: 0 }}>
              <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {t.home.broadcastsStat}
              </div>
              <div className="ios-headline" style={{ color: '#5856D6', marginTop: 4 }}>
                {broadcasts.length} {language === 'kn' ? 'ಸಕ್ರಿಯ' : language === 'hi' ? 'सक्रिय' : 'Active'}
              </div>
              <div className="ios-footnote" style={{ color: 'var(--label-secondary)', marginTop: 4 }}>
                SMC • SSCL • MESCOM • DC
              </div>
            </SquircleCard>
          </div>
        </div>

        {/* Nearby Ward Issues Feed */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <h2 className="ios-headline">{t.home.nearbyFeedTitle}</h2>
          </div>

          <div style={{ marginBottom: 12 }}>
            <SegmentedControl<FeedSort>
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: 'nearest', label: t.home.sortNearest },
                { value: 'upvoted', label: t.home.sortUpvoted },
                { value: 'critical', label: t.home.sortCritical },
              ]}
            />
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ShimmerLoader height={96} />
              <ShimmerLoader height={96} />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {sortedTickets.map((ticket) => {
                const distMeters = Math.round(
                  haversineDistanceMeters(currentWard.centroid, ticket.geoPoint),
                );
                const hasUpvoted = ticket.upvotedByUids.includes(
                  session?.uid ?? 'guest-citizen',
                );
                const agency = SHIVAMOGGA_AGENCIES[ticket.agencyId];
                const display = getTicketDisplayText(ticket, language);
                return (
                  <SquircleCard
                    key={ticket.ticketId}
                    onClick={() => openTicketDetail(ticket.ticketId)}
                    testId={`feed-ticket-${ticket.ticketId}`}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        marginBottom: 6,
                      }}
                    >
                      <span
                        className="ios-footnote"
                        style={{
                          color: agency.accentColor,
                          fontWeight: 700,
                        }}
                      >
                        {agency.shortName} • {ticket.ticketId}
                      </span>
                      <UrgencyPill
                        tier={ticket.urgencyTier}
                        label={t.urgencies[ticket.urgencyTier]}
                      />
                    </div>
                    <div className="ios-headline" style={{ marginBottom: 4 }}>
                      {display.title}
                    </div>
                    <div
                      className="ios-caption"
                      style={{
                        color: 'var(--label-secondary)',
                        marginBottom: 10,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <SfPinIcon size={13} color="var(--label-secondary)" />
                      <span>{display.landmark} • {distMeters}m</span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <StatusBadge
                        status={ticket.status}
                        label={t.statuses[ticket.status]}
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHaptic('selection');
                          void upvoteTicket(ticket.ticketId);
                        }}
                        className="ios-caption"
                        style={{
                          border: '0.5px solid var(--separator)',
                          borderRadius: 999,
                          padding: '5px 11px',
                          background: hasUpvoted
                            ? 'rgba(0, 122, 255, 0.14)'
                            : 'var(--bg-grouped)',
                          color: hasUpvoted ? '#007AFF' : 'var(--label-primary)',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        ▲ {hasUpvoted ? t.home.upvoted : t.home.upvoteBoost} (
                        {ticket.upvoteCount})
                      </button>
                    </div>
                  </SquircleCard>
                );
              })}
            </div>
          )}
        </div>
      </LargeTitleScaffold>

      {/* 35-Ward Selector Sheet */}
      <IOSSheet
        open={wardPickerOpen}
        onClose={() => setWardPickerOpen(false)}
        title={`Shivamogga 35-Ward Registry`}
        detent="large"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {wards.map((w) => {
            const active = w.wardId === currentWard.wardId;
            return (
              <SquircleCard
                key={w.wardId}
                onClick={() => {
                  triggerHaptic('selection');
                  setSelectedWardId(w.wardId);
                  setWardPickerOpen(false);
                }}
                style={{
                  borderColor: active ? '#007AFF' : 'var(--hairline)',
                  background: active ? 'rgba(0, 122, 255, 0.08)' : 'var(--bg-card)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div className="ios-headline">
                      {t.home.wardPrefix} {w.wardId} •{' '}
                      {language === 'kn' ? w.nameKn : language === 'hi' ? w.nameHi : w.nameEn}
                    </div>
                    <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                      {w.localities.join(' · ')} • {w.mescomSubDiv}
                    </div>
                  </div>
                  <span className="ios-caption" style={{ color: '#0D9488', fontWeight: 700 }}>
                    {w.resolutionRatePct}%
                  </span>
                </div>
              </SquircleCard>
            );
          })}
        </div>
      </IOSSheet>
    </>
  );
};
