import React, { useState } from 'react';
import { CIVIC_HELPLINES } from '@/data/seed/agencies';
import { useTranslation } from '@/localization/useTranslation';
import { useAppState } from '@/ui/context/AppStateContext';
import {
  InsetGroupedList,
  InsetRow,
  IOSSheet,
  LargeTitleScaffold,
  SquircleCard,
  triggerHaptic,
} from '@/ui/design-system/IosPrimitives';
import {
  SfBoltIcon,
  SfBuildingIcon,
  SfDropIcon,
  SfPhoneIcon,
  SfTruckIcon,
} from '@/ui/design-system/SfIcons';

type HubSheetKind = 'tax' | 'water' | 'mescom' | 'tipper' | null;

export const CivicHubScreen: React.FC = () => {
  const { language, t } = useTranslation();
  const { currentWard, createTicket, session, setActiveTab, openTicketDetail, showToast } =
    useAppState();
  const [activeSheet, setActiveSheet] = useState<HubSheetKind>(null);

  const wardName =
    language === 'kn'
      ? currentWard.nameKn
      : language === 'hi'
        ? currentWard.nameHi
        : currentWard.nameEn;

  const handleQuickMissedTipper = async () => {
    triggerHaptic('impact');
    const created = await createTicket({
      creatorUid: session?.uid ?? 'citizen-ananya',
      creatorName: session?.name ?? 'Ananya Kulkarni',
      isAnonymous: false,
      title: `Auto-Tipper Missed Pickup — Ward ${currentWard.wardId} (${currentWard.nameEn})`,
      description: `Scheduled SWM auto-tipper (${currentWard.autoTipperWindow}) missed collection on ${currentWard.localities[0]}.`,
      explicitCategory: 'garbage_missed',
      geoPoint: currentWard.centroid,
      mediaBefore: [],
    });
    setActiveSheet(null);
    showToast(`SWM Ticket ${created.ticketId} logged!`);
    setActiveTab('track');
    openTicketDetail(created.ticketId);
  };

  const handleQuickWaterTanker = async () => {
    triggerHaptic('impact');
    const created = await createTicket({
      creatorUid: session?.uid ?? 'citizen-ananya',
      creatorName: session?.name ?? 'Ananya Kulkarni',
      isAnonymous: false,
      title: `Water Tanker Request — Ward ${currentWard.wardId} (${currentWard.nameEn})`,
      description: `Requested KUWS&DB municipal water tanker for ${currentWard.localities[0]} (${currentWard.waterSchedule.window}).`,
      explicitCategory: 'water_supply_gap',
      geoPoint: currentWard.centroid,
      mediaBefore: [],
    });
    setActiveSheet(null);
    showToast(`${t.civicHub.tankerRequestedToast} (${created.ticketId})`);
    setActiveTab('track');
    openTicketDetail(created.ticketId);
  };

  return (
    <>
      <LargeTitleScaffold
        title={t.civicHub.largeTitle}
        subtitlePill={
          <span className="ios-caption" style={{ color: '#0D9488', fontWeight: 700 }}>
            Ward {currentWard.wardId} • {wardName} • {currentWard.smcZone} Zone
          </span>
        }
      >
        <InsetGroupedList header={t.civicHub.oneWindowTitle}>
          <InsetRow
            leading={<SfBuildingIcon size={20} color="#007AFF" />}
            title={t.civicHub.propertyTax}
            subtitle={t.civicHub.propertyTaxSub}
            trailing={<span style={{ color: 'var(--label-tertiary)' }}>›</span>}
            onClick={() => setActiveSheet('tax')}
          />
          <InsetRow
            leading={<SfDropIcon size={20} color="#0D9488" />}
            title={t.civicHub.waterSchedule}
            subtitle={`${currentWard.waterSchedule.days[language]} • ${currentWard.waterSchedule.window}`}
            trailing={<span style={{ color: 'var(--label-tertiary)' }}>›</span>}
            onClick={() => setActiveSheet('water')}
          />
          <InsetRow
            leading={<SfBoltIcon size={20} color="#FF9500" />}
            title={t.civicHub.mescomOutage}
            subtitle={`${currentWard.mescomSubDiv} • 1912`}
            trailing={<span style={{ color: 'var(--label-tertiary)' }}>›</span>}
            onClick={() => setActiveSheet('mescom')}
          />
          <InsetRow
            leading={<SfTruckIcon size={20} color="#34C759" />}
            title={t.civicHub.autoTipper}
            subtitle={`${currentWard.autoTipperWindow} • ${t.civicHub.autoTipperSub}`}
            trailing={<span style={{ color: 'var(--label-tertiary)' }}>›</span>}
            showSeparator={false}
            onClick={() => setActiveSheet('tipper')}
          />
        </InsetGroupedList>

        {/* Know Your Ward Transparency Scorecard */}
        <SquircleCard style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h2 className="ios-headline">{t.civicHub.knowYourWardTitle}</h2>
            <span
              className="ios-caption"
              style={{
                background: 'rgba(52, 199, 89, 0.16)',
                color: '#34C759',
                padding: '4px 10px',
                borderRadius: 999,
                fontWeight: 700,
              }}
            >
              {currentWard.resolutionRatePct}% SLA
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {t.civicHub.corporatorLabel}
              </span>
              <span className="ios-caption" style={{ fontWeight: 600 }}>
                {language === 'kn'
                  ? currentWard.corporatorInfo.nameKn
                  : currentWard.corporatorInfo.name}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {t.civicHub.engineerLabel}
              </span>
              <span className="ios-caption" style={{ fontWeight: 600 }}>
                {currentWard.corporatorInfo.wardEngineer} ({currentWard.corporatorInfo.wardEngineerPhone})
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {t.civicHub.healthInspectorLabel}
              </span>
              <span className="ios-caption" style={{ fontWeight: 600 }}>
                {currentWard.corporatorInfo.healthInspector}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {t.civicHub.wardScoreLabel}
              </span>
              <span className="ios-caption" style={{ color: '#0D9488', fontWeight: 700 }}>
                Avg {currentWard.avgSlaHours}h • {currentWard.pendingCount} pending
              </span>
            </div>
          </div>
        </SquircleCard>

        {/* Civic Helpline Directory */}
        <InsetGroupedList header={t.civicHub.helplinesTitle}>
          {CIVIC_HELPLINES.map((hl, idx) => (
            <InsetRow
              key={hl.id}
              leading={
                <span
                  className="ios-footnote"
                  style={{
                    background: 'rgba(0, 122, 255, 0.14)',
                    color: '#007AFF',
                    padding: '4px 8px',
                    borderRadius: 8,
                    fontWeight: 700,
                  }}
                >
                  {hl.badge}
                </span>
              }
              title={
                language === 'kn'
                  ? hl.titleKn
                  : language === 'hi'
                    ? hl.titleHi
                    : hl.titleEn
              }
              subtitle={hl.number}
              trailing={
                <a
                  href={`tel:${hl.number.replace(/[^0-9+]/g, '')}`}
                  onClick={() => {
                    triggerHaptic('selection');
                    showToast(`Dialing ${hl.number}...`);
                  }}
                  style={{
                    textDecoration: 'none',
                    background: '#34C759',
                    color: '#fff',
                    padding: '5px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <SfPhoneIcon size={12} color="#FFFFFF" />
                  <span>Call</span>
                </a>
              }
              showSeparator={idx < CIVIC_HELPLINES.length - 1}
            />
          ))}
        </InsetGroupedList>
      </LargeTitleScaffold>

      {/* One-Window Portal Sheets */}
      <IOSSheet
        open={activeSheet !== null}
        onClose={() => setActiveSheet(null)}
        title={
          activeSheet === 'tax'
            ? t.civicHub.propertyTax
            : activeSheet === 'water'
              ? t.civicHub.waterSchedule
              : activeSheet === 'mescom'
                ? t.civicHub.mescomOutage
                : t.civicHub.autoTipper
        }
        detent="medium"
      >
        {activeSheet === 'tax' && (
          <SquircleCard>
            <p className="ios-subheadline" style={{ marginBottom: 12 }}>
              Shivamogga City Corporation (SMC) Property Tax Self-Assessment System (SAS) & e-Khata verification portal.
            </p>
            <div className="ios-caption" style={{ color: 'var(--label-secondary)', marginBottom: 12 }}>
              Ward {currentWard.wardId} ({currentWard.nameEn}) • SMC {currentWard.smcZone} Zone Revenue Office
            </div>
            <a
              href="https://shivamoggacity.mrc.gov.in"
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'block',
                textAlign: 'center',
                textDecoration: 'none',
                borderRadius: 12,
                padding: '12px',
                background: '#007AFF',
                color: '#FFFFFF',
                fontWeight: 700,
              }}
            >
              Open shivamoggacity.mrc.gov.in ↗
            </a>
          </SquircleCard>
        )}

        {activeSheet === 'water' && (
          <SquircleCard>
            <div className="ios-headline" style={{ color: '#0D9488', marginBottom: 6 }}>
              {currentWard.waterSchedule.source[language]}
            </div>
            <div className="ios-subheadline" style={{ marginBottom: 4 }}>
              Days: <strong>{currentWard.waterSchedule.days[language]}</strong>
            </div>
            <div className="ios-subheadline" style={{ marginBottom: 12 }}>
              Window: <strong>{currentWard.waterSchedule.window}</strong>
            </div>
            <button
              type="button"
              onClick={() => void handleQuickWaterTanker()}
              style={{
                width: '100%',
                border: 'none',
                borderRadius: 12,
                padding: '12px',
                background: '#0D9488',
                color: '#FFFFFF',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <SfTruckIcon size={16} color="#FFFFFF" />
              <span>{t.civicHub.requestTankerBtn}</span>
            </button>
          </SquircleCard>
        )}

        {activeSheet === 'mescom' && (
          <SquircleCard>
            <div className="ios-headline" style={{ color: '#FF9500', marginBottom: 6 }}>
              {currentWard.mescomSubDiv}
            </div>
            <p className="ios-subheadline" style={{ color: 'var(--label-secondary)', marginBottom: 12 }}>
              Scheduled 11kV feeder maintenance 10:00 AM–12:30 PM on 3rd Saturday. Live wire hazards auto-escalate as P0.
            </p>
            <a
              href="tel:1912"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                textAlign: 'center',
                textDecoration: 'none',
                borderRadius: 12,
                padding: '12px',
                background: '#FF9500',
                color: '#FFFFFF',
                fontWeight: 700,
              }}
            >
              <SfBoltIcon size={16} color="#FFFFFF" />
              <span>{t.civicHub.call1912Btn}</span>
            </a>
          </SquircleCard>
        )}

        {activeSheet === 'tipper' && (
          <SquircleCard>
            <div className="ios-headline" style={{ marginBottom: 6 }}>
              Ward {currentWard.wardId} Auto-Tipper ETA: {currentWard.autoTipperWindow}
            </div>
            <p className="ios-subheadline" style={{ color: 'var(--label-secondary)', marginBottom: 12 }}>
              Route: {currentWard.localities.join(' → ')}
            </p>
            <button
              type="button"
              onClick={() => void handleQuickMissedTipper()}
              style={{
                width: '100%',
                border: 'none',
                borderRadius: 12,
                padding: '12px',
                background: '#007AFF',
                color: '#FFFFFF',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Report Missed Auto-Tipper (24h SLA)
            </button>
          </SquircleCard>
        )}
      </IOSSheet>
    </>
  );
};
