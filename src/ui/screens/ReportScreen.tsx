import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  processCapturedMediaBlob,
  processUploadedPhotoFile,
} from '@/data/repositories/GrievanceRepository';
import { SHIVAMOGGA_AGENCIES } from '@/data/seed/agencies';
import type {
  GrievanceTicket,
  IssueCategoryId,
  MediaAttachment,
} from '@/domain/models/types';
import {
  isWithinShivamoggaGeofence,
  reverseGeocodeShivamogga,
} from '@/domain/services/geo';
import {
  detectSpatialSemanticDuplicates,
  ISSUE_CATEGORIES,
  routeGrievance,
} from '@/domain/services/routingEngine';
import { useTranslation } from '@/localization/useTranslation';
import { useAppState } from '@/ui/context/AppStateContext';
import {
  IOSSheet,
  IOSSwitch,
  LargeTitleScaffold,
  SquircleCard,
  triggerHaptic,
  UrgencyPill,
} from '@/ui/design-system/IosPrimitives';
import {
  SfBookmarkIcon,
  SfBuildingIcon,
  SfCameraIcon,
  SfCheckCircleIcon,
  SfMicIcon,
  SfPhotoPlusIcon,
  SfPinIcon,
  SfShieldIcon,
  SfTrashIcon,
  SfVideoIcon,
  SfWarningIcon,
  SfXMarkIcon,
} from '@/ui/design-system/SfIcons';
import { ShivamoggaVectorMap } from '@/ui/design-system/ShivamoggaVectorMap';

const MAX_PHOTOS = 4;
const MAX_VIDEO_SECONDS = 15;
const MAX_VOICE_SECONDS = 30;

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `0:${String(s).padStart(2, '0')}`;
}

function describeMediaError(err: unknown, kind: 'camera' | 'microphone' | 'location'): string {
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /denied|permission/i.test(msg)) {
    if (kind === 'camera') {
      return 'Camera permission denied. Enable Camera access in Android App Settings or browser permissions and try again.';
    }
    if (kind === 'microphone') {
      return 'Microphone permission denied. Enable Microphone access in Android App Settings or browser permissions and try again.';
    }
    return 'Location permission denied. Enable Location access in App Settings or tap the map below to set the pin.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return kind === 'camera'
      ? 'No camera device found on this device.'
      : kind === 'microphone'
        ? 'No microphone found on this device.'
        : 'GPS unavailable on this device. Tap the map below to place the pin.';
  }
  return msg || `Could not access ${kind}.`;
}

