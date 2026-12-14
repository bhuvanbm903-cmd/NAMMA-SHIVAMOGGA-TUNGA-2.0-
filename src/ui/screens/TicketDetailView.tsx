import React, { useState } from 'react';
import { SHIVAMOGGA_AGENCIES } from '@/data/seed/agencies';
import { getTicketDisplayText } from '@/data/seed/seedTickets';
import { useTranslation } from '@/localization/useTranslation';
import { useAppState } from '@/ui/context/AppStateContext';
import { BeforeAfterSlider } from '@/ui/design-system/BeforeAfterSlider';
import {
  SquircleCard,
  StatusBadge,
  SwipeBackView,
  triggerHaptic,
  UrgencyPill,
} from '@/ui/design-system/IosPrimitives';
import {
  SfBuildingIcon,
  SfClockIcon,
  SfPinIcon,
  SfShieldIcon,
} from '@/ui/design-system/SfIcons';
import { formatSlaCountdown } from './TrackScreen';

export const TicketDetailView: React.FC = () => {
  const { language, t } = useTranslation();
  const {
    tickets,
    selectedTicketId,
    closeTicketDetail,
    verifyTicketFixed,
    reopenTicket,
    addComment,
    showToast,
  } = useAppState();

  const [rating, setRating] = useState(5);
  const [reopenReason, setReopenReason] = useState('');
  const [commentText, setCommentText] = useState('');
  const [busy, setBusy] = useState(false);

  const ticket = tickets.find((tk) => tk.ticketId === selectedTicketId);
  if (!ticket) return null;

  const agency = SHIVAMOGGA_AGENCIES[ticket.agencyId];
  const display = getTicketDisplayText(ticket, language);
  const sla = formatSlaCountdown(ticket.slaDeadlineEpoch);
  const beforePhoto = ticket.mediaBefore.find((m) => m.kind === 'photo')?.dataUrl;
  const afterPhoto = ticket.mediaAfter.find((m) => m.kind === 'photo')?.dataUrl;
  const citizenPhotos = ticket.mediaBefore.filter((m) => m.kind === 'photo');
  const citizenAudio = ticket.mediaBefore.find((m) => m.kind === 'audio');
  const citizenVideo = ticket.mediaBefore.find((m) => m.kind === 'video');

  const handleConfirmFixed = async () => {
    setBusy(true);
    try {
      await verifyTicketFixed(ticket.ticketId, rating, 'Citizen verified fix');
      triggerHaptic('success');
      showToast('Ticket verified & closed!');
    } finally {
      setBusy(false);
    }
  };

  const handleReopen = async () => {
    setBusy(true);
    try {
      await reopenTicket(
        ticket.ticketId,
        reopenReason.trim() || 'Issue not resolved on ground',
      );
      triggerHaptic('warning');
      showToast(`Ticket reopened & escalated!`);
      setReopenReason('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SwipeBackView
      title={ticket.ticketId}
      backLabel={t.home.backButton}
      onBack={closeTicketDetail}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Header Card */}
        <SquircleCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <StatusBadge status={ticket.status} label={t.statuses[ticket.status]} />
            <UrgencyPill tier={ticket.urgencyTier} label={t.urgencies[ticket.urgencyTier]} />
          </div>
          <h2 className="ios-title-2" style={{ marginBottom: 6 }}>
            {display.title}
          </h2>
          <p className="ios-subheadline" style={{ color: 'var(--label-secondary)', marginBottom: 10 }}>
            {display.description}
          </p>
          <div className="ios-caption" style={{ marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
            <SfBuildingIcon size={14} color="#007AFF" />
            <span>{agency.name[language]}</span>
          </div>
          <div className="ios-caption" style={{ marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
            <SfPinIcon size={14} color="#0D9488" />
            <span>{ticket.addressLabel}</span>
          </div>
          <div className="ios-caption" style={{ marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
            <SfShieldIcon size={14} color="#5856D6" />
            <span>{ticket.assignedOfficerRole} • {t.track.escalationTier} {ticket.escalationTier}</span>
          </div>
          {ticket.status !== 'CITIZEN_VERIFIED' && (
            <div
              className="ios-caption"
              style={{
                color: sla.overdue ? '#FF3B30' : '#0D9488',
                fontWeight: 700,
                marginTop: 6,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <SfClockIcon size={14} color={sla.overdue ? '#FF3B30' : '#0D9488'} />
              <span>{sla.overdue ? t.track.slaOverdue : t.track.slaRemaining}: {sla.label}</span>
            </div>
          )}
        </SquircleCard>

        {/* Submitted Evidence (Photos, Voice & Video) */}
        {ticket.mediaBefore.length > 0 && (
          <SquircleCard>
            <h3 className="ios-headline" style={{ marginBottom: 10 }}>
              Submitted Evidence ({ticket.mediaBefore.length})
            </h3>
            {citizenPhotos.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: citizenAudio || citizenVideo ? 10 : 0 }}>
                {citizenPhotos.map((m) => (
                  <img
                    key={m.id}
                    src={m.dataUrl}
                    alt="Citizen evidence"
                    style={{ width: '100%', height: 96, objectFit: 'cover', borderRadius: 10 }}
                  />
                ))}
              </div>
            )}
            {citizenAudio && (
              <audio controls src={citizenAudio.previewUrl ?? citizenAudio.dataUrl} style={{ width: '100%', height: 34, marginBottom: citizenVideo ? 10 : 0 }} />
            )}
            {citizenVideo && (
              <video
                controls
                playsInline
                src={citizenVideo.previewUrl ?? citizenVideo.dataUrl}
                style={{ width: '100%', maxHeight: 180, borderRadius: 10, background: '#000' }}
              />
            )}
          </SquircleCard>
        )}

        {/* Before / After Interactive Slider */}
        {beforePhoto && afterPhoto && (
          <SquircleCard>
            <h3 className="ios-headline" style={{ marginBottom: 10 }}>
              {t.track.beforeAfterTitle}
            </h3>
            <BeforeAfterSlider beforeSrc={beforePhoto} afterSrc={afterPhoto} />
            {ticket.proofSubmission && (
              <div className="ios-caption" style={{ color: '#0D9488', marginTop: 8 }}>
                ✓ GPS Verified {ticket.proofSubmission.distanceFromOriginalMeters}m from pin •{' '}
                {ticket.proofSubmission.crewLog}
              </div>
            )}
          </SquircleCard>
        )}

        {/* 72-Hour Citizen Verification Window */}
        {ticket.status === 'PROOF_SUBMITTED' && (
          <SquircleCard
            testId="citizen-verification-card"
            style={{
              border: '1px solid rgba(13, 148, 136, 0.45)',
              background: 'rgba(13, 148, 136, 0.08)',
            }}
          >
            <h3 className="ios-headline" style={{ color: '#0D9488', marginBottom: 4 }}>
              {t.track.verifyPromptTitle}
            </h3>
            <p className="ios-caption" style={{ color: 'var(--label-secondary)', marginBottom: 10 }}>
              {t.track.verifyPromptDesc}
            </p>

            <div style={{ marginBottom: 10 }}>
              <div className="ios-caption" style={{ marginBottom: 4 }}>
                {t.track.rateOfficerLabel}: {rating}★
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    style={{
                      border: '0.5px solid var(--separator)',
                      borderRadius: 10,
                      padding: '6px 12px',
                      background: star <= rating ? '#FF9500' : 'var(--bg-card)',
                      color: star <= rating ? '#FFFFFF' : 'var(--label-primary)',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {star}★
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              data-testid="confirm-fixed-btn"
              onClick={() => void handleConfirmFixed()}
              style={{
                width: '100%',
                border: 'none',
                borderRadius: 12,
                padding: '12px',
                background: '#34C759',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: 14,
                marginBottom: 10,
                cursor: 'pointer',
              }}
            >
              {t.track.confirmFixedBtn}
            </button>

            <input
              data-testid="reopen-reason-input"
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder={t.track.reopenReasonPlaceholder}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 10,
                border: '0.5px solid var(--separator)',
                background: 'var(--bg-card)',
                color: 'var(--label-primary)',
                fontSize: 13,
                marginBottom: 8,
              }}
            />

            <button
              type="button"
              disabled={busy}
              data-testid="reopen-escalate-btn"
              onClick={() => void handleReopen()}
              style={{
                width: '100%',
                border: '1px solid rgba(255, 59, 48, 0.45)',
                borderRadius: 12,
                padding: '11px',
                background: 'rgba(255, 59, 48, 0.12)',
                color: '#FF3B30',
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              {t.track.reopenEscalateBtn}
            </button>
          </SquircleCard>
        )}

        {/* Comments */}
        <SquircleCard>
          <h3 className="ios-headline" style={{ marginBottom: 8 }}>
            Comments ({ticket.comments?.length ?? 0})
          </h3>
          {(ticket.comments ?? []).map((cm) => (
            <div key={cm.id} style={{ padding: '6px 0', borderBottom: '0.5px solid var(--hairline)' }}>
              <div className="ios-footnote" style={{ color: '#007AFF', fontWeight: 700 }}>
                {cm.authorName} ({cm.authorRole}) • {new Date(cm.createdAtEpoch).toLocaleString()}
              </div>
              <div className="ios-caption">{cm.body}</div>
            </div>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!commentText.trim()) return;
              setBusy(true);
              try {
                await addComment(ticket.ticketId, commentText.trim());
                setCommentText('');
                triggerHaptic('success');
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Failed to post comment');
              } finally {
                setBusy(false);
              }
            }}
            style={{ display: 'flex', gap: 6, marginTop: 8 }}
          >
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write an update or comment..."
              style={{ flex: 1, padding: '8px 10px', borderRadius: 10, border: '0.5px solid var(--separator)', fontSize: 13 }}
            />
            <button
              type="submit"
              disabled={busy}
              style={{ border: 'none', borderRadius: 10, padding: '8px 12px', background: '#007AFF', color: '#fff', fontWeight: 600, fontSize: 12 }}
            >
              Send
            </button>
          </form>
        </SquircleCard>

        {/* Immutable Audit Timeline */}
        <SquircleCard>
          <h3 className="ios-headline" style={{ marginBottom: 10 }}>
            {t.track.auditTimelineTitle}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {ticket.auditTimeline.map((evt) => (
              <div
                key={evt.eventId}
                style={{
                  borderLeft: '2.5px solid #007AFF',
                  paddingLeft: 10,
                }}
              >
                <div className="ios-footnote" style={{ color: '#007AFF', fontWeight: 700 }}>
                  {evt.actionType} • {new Date(evt.timestampEpoch).toLocaleString()}
                </div>
                <div className="ios-caption" style={{ fontWeight: 600 }}>
                  {evt.actorName} ({evt.actorRole})
                </div>
                <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                  {evt.notes}
                </div>
              </div>
            ))}
          </div>
        </SquircleCard>
      </div>
    </SwipeBackView>
  );
};