export const ReportScreen: React.FC = () => {
  const { language, t } = useTranslation();
  const {
    wards,
    tickets,
    currentWard,
    session,
    offlineMode,
    emergencyPreselect,
    setEmergencyPreselect,
    createTicket,
    upvoteTicket,
    saveOfflineDraft,
    openTicketDetail,
    setActiveTab,
    showToast,
    reportDraft,
    setReportDraft,
    resetReportDraft,
  } = useAppState();

  const {
    step,
    photos,
    voiceNote,
    videoNote,
    title,
    description,
    explicitCategory,
    pin: draftPin,
    isAnonymous,
    duplicateDismissed,
  } = reportDraft;

  const pin = draftPin ?? currentWard.centroid;

  const [mediaError, setMediaError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  // Live Camera modal state
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraFileFallbackRef = useRef<HTMLInputElement | null>(null);
  const videoFileFallbackRef = useRef<HTMLInputElement | null>(null);

  // Real Voice Recording state
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceSecondsRef = useRef(0);

  // Real 15s Video Recording state
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [videoSeconds, setVideoSeconds] = useState(0);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const videoTimerRef = useRef<number | null>(null);
  const videoSecondsRef = useRef(0);

  const [submitting, setSubmitting] = useState(false);
  const [issuedTicket, setIssuedTicket] = useState<GrievanceTicket | null>(null);
  const [duplicateSheetOpen, setDuplicateSheetOpen] = useState(false);

  // Sync P0 emergency prefill from Home
  useEffect(() => {
    if (emergencyPreselect) {
      setReportDraft((prev) => ({
        ...prev,
        explicitCategory: 'live_wire',
        title: 'Snapped live overhead electric wire hazard',
        description: 'Live MESCOM overhead conductor fallen near road edge — urgent P0 hazard.',
      }));
      setEmergencyPreselect(false);
    }
  }, [emergencyPreselect, setEmergencyPreselect, setReportDraft]);

  // Attach camera/video preview streams reliably after modal mounts
  useEffect(() => {
    if (cameraModalOpen && cameraVideoRef.current && cameraStreamRef.current) {
      cameraVideoRef.current.srcObject = cameraStreamRef.current;
      void cameraVideoRef.current.play().catch(() => undefined);
      setCameraReady(true);
    }
  }, [cameraModalOpen]);

  useEffect(() => {
    if (videoModalOpen && videoPreviewRef.current && videoStreamRef.current) {
      videoPreviewRef.current.srcObject = videoStreamRef.current;
      void videoPreviewRef.current.play().catch(() => undefined);
    }
  }, [videoModalOpen]);

  // Cleanup active streams/timers on unmount
  useEffect(() => {
    return () => {
      cameraStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      voiceStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      videoStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
      if (videoTimerRef.current) window.clearInterval(videoTimerRef.current);
    };
  }, []);

  const routing = useMemo(
    () =>
      routeGrievance({
        text: `${title} ${description}`,
        explicitCategory,
        geoPoint: pin,
        wards,
      }),
    [title, description, explicitCategory, pin, wards],
  );

  const geoDetails = useMemo(
    () => reverseGeocodeShivamogga(pin, wards),
    [pin, wards],
  );

  const duplicates = useMemo(
    () =>
      detectSpatialSemanticDuplicates({
        geoPoint: pin,
        category: routing.category,
        title,
        description,
        existingTickets: tickets,
      }),
    [pin, routing.category, title, description, tickets],
  );

  const hasAnyMedia = photos.length > 0 || voiceNote !== null || videoNote !== null;

  const closeCameraModal = () => {
    cameraStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    cameraStreamRef.current = null;
    setCameraReady(false);
    setCameraModalOpen(false);
  };

  const handleTakePhotoClick = async () => {
    if (photos.length >= MAX_PHOTOS) return;
    setMediaError(null);
    triggerHaptic('impact');

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        cameraStreamRef.current = stream;
        setCameraModalOpen(true);
        setCameraReady(false);
        window.requestAnimationFrame(() => {
          if (cameraVideoRef.current) {
            cameraVideoRef.current.srcObject = stream;
            void cameraVideoRef.current.play().catch(() => undefined);
            setCameraReady(true);
          }
        });
        return;
      } catch (err) {
        const name = err instanceof DOMException || err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setMediaError(describeMediaError(err, 'camera'));
          return;
        }
        // Fallback to native Android/device file capture input if live viewfinder stream failed
        cameraFileFallbackRef.current?.click();
        return;
      }
    }

    cameraFileFallbackRef.current?.click();
  };

  const handleCaptureCameraFrame = async () => {
    const videoEl = cameraVideoRef.current;
    if (!videoEl || photos.length >= MAX_PHOTOS) return;

    const width = videoEl.videoWidth || 1280;
    const height = videoEl.videoHeight || 720;
    const canvas = document.createElement('canvas');
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(width, height));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.82),
    );
    if (!blob) {
      setMediaError('Failed to capture image from camera.');
      return;
    }

    const att = await processCapturedMediaBlob({
      blob,
      kind: 'photo',
      captureSource: 'live_camera',
      geoPoint: pin,
    });
    setReportDraft((prev) => ({
      ...prev,
      photos: prev.photos.length < MAX_PHOTOS ? [...prev.photos, att] : prev.photos,
    }));
    triggerHaptic('success');
    closeCameraModal();
  };

  const handlePhotoFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
    source: 'live_camera' | 'gallery',
  ) => {
    setMediaError(null);
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;

    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      showToast('Maximum 4 photos allowed.');
      return;
    }

    const slice = selected.slice(0, remaining);
    if (selected.length > remaining) {
      showToast(`Added ${slice.length} photo(s). Maximum ${MAX_PHOTOS} photos allowed.`);
    }

    const nextItems: MediaAttachment[] = [];
    for (const file of slice) {
      const att = await processUploadedPhotoFile(file, pin, source);
      nextItems.push(att);
    }

    setReportDraft((prev) => ({
      ...prev,
      photos: [...prev.photos, ...nextItems].slice(0, MAX_PHOTOS),
    }));
    triggerHaptic('success');
  };

  const removePhoto = (photoId: string) => {
    triggerHaptic('selection');
    setReportDraft((prev) => ({
      ...prev,
      photos: prev.photos.filter((p) => p.id !== photoId),
    }));
  };

  const stopVoiceRecording = () => {
    if (voiceTimerRef.current) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    if (voiceRecorderRef.current && voiceRecorderRef.current.state !== 'inactive') {
      voiceRecorderRef.current.stop();
    }
    setIsRecordingVoice(false);
  };

  const startVoiceRecording = async () => {
    setMediaError(null);
    if (isRecordingVoice) {
      stopVoiceRecording();
      return;
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMediaError('Audio recording is not supported in this environment.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        voiceStreamRef.current = null;
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const att = await processCapturedMediaBlob({
            blob,
            kind: 'audio',
            captureSource: 'voice_recorder',
            geoPoint: pin,
            durationSeconds: Math.max(1, voiceSecondsRef.current),
          });
          setReportDraft((prev) => ({ ...prev, voiceNote: att }));
          triggerHaptic('success');
        }
      };

      voiceSecondsRef.current = 0;
      setVoiceSeconds(0);
      setIsRecordingVoice(true);
      voiceRecorderRef.current = recorder;
      recorder.start();

      voiceTimerRef.current = window.setInterval(() => {
        voiceSecondsRef.current += 1;
        setVoiceSeconds(voiceSecondsRef.current);
        if (voiceSecondsRef.current >= MAX_VOICE_SECONDS) {
          stopVoiceRecording();
        }
      }, 1000);
    } catch (err) {
      setIsRecordingVoice(false);
      setMediaError(describeMediaError(err, 'microphone'));
    }
  };

  const stopVideoRecording = () => {
    if (videoTimerRef.current) {
      window.clearInterval(videoTimerRef.current);
      videoTimerRef.current = null;
    }
    if (videoRecorderRef.current && videoRecorderRef.current.state !== 'inactive') {
      videoRecorderRef.current.stop();
    }
    setIsRecordingVideo(false);
  };

  const closeVideoModal = () => {
    if (isRecordingVideo) {
      stopVideoRecording();
    }
    videoStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    videoStreamRef.current = null;
    setVideoModalOpen(false);
  };

  const handleVideoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setMediaError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const att = await processCapturedMediaBlob({
      blob: file,
      kind: 'video',
      captureSource: 'video_recorder',
      geoPoint: pin,
      durationSeconds: MAX_VIDEO_SECONDS,
    });
    setReportDraft((prev) => ({ ...prev, videoNote: att }));
    setVideoModalOpen(false);
    triggerHaptic('success');
  };

  const openVideoRecorder = async () => {
    setMediaError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMediaError('Video recording is not supported on this device.');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: true,
        });
      } catch (firstErr) {
        const name = firstErr instanceof DOMException || firstErr instanceof Error ? firstErr.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          throw firstErr;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      }

      videoStreamRef.current = stream;
      setVideoModalOpen(true);
      window.requestAnimationFrame(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
          void videoPreviewRef.current.play().catch(() => undefined);
        }
      });
    } catch (err) {
      setMediaError(describeMediaError(err, 'camera'));
    }
  };

  const startVideoRecording = () => {
    const stream = videoStreamRef.current;
    if (!stream) return;

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : MediaRecorder.isTypeSupported('video/mp4')
          ? 'video/mp4'
          : '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((tr) => tr.stop());
      videoStreamRef.current = null;
      setVideoModalOpen(false);
      if (chunks.length > 0) {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
        const att = await processCapturedMediaBlob({
          blob,
          kind: 'video',
          captureSource: 'video_recorder',
          geoPoint: pin,
          durationSeconds: Math.min(MAX_VIDEO_SECONDS, Math.max(1, videoSecondsRef.current)),
        });
        setReportDraft((prev) => ({ ...prev, videoNote: att }));
        triggerHaptic('success');
      }
    };

    videoSecondsRef.current = 0;
    setVideoSeconds(0);
    setIsRecordingVideo(true);
    videoRecorderRef.current = recorder;
    recorder.start();

    videoTimerRef.current = window.setInterval(() => {
      videoSecondsRef.current += 1;
      setVideoSeconds(videoSecondsRef.current);
      if (videoSecondsRef.current >= MAX_VIDEO_SECONDS) {
        stopVideoRecording();
      }
    }, 1000);
  };

  const handleUseCurrentGps = () => {
    setLocationError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('GPS geolocation is unavailable. Tap the map below to set your pin.');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (!isWithinShivamoggaGeofence(pt)) {
          setLocationError('Detected GPS is outside Shivamogga limits. Tap inside the city map to pin your ward.');
          return;
        }
        triggerHaptic('success');
        setReportDraft((prev) => ({ ...prev, pin: pt }));
      },
      (err) => {
        setLocatingGps(false);
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Enable Location access in App Settings or tap the map below.'
            : 'Unable to fetch GPS lock. Tap the Shivamogga map below to set the exact pin.',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const goStep2ToStep3 = () => {
    if (!title.trim()) {
      const defaultTitle =
        ISSUE_CATEGORIES.find((c) => c.id === routing.category)?.label[language] ??
        'Civic Grievance';
      setReportDraft((prev) => ({ ...prev, title: defaultTitle }));
    }
    if (duplicates.length > 0 && !duplicateDismissed) {
      setDuplicateSheetOpen(true);
      return;
    }
    setReportDraft((prev) => ({ ...prev, step: 3 }));
  };

  const allStepMedia = useMemo(() => {
    const list: MediaAttachment[] = [...photos];
    if (voiceNote) list.push(voiceNote);
    if (videoNote) list.push(videoNote);
    return list;
  }, [photos, voiceNote, videoNote]);

  const handleSaveOffline = () => {
    saveOfflineDraft({
      draftId: `DRF-${Date.now()}`,
      category: routing.category,
      title: title || 'Offline Shivamogga Draft',
      description: description || geoDetails.landmark,
      geoPoint: pin,
      wardId: geoDetails.ward.wardId,
      addressLabel: geoDetails.addressLabel,
      landmark: geoDetails.landmark,
      isAnonymous,
      mediaBefore: allStepMedia,
      savedAtEpoch: Date.now(),
    });
    triggerHaptic('success');
    showToast(t.report.offlineSavedToast);
  };

  const handleSubmit = async () => {
    if (offlineMode) {
      handleSaveOffline();
      return;
    }
    setSubmitting(true);
    try {
      const created = await createTicket({
        creatorUid: session?.uid ?? 'citizen-ananya',
        creatorName: session?.name ?? 'Shivamogga Citizen',
        isAnonymous,
        title:
          title.trim() ||
          ISSUE_CATEGORIES.find((c) => c.id === routing.category)?.label[language] ||
          `${routing.category} issue`,
        description:
          description.trim() ||
          `Reported at ${geoDetails.addressLabel} (${geoDetails.landmark})`,
        explicitCategory: routing.category,
        geoPoint: pin,
        mediaBefore: allStepMedia,
      });
      triggerHaptic('success');
      setIssuedTicket(created);
      resetReportDraft();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (issuedTicket) {
    const agency = SHIVAMOGGA_AGENCIES[issuedTicket.agencyId];
    return (
      <LargeTitleScaffold title={t.report.largeTitle}>
        <SquircleCard testId="ticket-issued-card">
          <div style={{ textAlign: 'center', padding: '12px 6px' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
              <SfCheckCircleIcon size={48} color="#34C759" />
            </div>
            <h2 className="ios-title-2" style={{ color: '#34C759', marginBottom: 6 }}>
              {t.report.ticketIssuedTitle}
            </h2>
            <p className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
              {t.report.ticketIssuedSub}
            </p>
            <div
              className="ios-headline"
              style={{
                marginTop: 12,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'var(--bg-grouped)',
                color: '#007AFF',
                wordBreak: 'break-word',
              }}
            >
              {issuedTicket.ticketId}
            </div>
            <div className="ios-caption" style={{ marginTop: 10 }}>
              {agency.name[language]}
            </div>
            <div
              className="ios-footnote"
              style={{ color: 'var(--label-secondary)', marginTop: 4 }}
            >
              {issuedTicket.assignedOfficerRole}
            </div>
            <div style={{ marginTop: 10 }}>
              <UrgencyPill
                tier={issuedTicket.urgencyTier}
                label={`${t.urgencies[issuedTicket.urgencyTier]} • ${Math.round((issuedTicket.slaDeadlineEpoch - issuedTicket.createdAtEpoch) / 3600000)}h SLA`}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 18 }}>
              <button
                type="button"
                data-testid="view-issued-in-track-btn"
                onClick={() => {
                  const id = issuedTicket.ticketId;
                  setIssuedTicket(null);
                  setActiveTab('track');
                  openTicketDetail(id);
                }}
                style={{
                  border: 'none',
                  borderRadius: 14,
                  padding: '12px',
                  background: '#007AFF',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {t.report.viewTicketBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIssuedTicket(null);
                  resetReportDraft();
                }}
                style={{
                  border: '0.5px solid var(--separator)',
                  borderRadius: 14,
                  padding: '12px',
                  background: 'var(--bg-grouped)',
                  color: 'var(--label-primary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                New Report
              </button>
            </div>
          </div>
        </SquircleCard>
      </LargeTitleScaffold>
    );
  }

  return (
    <>
      <LargeTitleScaffold
        title={t.report.largeTitle}
        trailingAction={
          step > 1 ? (
            <button
              type="button"
              data-testid="report-header-back-btn"
              onClick={() =>
                setReportDraft((prev) => ({ ...prev, step: (prev.step - 1) as 1 | 2 | 3 }))
              }
              style={{
                border: 'none',
                background: 'transparent',
                color: '#007AFF',
                fontWeight: 600,
                fontSize: 15,
                cursor: 'pointer',
              }}
            >
              ‹ {t.report.prevBtn}
            </button>
          ) : undefined
        }
        subtitlePill={
          <div style={{ display: 'flex', gap: 6 }}>
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                style={{
                  height: 5,
                  flex: 1,
                  borderRadius: 999,
                  background: n <= step ? '#007AFF' : 'var(--bg-pill)',
                  transition: 'background 0.25s',
                }}
              />
            ))}
          </div>
        }
      >
        {step === 1 && (
          <SquircleCard>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
                gap: 8,
              }}
            >
              <h2 className="ios-headline" style={{ minWidth: 0 }}>
                {t.report.step1Title}
              </h2>
              <span
                data-testid="photo-count-badge"
                className="ios-footnote"
                style={{
                  background: photos.length > 0 ? 'rgba(0, 122, 255, 0.14)' : 'var(--bg-pill)',
                  color: photos.length > 0 ? '#007AFF' : 'var(--label-secondary)',
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {photos.length}/{MAX_PHOTOS}
              </span>
            </div>

            {mediaError && (
              <div
                role="alert"
                data-testid="media-permission-error"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(255, 59, 48, 0.12)',
                  border: '0.5px solid rgba(255, 59, 48, 0.45)',
                  color: '#FF3B30',
                  fontSize: 12,
                  fontWeight: 600,
                  marginBottom: 10,
                }}
              >
                <span style={{ flexShrink: 0, marginTop: 1 }}>
                  <SfWarningIcon size={16} color="#FF3B30" />
                </span>
                <span>{mediaError}</span>
              </div>
            )}

            <input
              ref={cameraFileFallbackRef}
              data-testid="camera-file-input"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handlePhotoFilesSelected(e, 'live_camera')}
              style={{ display: 'none' }}
            />
            <input
              ref={videoFileFallbackRef}
              data-testid="video-file-input"
              type="file"
              accept="video/*"
              capture="environment"
              onChange={(e) => void handleVideoFileSelected(e)}
              style={{ display: 'none' }}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
              <button
                type="button"
                data-testid="take-photo-btn"
                disabled={photos.length >= MAX_PHOTOS}
                onClick={() => void handleTakePhotoClick()}
                style={{
                  border: 'none',
                  borderRadius: 14,
                  padding: '12px 10px',
                  background: photos.length >= MAX_PHOTOS ? 'var(--bg-pill)' : '#007AFF',
                  color: photos.length >= MAX_PHOTOS ? 'var(--label-secondary)' : '#FFFFFF',
                  fontWeight: 600,
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: photos.length >= MAX_PHOTOS ? 'not-allowed' : 'pointer',
                }}
              >
                <SfCameraIcon size={18} color="currentColor" />
                <span>{t.report.captureDemoPhotoBtn}</span>
              </button>

              <label
                data-testid="add-photo-label"
                style={{
                  border: '0.5px solid var(--separator)',
                  borderRadius: 14,
                  padding: '12px 10px',
                  background: 'var(--bg-grouped)',
                  color: photos.length >= MAX_PHOTOS ? 'var(--label-secondary)' : 'var(--label-primary)',
                  fontWeight: 600,
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: photos.length >= MAX_PHOTOS ? 'not-allowed' : 'pointer',
                  opacity: photos.length >= MAX_PHOTOS ? 0.55 : 1,
                }}
              >
                <SfPhotoPlusIcon size={18} color="currentColor" />
                <span>{t.report.capturePhotoBtn}</span>
                <input
                  data-testid="gallery-file-input"
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={photos.length >= MAX_PHOTOS}
                  onChange={(e) => void handlePhotoFilesSelected(e, 'gallery')}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              <button
                type="button"
                data-testid="voice-record-btn"
                onClick={() => void startVoiceRecording()}
                style={{
                  border: '0.5px solid var(--separator)',
                  borderRadius: 12,
                  padding: '10px',
                  background: isRecordingVoice ? 'rgba(255,59,48,0.14)' : 'var(--bg-grouped)',
                  color: isRecordingVoice ? '#FF3B30' : 'var(--label-primary)',
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <SfMicIcon size={16} color={isRecordingVoice ? '#FF3B30' : 'currentColor'} />
                <span>
                  {isRecordingVoice
                    ? `${t.report.stopRecording} (${formatDuration(voiceSeconds)})`
                    : t.report.voiceNoteBtn}
                </span>
              </button>

              <button
                type="button"
                data-testid="video-record-btn"
                onClick={() => void openVideoRecorder()}
                style={{
                  border: '0.5px solid var(--separator)',
                  borderRadius: 12,
                  padding: '10px',
                  background: videoNote ? 'rgba(13,148,136,0.14)' : 'var(--bg-grouped)',
                  color: videoNote ? '#0D9488' : 'var(--label-primary)',
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <SfVideoIcon size={16} color={videoNote ? '#0D9488' : 'currentColor'} />
                <span>{t.report.addVideoNote}</span>
              </button>
            </div>

            {photos.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                {photos.map((m) => (
                  <div
                    key={m.id}
                    data-testid={`photo-thumb-${m.id}`}
                    style={{
                      position: 'relative',
                      borderRadius: 12,
                      overflow: 'hidden',
                      border: '0.5px solid var(--hairline)',
                    }}
                  >
                    <button
                      type="button"
                      aria-label="Remove photo"
                      data-testid={`remove-photo-${m.id}`}
                      onClick={() => removePhoto(m.id)}
                      style={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(0, 0, 0, 0.72)',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        zIndex: 2,
                      }}
                    >
                      <SfXMarkIcon size={12} color="#FFFFFF" />
                    </button>
                    <img
                      src={m.dataUrl}
                      alt="Evidence thumbnail"
                      style={{ width: '100%', height: 96, objectFit: 'cover', display: 'block' }}
                    />
                    <div
                      className="ios-footnote"
                      style={{
                        padding: '4px 6px',
                        color: '#0D9488',
                        background: 'var(--bg-grouped)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {t.report.exifStamped} • {Math.max(1, Math.round(m.sizeBytes / 1024))}KB
                    </div>
                  </div>
                ))}
              </div>
            )}

            {voiceNote && (
              <div
                data-testid="voice-playback-card"
                style={{
                  marginTop: 10,
                  padding: '10px',
                  borderRadius: 12,
                  background: 'var(--bg-grouped)',
                  border: '0.5px solid var(--hairline)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}
                >
                  <span className="ios-caption" style={{ fontWeight: 600 }}>
                    Voice Note ({formatDuration(voiceNote.durationSeconds ?? 1)})
                  </span>
                  <button
                    type="button"
                    data-testid="delete-voice-btn"
                    onClick={() => setReportDraft((prev) => ({ ...prev, voiceNote: null }))}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#FF3B30',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    <SfTrashIcon size={14} color="#FF3B30" />
                    Delete
                  </button>
                </div>
                <audio controls src={voiceNote.previewUrl ?? voiceNote.dataUrl} style={{ width: '100%', height: 34 }} />
              </div>
            )}

            {videoNote && (
              <div
                data-testid="video-playback-card"
                style={{
                  marginTop: 10,
                  padding: '10px',
                  borderRadius: 12,
                  background: 'var(--bg-grouped)',
                  border: '0.5px solid var(--hairline)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}
                >
                  <span className="ios-caption" style={{ fontWeight: 600 }}>
                    Video Evidence ({formatDuration(videoNote.durationSeconds ?? 1)})
                  </span>
                  <button
                    type="button"
                    data-testid="delete-video-btn"
                    onClick={() => setReportDraft((prev) => ({ ...prev, videoNote: null }))}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#FF3B30',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    <SfTrashIcon size={14} color="#FF3B30" />
                    Delete
                  </button>
                </div>
                <video
                  controls
                  playsInline
                  src={videoNote.previewUrl ?? videoNote.dataUrl}
                  style={{ width: '100%', maxHeight: 160, borderRadius: 8, background: '#000' }}
                />
              </div>
            )}

            {!hasAnyMedia && (
              <div
                className="ios-footnote"
                style={{ color: 'var(--label-secondary)', marginTop: 12, textAlign: 'center' }}
              >
                Attach at least one photo, video, or voice note to continue.
              </div>
            )}

            <button
              type="button"
              disabled={!hasAnyMedia}
              data-testid="report-step1-next"
              onClick={() => setReportDraft((prev) => ({ ...prev, step: 2 }))}
              style={{
                width: '100%',
                marginTop: 10,
                border: 'none',
                borderRadius: 14,
                padding: '13px',
                background: hasAnyMedia ? '#007AFF' : 'var(--bg-pill)',
                color: hasAnyMedia ? '#FFFFFF' : 'var(--label-secondary)',
                fontWeight: 600,
                fontSize: 15,
                cursor: hasAnyMedia ? 'pointer' : 'not-allowed',
              }}
            >
              {t.report.nextBtn}
            </button>
          </SquircleCard>
        )}

        {step === 2 && (
          <SquircleCard>
            <h2 className="ios-headline" style={{ marginBottom: 12 }}>
              {t.report.step2Title}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                  {t.report.categoryLabel}
                </label>
                <select
                  data-testid="report-category-select"
                  value={explicitCategory ?? ''}
                  onChange={(e) =>
                    setReportDraft((prev) => ({
                      ...prev,
                      explicitCategory: e.target.value
                        ? (e.target.value as IssueCategoryId)
                        : undefined,
                    }))
                  }
                  style={{
                    width: '100%',
                    marginTop: 4,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '0.5px solid var(--separator)',
                    background: 'var(--bg-grouped)',
                    color: 'var(--label-primary)',
                    fontSize: 14,
                  }}
                >
                  <option value="">Auto-Detect from details</option>
                  {ISSUE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.agencyId}] {c.label[language]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                  {t.report.titleLabel}
                </label>
                <input
                  data-testid="report-title-input"
                  value={title}
                  onChange={(e) => setReportDraft((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder={t.report.titlePlaceholder}
                  style={{
                    width: '100%',
                    marginTop: 4,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '0.5px solid var(--separator)',
                    background: 'var(--bg-grouped)',
                    color: 'var(--label-primary)',
                    fontSize: 15,
                  }}
                />
              </div>

              <div>
                <label className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                  {t.report.descLabel}
                </label>
                <textarea
                  data-testid="report-desc-input"
                  rows={3}
                  value={description}
                  onChange={(e) =>
                    setReportDraft((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder={t.report.descPlaceholder}
                  style={{
                    width: '100%',
                    marginTop: 4,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '0.5px solid var(--separator)',
                    background: 'var(--bg-grouped)',
                    color: 'var(--label-primary)',
                    fontSize: 14,
                    resize: 'vertical',
                  }}
                />
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: 'rgba(88, 86, 214, 0.1)',
                  border: '0.5px solid rgba(88, 86, 214, 0.3)',
                }}
              >
                <div className="ios-footnote" style={{ color: '#5856D6', fontWeight: 700 }}>
                  {t.report.aiSuggested} ({Math.round(routing.confidence * 100)}%)
                </div>
                <div className="ios-subheadline" style={{ fontWeight: 600, marginTop: 2 }}>
                  {SHIVAMOGGA_AGENCIES[routing.agencyId].name[language]}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
                  <UrgencyPill
                    tier={routing.urgencyTier}
                    label={t.urgencies[routing.urgencyTier]}
                  />
                  <span className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                    SLA: {routing.slaHours} hrs
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, marginTop: 14 }}>
              <button
                type="button"
                data-testid="report-step2-prev"
                onClick={() => setReportDraft((prev) => ({ ...prev, step: 1 }))}
                style={{
                  border: '0.5px solid var(--separator)',
                  borderRadius: 14,
                  padding: '13px',
                  background: 'var(--bg-grouped)',
                  color: 'var(--label-primary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {t.report.prevBtn}
              </button>
              <button
                type="button"
                data-testid="report-step2-next"
                onClick={goStep2ToStep3}
                style={{
                  border: 'none',
                  borderRadius: 14,
                  padding: '13px',
                  background: '#007AFF',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {t.report.nextBtn}
              </button>
            </div>
          </SquircleCard>
        )}

        {step === 3 && (
          <SquircleCard>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: 6,
              }}
            >
              <h2 className="ios-headline" style={{ minWidth: 0 }}>
                {t.report.step3Title}
              </h2>
              <button
                type="button"
                onClick={handleUseCurrentGps}
                disabled={locatingGps}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '6px 10px',
                  background: 'rgba(0, 122, 255, 0.14)',
                  color: '#007AFF',
                  fontWeight: 700,
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <SfPinIcon size={13} color="#007AFF" />
                <span>{locatingGps ? 'Locating...' : 'Use GPS'}</span>
              </button>
            </div>
            <p className="ios-caption" style={{ color: 'var(--label-secondary)', marginBottom: 10 }}>
              {t.report.mapInstruction}
            </p>

            {locationError && (
              <div
                role="alert"
                style={{
                  padding: '8px 10px',
                  borderRadius: 10,
                  background: 'rgba(255, 149, 0, 0.14)',
                  color: '#FF9500',
                  fontSize: 12,
                  fontWeight: 600,
                  marginBottom: 10,
                }}
              >
                {locationError}
              </div>
            )}

            <ShivamoggaVectorMap
              wards={wards}
              tickets={tickets}
              selectedPin={pin}
              onSelectPin={(pt) => {
                triggerHaptic('selection');
                setReportDraft((prev) => ({ ...prev, pin: pt }));
              }}
              height={220}
            />

            <div
              style={{
                marginTop: 10,
                padding: '10px 12px',
                borderRadius: 12,
                background: 'var(--bg-grouped)',
              }}
            >
              <div className="ios-caption" style={{ color: '#0D9488', fontWeight: 700 }}>
                {t.report.detectedWard}: #{geoDetails.ward.wardId} •{' '}
                {language === 'kn' ? geoDetails.ward.nameKn : geoDetails.ward.nameEn}
              </div>
              <div className="ios-footnote" style={{ color: 'var(--label-secondary)', marginTop: 2 }}>
                {geoDetails.addressLabel}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveOffline}
              style={{
                width: '100%',
                marginTop: 10,
                border: '0.5px solid var(--separator)',
                borderRadius: 12,
                padding: '10px',
                background: 'var(--bg-card)',
                color: '#0D9488',
                fontWeight: 600,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <SfBookmarkIcon size={15} color="#0D9488" />
              <span>{t.report.offlineSaveBtn}</span>
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, marginTop: 12 }}>
              <button
                type="button"
                data-testid="report-step3-prev"
                onClick={() => setReportDraft((prev) => ({ ...prev, step: 2 }))}
                style={{
                  border: '0.5px solid var(--separator)',
                  borderRadius: 14,
                  padding: '13px',
                  background: 'var(--bg-grouped)',
                  color: 'var(--label-primary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {t.report.prevBtn}
              </button>
              <button
                type="button"
                data-testid="report-step3-next"
                onClick={() => setReportDraft((prev) => ({ ...prev, step: 4 }))}
                style={{
                  border: 'none',
                  borderRadius: 14,
                  padding: '13px',
                  background: '#007AFF',
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {t.report.nextBtn}
              </button>
            </div>
          </SquircleCard>
        )}

        {step === 4 && (
          <SquircleCard>
            <h2 className="ios-headline" style={{ marginBottom: 12 }}>
              {t.report.step4Title}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="ios-headline">{title}</div>
              <div className="ios-caption" style={{ color: 'var(--label-secondary)' }}>
                {description || geoDetails.landmark}
              </div>
              <div className="ios-caption" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <SfCameraIcon size={15} color="#007AFF" />
                <span>
                  {photos.length}/{MAX_PHOTOS} photos
                  {voiceNote ? ' • Voice Note attached' : ''}
                  {videoNote ? ' • Video attached' : ''}
                </span>
              </div>
              <div className="ios-caption" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <SfBuildingIcon size={15} color="#007AFF" />
                <span>{SHIVAMOGGA_AGENCIES[routing.agencyId].name[language]}</span>
              </div>
              <div className="ios-caption" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <SfPinIcon size={15} color="#0D9488" />
                <span>
                  Ward {geoDetails.ward.wardId} ({geoDetails.ward.nameEn}) •{' '}
                  {pin.lat.toFixed(4)}°N, {pin.lng.toFixed(4)}°E
                </span>
              </div>
              <div className="ios-caption" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <SfShieldIcon size={15} color="#5856D6" />
                <span>{routing.assignedOfficerRole}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: 8,
                  borderTop: '0.5px solid var(--hairline)',
                }}
              >
                <span className="ios-caption">{t.report.anonymousSubmitToggle}</span>
                <IOSSwitch
                  checked={isAnonymous}
                  onChange={(val) => setReportDraft((prev) => ({ ...prev, isAnonymous: val }))}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, marginTop: 14 }}>
              <button
                type="button"
                data-testid="report-step4-prev"
                onClick={() => setReportDraft((prev) => ({ ...prev, step: 3 }))}
                style={{
                  border: '0.5px solid var(--separator)',
                  borderRadius: 14,
                  padding: '13px',
                  background: 'var(--bg-grouped)',
                  color: 'var(--label-primary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {t.report.prevBtn}
              </button>
              <button
                type="button"
                disabled={submitting}
                data-testid="submit-ticket-btn"
                onClick={() => void handleSubmit()}
                style={{
                  border: 'none',
                  borderRadius: 14,
                  padding: '13px',
                  background: '#007AFF',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: 15,
                  cursor: 'pointer',
                }}
              >
                {submitting ? 'Submitting...' : t.report.submitTicketBtn}
              </button>
            </div>
          </SquircleCard>
        )}
      </LargeTitleScaffold>

      {/* Live Device Camera Sheet */}
      <IOSSheet
        open={cameraModalOpen}
        onClose={closeCameraModal}
        title={t.report.captureDemoPhotoBtn}
        detent="large"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <video
            ref={cameraVideoRef}
            autoPlay
            playsInline
            muted
            style={{
              width: '100%',
              height: 300,
              objectFit: 'cover',
              borderRadius: 16,
              background: '#000',
            }}
          />
          <button
            type="button"
            disabled={!cameraReady}
            data-testid="capture-frame-btn"
            onClick={() => void handleCaptureCameraFrame()}
            style={{
              width: '100%',
              border: 'none',
              borderRadius: 14,
              padding: '14px',
              background: '#007AFF',
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: 15,
              cursor: 'pointer',
            }}
          >
            {cameraReady ? t.report.captureDemoPhotoBtn : 'Initializing camera...'}
          </button>
          <button
            type="button"
            onClick={() => {
              closeCameraModal();
              cameraFileFallbackRef.current?.click();
            }}
            style={{
              width: '100%',
              border: '0.5px solid var(--separator)',
              borderRadius: 14,
              padding: '12px',
              background: 'var(--bg-card)',
              color: 'var(--label-primary)',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Open System Camera App
          </button>
        </div>
      </IOSSheet>

      {/* Live 15s Video Recorder Sheet */}
      <IOSSheet
        open={videoModalOpen}
        onClose={closeVideoModal}
        title={t.report.addVideoNote}
        detent="large"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <video
            ref={videoPreviewRef}
            autoPlay
            playsInline
            muted
            style={{
              width: '100%',
              height: 280,
              objectFit: 'cover',
              borderRadius: 16,
              background: '#000',
            }}
          />
          <div className="ios-headline" style={{ textAlign: 'center', color: isRecordingVideo ? '#FF3B30' : 'var(--label-primary)' }}>
            {formatDuration(videoSeconds)} / 0:15
          </div>
          {!isRecordingVideo ? (
            <button
              type="button"
              onClick={startVideoRecording}
              style={{
                width: '100%',
                border: 'none',
                borderRadius: 14,
                padding: '14px',
                background: '#FF3B30',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: 15,
                cursor: 'pointer',
              }}
            >
              Start Recording (Max 15s)
            </button>
          ) : (
            <button
              type="button"
              onClick={stopVideoRecording}
              style={{
                width: '100%',
                border: 'none',
                borderRadius: 14,
                padding: '14px',
                background: '#007AFF',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: 15,
                cursor: 'pointer',
              }}
            >
              {t.report.stopRecording} & Save Video
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              closeVideoModal();
              videoFileFallbackRef.current?.click();
            }}
            style={{
              width: '100%',
              border: '0.5px solid var(--separator)',
              borderRadius: 14,
              padding: '12px',
              background: 'var(--bg-card)',
              color: 'var(--label-primary)',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Open System Video Camera
          </button>
        </div>
      </IOSSheet>

      {/* 150-Meter Spatial + Semantic Duplicate Detector Sheet */}
      <IOSSheet
        open={duplicateSheetOpen}
        onClose={() => setDuplicateSheetOpen(false)}
        title={t.report.duplicateTitle}
        detent="medium"
      >
        <p className="ios-subheadline" style={{ color: 'var(--label-secondary)', marginBottom: 12 }}>
          {t.report.duplicateBody}
        </p>
        {duplicates.slice(0, 2).map((dup) => (
          <SquircleCard key={dup.ticket.ticketId} style={{ marginBottom: 10 }}>
            <div className="ios-caption" style={{ color: '#007AFF', fontWeight: 700 }}>
              {dup.ticket.ticketId} • {dup.distanceMeters}m away
            </div>
            <div className="ios-headline" style={{ marginTop: 4 }}>
              {dup.ticket.title}
            </div>
            <button
              type="button"
              data-testid="boost-duplicate-btn"
              onClick={async () => {
                await upvoteTicket(dup.ticket.ticketId);
                setDuplicateSheetOpen(false);
                showToast('Priority boosted (+1) on existing ticket!');
                setActiveTab('track');
                openTicketDetail(dup.ticket.ticketId);
              }}
              style={{
                width: '100%',
                marginTop: 10,
                border: 'none',
                borderRadius: 12,
                padding: '11px',
                background: '#0D9488',
                color: '#fff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {t.report.boostExistingBtn}
            </button>
          </SquircleCard>
        ))}

        <button
          type="button"
          data-testid="proceed-new-ticket-btn"
          onClick={() => {
            setDuplicateSheetOpen(false);
            setReportDraft((prev) => ({
              ...prev,
              duplicateDismissed: true,
              step: 3,
            }));
          }}
          style={{
            width: '100%',
            border: '0.5px solid var(--separator)',
            borderRadius: 12,
            padding: '12px',
            background: 'var(--bg-card)',
            color: 'var(--label-primary)',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {t.report.proceedNewBtn}
        </button>
      </IOSSheet>
    </>
  );
};
