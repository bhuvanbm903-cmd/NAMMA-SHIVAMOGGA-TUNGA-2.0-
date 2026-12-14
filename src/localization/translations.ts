import type { AppLanguage, TicketStatus, UrgencyTier } from '@/domain/models/types';

export interface TranslationDictionary {
  appName: string;
  appSubtitle: string;
  cityTagline: string;
  tabs: {
    home: string;
    report: string;
    track: string;
    civicHub: string;
    profile: string;
  };
  onboarding: {
    welcomeTitle: string;
    welcomeDesc: string;
    selectLanguage: string;
    dpdpTitle: string;
    dpdpDesc: string;
    gpsToggleTitle: string;
    gpsToggleDesc: string;
    cameraToggleTitle: string;
    cameraToggleDesc: string;
    anonToggleTitle: string;
    anonToggleDesc: string;
    acceptAndContinue: string;
    authTitle: string;
    mobileLabel: string;
    passwordLabel: string;
    citizenIdLabel: string;
    signIn: string;
    faceIdSignIn: string;
    guestEmergency: string;
    guestEmergencySub: string;
    demoRoleLabel: string;
  };
  home: {
    largeTitle: string;
    wardPrefix: string;
    monsoonAlertPrefix: string;
    reportHeroTitle: string;
    reportHeroSub: string;
    trackAction: string;
    emergencyAction: string;
    livePulseTitle: string;
    activeIssuesStat: string;
    avgSlaStat: string;
    waterScheduleStat: string;
    broadcastsStat: string;
    nearbyFeedTitle: string;
    sortNearest: string;
    sortUpvoted: string;
    sortCritical: string;
    upvoteBoost: string;
    upvoted: string;
    backButton: string;
  };
  report: {
    largeTitle: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    step4Title: string;
    capturePhotoBtn: string;
    captureDemoPhotoBtn: string;
    addVideoNote: string;
    voiceNoteBtn: string;
    recordingVoice: string;
    recordingVideo: string;
    stopRecording: string;
    exifStamped: string;
    compressedBadge: string;
    titleLabel: string;
    titlePlaceholder: string;
    descLabel: string;
    descPlaceholder: string;
    categoryLabel: string;
    aiSuggested: string;
    duplicateTitle: string;
    duplicateBody: string;
    boostExistingBtn: string;
    proceedNewBtn: string;
    mapInstruction: string;
    detectedWard: string;
    offlineSaveBtn: string;
    offlineSavedToast: string;
    anonymousSubmitToggle: string;
    submitTicketBtn: string;
    nextBtn: string;
    prevBtn: string;
    ticketIssuedTitle: string;
    ticketIssuedSub: string;
    viewTicketBtn: string;
  };
  track: {
    largeTitle: string;
    filterAll: string;
    filterActive: string;
    filterVerify: string;
    filterClosed: string;
    filterMap: string;
    filterList: string;
    searchPlaceholder: string;
    slaRemaining: string;
    slaOverdue: string;
    escalationTier: string;
    beforeAfterTitle: string;
    verifyPromptTitle: string;
    verifyPromptDesc: string;
    confirmFixedBtn: string;
    reopenEscalateBtn: string;
    reopenReasonPlaceholder: string;
    rateOfficerLabel: string;
    auditTimelineTitle: string;
    noTicketsFound: string;
  };
  civicHub: {
    largeTitle: string;
    oneWindowTitle: string;
    propertyTax: string;
    propertyTaxSub: string;
    waterSchedule: string;
    waterScheduleSub: string;
    mescomOutage: string;
    mescomOutageSub: string;
    autoTipper: string;
    autoTipperSub: string;
    helplinesTitle: string;
    knowYourWardTitle: string;
    corporatorLabel: string;
    engineerLabel: string;
    healthInspectorLabel: string;
    wardScoreLabel: string;
    requestTankerBtn: string;
    tankerRequestedToast: string;
    call1912Btn: string;
  };
  profile: {
    largeTitle: string;
    modeSwitcherTitle: string;
    citizenMode: string;
    officialMode: string;
    commissionerMode: string;
    appearanceTitle: string;
    darkModeLabel: string;
    dynamicTypeLabel: string;
    languageLabel: string;
    offlineNetworkLabel: string;
    offlineDraftsTitle: string;
    syncNowBtn: string;
    biometricLockLabel: string;
    privacyResetBtn: string;
    officialInboxTitle: string;
    uploadProofTitle: string;
    liveCameraOnlyHint: string;
    captureLiveRepairBtn: string;
    simulateGpsWithin50m: string;
    simulateGpsOutside50m: string;
    remarksPlaceholder: string;
    crewLogPlaceholder: string;
    submitProofBtn: string;
    icccTitle: string;
    top5Wards: string;
    bottom5Wards: string;
    agencyCompliance: string;
    hotspotMap: string;
    broadcastComposer: string;
    sendBroadcastBtn: string;
    exportCsvBtn: string;
    exportPdfBtn: string;
  };
  statuses: Record<TicketStatus, string>;
  urgencies: Record<UrgencyTier, string>;
}

export const TRANSLATIONS: Record<AppLanguage, TranslationDictionary> = {
  kn: {
    appName: 'ನಮ್ಮ ಶಿವಮೊಗ್ಗ',
    appSubtitle: 'ತುಂಗಾ 2.0 • ನಾಗರಿಕ ಸೇವಾ ವೇದಿಕೆ',
    cityTagline: 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ ಮತ್ತು ಜಿಲ್ಲಾ ಸಂಸ್ಥೆಗಳು',
    tabs: {
      home: 'ಮುಖಪುಟ',
      report: 'ದೂರು',
      track: 'ಟ್ರ್ಯಾಕ್',
      civicHub: 'ನಾಗರಿಕ ಕೇಂದ್ರ',
      profile: 'ಪ್ರೊಫೈಲ್',
    },
    onboarding: {
      welcomeTitle: 'ನಮ್ಮ ಶಿವಮೊಗ್ಗ (ತುಂಗಾ 2.0)',
      welcomeDesc:
        'ಶಿವಮೊಗ್ಗ ನಗರದ ರಸ್ತೆ, ನೀರು, ವಿದ್ಯುತ್, ಸ್ವಚ್ಛತೆ ಮತ್ತು ಸ್ಮಾರ್ಟ್ ಸಿಟಿ ಸೇವೆಗಳಿಗಾಗಿ ಅಧಿಕೃತ ಏಕೀಕೃತ ವೇದಿಕೆ.',
      selectLanguage: 'ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ / Select Language',
      dpdpTitle: 'DPDP ಕಾಯ್ದೆ 2023 ಗೌಪ್ಯತೆ ಒಪ್ಪಿಗೆ',
      dpdpDesc:
        'ನಿಮ್ಮ ನಾಗರಿಕ ದತ್ತಾಂಶವನ್ನು ಕೇವಲ ಶಿವಮೊಗ್ಗ ನಗರ ಸೇವಾ ಪರಿಹಾರಕ್ಕಾಗಿ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.',
      gpsToggleTitle: 'ನಿಖರ GPS ಸ್ಥಳ (ವಾರ್ಡ್ 1–35)',
      gpsToggleDesc: 'ಸ್ವಯಂಚಾಲಿತ ವಾರ್ಡ್ ಗುರುತಿಸುವಿಕೆ ಮತ್ತು 150ಮೀ ನಕಲಿ ತಪಾಸಣೆಗಾಗಿ.',
      cameraToggleTitle: 'ಕ್ಯಾಮೆರಾ ಮತ್ತು ಮಾಧ್ಯಮ ಪ್ರವೇಶ',
      cameraToggleDesc: 'ಸ್ಥಳದ ಫೋಟೋ, ವಿಡಿಯೋ ಮತ್ತು ಧ್ವನಿ ಟಿಪ್ಪಣಿ ಅಪ್‌ಲೋಡ್‌ಗಾಗಿ.',
      anonToggleTitle: 'ಅನಾಮಧೇಯ ದೂರು ಮೋಡ್',
      anonToggleDesc: 'ಸಾರ್ವಜನಿಕ ಫೀಡ್‌ನಲ್ಲಿ ನಿಮ್ಮ ಹೆಸರನ್ನು ಮರೆಮಾಡಿ.',
      acceptAndContinue: 'ಸಮ್ಮತಿಸಿ ಮುಂದುವರಿಯಿರಿ',
      authTitle: 'ನಾಗರಿಕ / ಅಧಿಕಾರಿ ಲಾಗಿನ್',
      mobileLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
      passwordLabel: 'ಪಾಸ್‌ವರ್ಡ್',
      citizenIdLabel: 'ನಾಗರಿಕ ಗುರುತು (ಐಚ್ಛಿಕ)',
      signIn: 'ಲಾಗಿನ್ ಆಗಿ',
      faceIdSignIn: 'Face ID / ಬಯೋಮೆಟ್ರಿಕ್ ಲಾಗಿನ್',
      guestEmergency: 'ತುರ್ತು ಅತಿಥಿ ದೂರು (P0)',
      guestEmergencySub: 'ಜೀವಂತ ವಿದ್ಯುತ್ ತಂತಿ / ತುಂಗಾ ಪ್ರವಾಹಕ್ಕೆ ಲಾಗಿನ್ ರಹಿತ ದೂರು',
      demoRoleLabel: 'ಪಾತ್ರ ಆಯ್ಕೆ (ಡೆಮೊ)',
    },
    home: {
      largeTitle: 'ನಮ್ಮ ಶಿವಮೊಗ್ಗ',
      wardPrefix: 'ವಾರ್ಡ್',
      monsoonAlertPrefix: 'ತುಂಗಾ ಎಚ್ಚರಿಕೆ',
      reportHeroTitle: 'ನಾಗರಿಕ ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ',
      reportHeroSub: '30 ಸೆಕೆಂಡುಗಳಲ್ಲಿ ಫೋಟೋ ತೆಗೆದು ಸ್ವಯಂ ಇಲಾಖೆಗೆ ಕಳುಹಿಸಿ',
      trackAction: 'ಟಿಕೆಟ್ ಟ್ರ್ಯಾಕ್',
      emergencyAction: 'ತುರ್ತು 112 / 1912',
      livePulseTitle: 'ಲೈವ್ ಶಿವಮೊಗ್ಗ ಪಲ್ಸ್',
      activeIssuesStat: 'ವಾರ್ಡ್ ಸಕ್ರಿಯ ದೂರುಗಳು',
      avgSlaStat: 'ಸರಾಸರಿ SMC ಪರಿಹಾರ',
      waterScheduleStat: 'ತುಂಗಾ ನೀರು ಪೂರೈಕೆ',
      broadcastsStat: 'ಅಧಿಕೃತ ಪ್ರಕಟಣೆಗಳು',
      nearbyFeedTitle: 'ಹತ್ತಿರದ ವಾರ್ಡ್ ಸಮಸ್ಯೆಗಳು',
      sortNearest: 'ಹತ್ತಿರದ',
      sortUpvoted: 'ಹೆಚ್ಚು ಬೆಂಬಲ',
      sortCritical: 'ತುರ್ತು SLA',
      upvoteBoost: 'ಬೆಂಬಲಿಸಿ',
      upvoted: 'ಬೆಂಬಲಿಸಲಾಗಿದೆ',
      backButton: 'ಹಿಂದೆ',
    },
    report: {
      largeTitle: 'ಸ್ನ್ಯಾಪ್ ಮತ್ತು ಫಿಕ್ಸ್',
      step1Title: '1. ಪುರಾವೆ ಸೆರೆಹಿಡಿಯಿರಿ',
      step2Title: '2. ಸ್ಮಾರ್ಟ್ ವರ್ಗೀಕರಣ',
      step3Title: '3. ಶಿವಮೊಗ್ಗ ನಕ್ಷೆ ಪಿನ್',
      step4Title: '4. ಪರಿಶೀಲನೆ ಮತ್ತು ಟಿಕೆಟ್',
      capturePhotoBtn: 'ಫೋಟೋ ಸೇರಿಸಿ',
      captureDemoPhotoBtn: 'ಫೋಟೋ ತೆಗೆಯಿರಿ',
      addVideoNote: '15ಸೆ ವಿಡಿಯೋ',
      voiceNoteBtn: 'ಧ್ವನಿ ಟಿಪ್ಪಣಿ',
      recordingVoice: 'ಧ್ವನಿ ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ...',
      recordingVideo: 'ವಿಡಿಯೋ ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ...',
      stopRecording: 'ನಿಲ್ಲಿಸಿ',
      exifStamped: 'EXIF GPS ಮುದ್ರಿತ',
      compressedBadge: '≤800KB ಸಂಕುಚಿತ',
      titleLabel: 'ಸಮಸ್ಯೆಯ ಶೀರ್ಷಿಕೆ',
      titlePlaceholder: 'ಉದಾ: ಗೋಪಿ ವೃತ್ತದ ಬಳಿ ರಸ್ತೆ ಗುಂಡಿ',
      descLabel: 'ವಿವರಣೆ',
      descPlaceholder: 'ನಿಖರ ಸ್ಥಳ ಮತ್ತು ಸಮಸ್ಯೆಯ ತೀವ್ರತೆಯನ್ನು ಬರೆಯಿರಿ...',
      categoryLabel: 'ವಿಭಾಗ ಮತ್ತು ಸಂಸ್ಥೆ',
      aiSuggested: 'AI ಸ್ವಯಂ-ಸೂಚಿತ ಇಲಾಖೆ',
      duplicateTitle: '150ಮೀ ಒಳಗೆ ಇದೇ ರೀತಿಯ ದೂರು ಕಂಡುಬಂದಿದೆ!',
      duplicateBody: 'ನೆರೆಹೊರೆಯವರು ಈಗಾಗಲೇ ಹತ್ತಿರದಲ್ಲಿ ದೂರು ನೀಡಿದ್ದಾರೆ. ಆದ್ಯತೆ (+1) ಹೆಚ್ಚಿಸುವುದೇ?',
      boostExistingBtn: 'ಅಸ್ತಿತ್ವದಲ್ಲಿರುವ ಟಿಕೆಟ್ ಬೆಂಬಲಿಸಿ (+1)',
      proceedNewBtn: 'ಹೊಸ ದೂರಾಗಿ ಮುಂದುವರಿಸಿ',
      mapInstruction: 'ಶಿವಮೊಗ್ಗ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಟ್ಯಾಪ್ ಮಾಡಿ (ವಾರ್ಡ್ 1–35 ಸ್ವಯಂ ಪತ್ತೆ)',
      detectedWard: 'ಗುರುತಿಸಿದ ವಾರ್ಡ್',
      offlineSaveBtn: 'ಆಫ್‌ಲೈನ್ ಡ್ರಾಫ್ಟ್ ಉಳಿಸಿ',
      offlineSavedToast: 'ಎನ್‌ಕ್ರಿಪ್ಟೆಡ್ ಆಫ್‌ಲೈನ್ ಡ್ರಾಫ್ಟ್ ಉಳಿಸಲಾಗಿದೆ.',
      anonymousSubmitToggle: 'ಅನಾಮಧೇಯವಾಗಿ ಸಲ್ಲಿಸಿ',
      submitTicketBtn: 'ದೂರು ಸಲ್ಲಿಸಿ',
      nextBtn: 'ಮುಂದುವರಿಯಿರಿ',
      prevBtn: 'ಹಿಂದೆ',
      ticketIssuedTitle: 'ಟಿಕೆಟ್ ಯಶಸ್ವಿಯಾಗಿ ರಚಿಸಲಾಗಿದೆ!',
      ticketIssuedSub: 'ನಿಯೋಜಿತ ಅಧಿಕಾರಿ ಮತ್ತು SLA ಗಡುವು ಕೆಳಗಿದೆ:',
      viewTicketBtn: 'ಟಿಕೆಟ್ ವಿವರ ನೋಡಿ',
    },
    track: {
      largeTitle: 'ದೂರು ಟ್ರ್ಯಾಕ್',
      filterAll: 'ಎಲ್ಲಾ',
      filterActive: 'ಸಕ್ರಿಯ',
      filterVerify: 'ಪರಿಶೀಲನೆ',
      filterClosed: 'ಪೂರ್ಣ',
      filterMap: 'ನಕ್ಷೆ',
      filterList: 'ಪಟ್ಟಿ',
      searchPlaceholder: 'SMG-2026 ಟಿಕೆಟ್ ID ಅಥವಾ ರಸ್ತೆ ಹುಡುಕಿ...',
      slaRemaining: 'SLA ಬಾಕಿ',
      slaOverdue: 'SLA ಮೀರಿದೆ',
      escalationTier: 'ಹಂತ',
      beforeAfterTitle: 'ಮೊದಲು / ನಂತರ ದುರಸ್ತಿ ಪುರಾವೆ',
      verifyPromptTitle: '72-ಗಂಟೆ ನಾಗರಿಕ ಪರಿಶೀಲನೆ',
      verifyPromptDesc: 'ಅಧಿಕಾರಿ ದುರಸ್ತಿ ಫೋಟೋ ಸಲ್ಲಿಸಿದ್ದಾರೆ. ಕೆಲಸ ಸರಿಯಾಗಿದೆಯೇ?',
      confirmFixedBtn: 'ಸರಿಯಾಗಿದೆ (ಮುಚ್ಚಿ)',
      reopenEscalateBtn: 'ಸರಿಯಾಗಿಲ್ಲ — ಮರುತೆರೆಯಿರಿ',
      reopenReasonPlaceholder: 'ಸಮಸ್ಯೆ ಏಕೆ ಬಗೆಹರಿದಿಲ್ಲ ಎಂದು ಬರೆಯಿರಿ...',
      rateOfficerLabel: 'ಅಧಿಕಾರಿ ರೇಟಿಂಗ್ (1–5★)',
      auditTimelineTitle: 'ಬದಲಾಯಿಸಲಾಗದ ಆಡಿಟ್ ಟೈಮ್‌ಲೈನ್',
      noTicketsFound: 'ಯಾವುದೇ ಟಿಕೆಟ್‌ಗಳು ಕಂಡುಬಂದಿಲ್ಲ.',
    },
    civicHub: {
      largeTitle: 'ತುಂಗಾ ಏಕ-ಕಿಟಕಿ',
      oneWindowTitle: 'ಶಿವಮೊಗ್ಗ ನಾಗರಿಕ ಸೇವೆಗಳು',
      propertyTax: 'ಆಸ್ತಿ ತೆರಿಗೆ (SMC SAS) ಮತ್ತು ಇ-ಖಾತಾ',
      propertyTaxSub: 'shivamoggacity.mrc.gov.in ಅಧಿಕೃತ ಪೋರ್ಟಲ್',
      waterSchedule: 'KUWS&DB ತುಂಗಾ ನೀರು ಪೂರೈಕೆ ವೇಳಾಪಟ್ಟಿ',
      waterScheduleSub: 'ವಾರ್ಡ್-ವಾರು ಸಮಯ ಮತ್ತು ಟ್ಯಾಂಕರ್ ವಿನಂತಿ',
      mescomOutage: 'MESCOM ವಿದ್ಯುತ್ ಕಡಿತ ಮತ್ತು ನಿರ್ವಹಣೆ',
      mescomOutageSub: 'ಶಿವಮೊಗ್ಗ ವೃತ್ತ CSD ಸಬ್-ಡಿವಿಷನ್ • 1912',
      autoTipper: 'ಕಸದ ಆಟೋ-ಟಿಪ್ಪರ್ ಲೈವ್ ಸಮಯ',
      autoTipperSub: 'ತಪ್ಪಿದ ಕಸ ಸಂಗ್ರಹಕ್ಕೆ 1-ಟ್ಯಾಪ್ ಎಚ್ಚರಿಕೆ',
      helplinesTitle: 'ತುರ್ತು ಮತ್ತು ನಾಗರಿಕ ಸಹಾಯವಾಣಿ',
      knowYourWardTitle: 'ನಿಮ್ಮ ವಾರ್ಡ್ ತಿಳಿಯಿರಿ',
      corporatorLabel: 'ಕಾರ್ಪೊರೇಟರ್',
      engineerLabel: 'ವಾರ್ಡ್ ಇಂಜಿನಿಯರ್',
      healthInspectorLabel: 'ಆರೋಗ್ಯ ನಿರೀಕ್ಷಕರು',
      wardScoreLabel: 'ವಾರ್ಡ್ ಪಾರದರ್ಶಕತೆ ಸ್ಕೋರ್',
      requestTankerBtn: 'ನೀರಿನ ಟ್ಯಾಂಕರ್ ವಿನಂತಿಸಿ',
      tankerRequestedToast: 'KUWS&DB ಟ್ಯಾಂಕರ್ ವಿನಂತಿ ನೋಂದಾಯಿಸಲಾಗಿದೆ!',
      call1912Btn: '1912 ಕರೆ ಮಾಡಿ',
    },
    profile: {
      largeTitle: 'ಪ್ರೊಫೈಲ್ ಮತ್ತು ಕಮಾಂಡ್',
      modeSwitcherTitle: 'ಅಪ್ಲಿಕೇಶನ್ ಪಾತ್ರ ಬದಲಿಸಿ',
      citizenMode: 'ನಾಗರಿಕ',
      officialMode: 'ಅಧಿಕಾರಿ',
      commissionerMode: 'ICCC ಆಡಳಿತ',
      appearanceTitle: 'iPhone ಪ್ರದರ್ಶನ ಮತ್ತು ಭಾಷೆ',
      darkModeLabel: 'True OLED ಡಾರ್ಕ್ ಮೋಡ್',
      dynamicTypeLabel: 'ದೊಡ್ಡ ಅಕ್ಷರ (Dynamic Type)',
      languageLabel: 'ಭಾಷೆ',
      offlineNetworkLabel: 'ಆಫ್‌ಲೈನ್ ಸರದಿ ಮೋಡ್',
      offlineDraftsTitle: 'ಆಫ್‌ಲೈನ್ ಡ್ರಾಫ್ಟ್ ಸರದಿ',
      syncNowBtn: 'ಈಗ ಸಿಂಕ್ ಮಾಡಿ',
      biometricLockLabel: 'Face ID ಅಪ್ಲಿಕೇಶನ್ ಲಾಕ್',
      privacyResetBtn: 'DPDP ಒಪ್ಪಿಗೆ ಮರುಹೊಂದಿಸಿ',
      officialInboxTitle: 'ಅಧಿಕಾರಿ ಕ್ಷೇತ್ರ ಇನ್‌ಬಾಕ್ಸ್ (SLA ಆದ್ಯತೆ)',
      uploadProofTitle: 'ಕಡ್ಡಾಯ ದುರಸ್ತಿ ಪುರಾವೆ ಲಾಕ್',
      liveCameraOnlyHint: 'ಗ್ಯಾಲರಿ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ • ಮೂಲ ಪಿನ್‌ನ 50ಮೀ ಒಳಗೆ ಲೈವ್ ಕ್ಯಾಮೆರಾ ಕಡ್ಡಾಯ',
      captureLiveRepairBtn: 'ಲೈವ್ ಕ್ಯಾಮೆರಾ ದುರಸ್ತಿ ಫೋಟೋ ತೆಗೆಯಿರಿ',
      simulateGpsWithin50m: 'ಪ್ರಸ್ತುತ GPS (50ಮೀ ಒಳಗೆ)',
      simulateGpsOutside50m: 'ದೂರದ GPS (50ಮೀ ಹೊರಗೆ)',
      remarksPlaceholder: 'ಕೆಲಸ ಪೂರ್ಣಗೊಂಡ ಟಿಪ್ಪಣಿ (ಕನಿಷ್ಠ 8 ಅಕ್ಷರ)...',
      crewLogPlaceholder: 'ಸಿಬ್ಬಂದಿ ಮತ್ತು ಸಾಮಗ್ರಿ ವಿವರ...',
      submitProofBtn: 'ಪುರಾವೆ ಸಲ್ಲಿಸಿ (PROOF_SUBMITTED)',
      icccTitle: 'ಆಯುಕ್ತರು / SSCL ICCC ಕಮಾಂಡ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      top5Wards: 'ಅಗ್ರ 5 ಉತ್ತಮ ವಾರ್ಡ್‌ಗಳು',
      bottom5Wards: 'ಕೊನೆಯ 5 ವಾರ್ಡ್‌ಗಳು (ಗಮನ ಅಗತ್ಯ)',
      agencyCompliance: 'ಸಂಸ್ಥೆ-ವಾರು SLA ಅನುಸರಣೆ',
      hotspotMap: 'ಶಿವಮೊಗ್ಗ ಹಾಟ್‌ಸ್ಪಾಟ್ ಹೀಟ್‌ಮ್ಯಾಪ್',
      broadcastComposer: 'ವಾರ್ಡ್ ಪ್ರಕಟಣೆ ಕಳುಹಿಸಿ',
      sendBroadcastBtn: 'ಪ್ರಕಟಣೆ ಪ್ರಸಾರ ಮಾಡಿ',
      exportCsvBtn: 'CSV ರಫ್ತು',
      exportPdfBtn: 'PDF ಆಡಿಟ್ ವರದಿ',
    },
    statuses: {
      SUBMITTED: 'ಸಲ್ಲಿಸಲಾಗಿದೆ',
      ROUTED: 'ರವಾನೆಯಾಗಿದೆ',
      ASSIGNED: 'ನಿಯೋಜಿಸಲಾಗಿದೆ',
      IN_PROGRESS: 'ಪ್ರಗತಿಯಲ್ಲಿದೆ',
      PROOF_SUBMITTED: 'ಪುರಾವೆ ಸಲ್ಲಿಸಲಾಗಿದೆ',
      CITIZEN_VERIFIED: 'ನಾಗರಿಕ ದೃಢೀಕೃತ',
      REOPENED: 'ಮರುತೆರೆಯಲಾಗಿದೆ',
      ESCALATED: 'ಉನ್ನತೀಕರಿಸಲಾಗಿದೆ',
    },
    urgencies: {
      P0: 'P0 ಜೀವ-ಸುರಕ್ಷತೆ',
      P1: 'P1 ಅತಿ ತುರ್ತು',
      P2: 'P2 ಸಾಮಾನ್ಯ',
      P3: 'P3 ನಿರ್ವಹಣೆ',
    },
  },
  en: {
    appName: 'Namma Shivamogga',
    appSubtitle: 'Tunga 2.0 • Civic Governance Super-App',
    cityTagline: 'Shivamogga City Corporation & District Utilities',
    tabs: {
      home: 'Home',
      report: 'Report',
      track: 'Track',
      civicHub: 'Civic Hub',
      profile: 'Profile',
    },
    onboarding: {
      welcomeTitle: 'Namma Shivamogga (Tunga 2.0)',
      welcomeDesc:
        'Official unified civic grievance redressal, municipal utility, and participatory governance app for Shivamogga City.',
      selectLanguage: 'Select Language / ಭಾಷೆ ಆಯ್ಕೆ',
      dpdpTitle: 'DPDP Act 2023 Privacy Gate',
      dpdpDesc:
        'Your civic data is processed strictly for Shivamogga municipal redressal under Digital Personal Data Protection Act 2023.',
      gpsToggleTitle: 'Precise GPS Location (Ward 1–35)',
      gpsToggleDesc: 'Used for automatic Ward geofencing and 150m duplicate checks.',
      cameraToggleTitle: 'Camera & Media Capture',
      cameraToggleDesc: 'Attach EXIF-stamped photos, 15s clips, and voice notes.',
      anonToggleTitle: 'Anonymous Reporting Default',
      anonToggleDesc: 'Hide your name from public neighborhood feeds.',
      acceptAndContinue: 'Accept & Continue',
      authTitle: 'Citizen / Official Sign In',
      mobileLabel: 'Mobile Number',
      passwordLabel: 'Password',
      citizenIdLabel: 'Citizen ID (Optional)',
      signIn: 'Sign In',
      faceIdSignIn: 'Unlock with Face ID',
      guestEmergency: 'Guest Emergency Report (P0)',
      guestEmergencySub: 'Bypass login for live electric wires or Tunga flood hazards',
      demoRoleLabel: 'Select Role (Interactive Demo)',
    },
    home: {
      largeTitle: 'Namma Shivamogga',
      wardPrefix: 'Ward',
      monsoonAlertPrefix: 'Tunga Alert',
      reportHeroTitle: 'Report Civic Issue',
      reportHeroSub: 'Camera-first 30s Snap & Fix auto-routed to SMC / MESCOM / SSCL',
      trackAction: 'Track Ticket',
      emergencyAction: 'Emergency 112 / 1912',
      livePulseTitle: 'Live City Pulse',
      activeIssuesStat: 'Active Ward Issues',
      avgSlaStat: 'Avg SMC Resolution',
      waterScheduleStat: 'Tunga Water Supply',
      broadcastsStat: 'Official Broadcasts',
      nearbyFeedTitle: 'Nearby Ward Issues',
      sortNearest: 'Nearest',
      sortUpvoted: 'Most Upvoted',
      sortCritical: 'Critical SLA',
      upvoteBoost: 'Upvote',
      upvoted: 'Upvoted',
      backButton: 'Back',
    },
    report: {
      largeTitle: 'Snap & Fix',
      step1Title: '1. Capture Evidence',
      step2Title: '2. Smart Auto-Triage',
      step3Title: '3. Shivamogga Map Pin',
      step4Title: '4. Review & Ticket',
      capturePhotoBtn: 'Add Photo',
      captureDemoPhotoBtn: 'Take Photo',
      addVideoNote: '15s Video',
      voiceNoteBtn: 'Voice Note',
      recordingVoice: 'Recording audio...',
      recordingVideo: 'Recording video...',
      stopRecording: 'Stop',
      exifStamped: 'EXIF GPS Stamped',
      compressedBadge: '≤800KB Compressed',
      titleLabel: 'Issue Title',
      titlePlaceholder: 'e.g., Deep pothole near Gopi Circle',
      descLabel: 'Description',
      descPlaceholder: 'Describe exact street, landmark, and severity...',
      categoryLabel: 'Category & Agency',
      aiSuggested: 'AI Auto-Routed Agency',
      duplicateTitle: 'Similar issue reported within 150m!',
      duplicateBody: 'Neighbors already logged a matching issue nearby. Boost Priority (+1) instead?',
      boostExistingBtn: 'Boost Existing Ticket (+1)',
      proceedNewBtn: 'Submit as New Ticket',
      mapInstruction: 'Tap Shivamogga vector map to drop pin (auto-detects Ward 1–35)',
      detectedWard: 'Detected Ward',
      offlineSaveBtn: 'Save Offline Draft',
      offlineSavedToast: 'Encrypted offline draft saved locally.',
      anonymousSubmitToggle: 'Submit Anonymously',
      submitTicketBtn: 'Submit Grievance',
      nextBtn: 'Continue',
      prevBtn: 'Back',
      ticketIssuedTitle: 'Ticket Issued Successfully!',
      ticketIssuedSub: 'Assigned Department, Officer Role & SLA Countdown:',
      viewTicketBtn: 'Open Ticket Details',
    },
    track: {
      largeTitle: 'Track Tickets',
      filterAll: 'All',
      filterActive: 'Active',
      filterVerify: 'Verify',
      filterClosed: 'Verified',
      filterMap: 'Map',
      filterList: 'List',
      searchPlaceholder: 'Search SMG-2026 ID, street, or ward...',
      slaRemaining: 'SLA Left',
      slaOverdue: 'SLA Overdue',
      escalationTier: 'Tier',
      beforeAfterTitle: 'Before / After Repair Proof',
      verifyPromptTitle: '72-Hour Citizen Verification',
      verifyPromptDesc: 'Official uploaded live repair proof. Is the issue genuinely fixed?',
      confirmFixedBtn: 'Confirm Fixed',
      reopenEscalateBtn: 'Not Fixed — Reopen & Escalate',
      reopenReasonPlaceholder: 'Explain why the issue is still unresolved...',
      rateOfficerLabel: 'Rate Officer (1–5★)',
      auditTimelineTitle: 'Immutable Audit Timeline',
      noTicketsFound: 'No matching grievances found.',
    },
    civicHub: {
      largeTitle: 'Tunga One-Window',
      oneWindowTitle: 'Shivamogga Civic Services',
      propertyTax: 'Property Tax (SMC SAS) & e-Khata',
      propertyTaxSub: 'shivamoggacity.mrc.gov.in official tax portal',
      waterSchedule: 'KUWS&DB Tunga Water Supply Schedule',
      waterScheduleSub: 'Ward release timings & water tanker request',
      mescomOutage: 'MESCOM Outage & Scheduled Alerts',
      mescomOutageSub: 'Shivamogga Circle CSD Sub-Divisions • 1912',
      autoTipper: 'Garbage Auto-Tipper Live Schedule',
      autoTipperSub: 'Morning collection window & missed pickup alert',
      helplinesTitle: 'Shivamogga Civic Helplines',
      knowYourWardTitle: 'Know Your Ward',
      corporatorLabel: 'Corporator',
      engineerLabel: 'Ward Engineer',
      healthInspectorLabel: 'Health Inspector',
      wardScoreLabel: 'Ward Transparency Scorecard',
      requestTankerBtn: 'Request Water Tanker',
      tankerRequestedToast: 'KUWS&DB tanker request queued for your ward!',
      call1912Btn: 'Call 1912',
    },
    profile: {
      largeTitle: 'Profile & Command',
      modeSwitcherTitle: 'Switch App Mode',
      citizenMode: 'Citizen',
      officialMode: 'Field Official',
      commissionerMode: 'ICCC Admin',
      appearanceTitle: 'iPhone Display & Language',
      darkModeLabel: 'True OLED Dark Mode',
      dynamicTypeLabel: 'Large Dynamic Type',
      languageLabel: 'Language',
      offlineNetworkLabel: 'Offline Queue Mode',
      offlineDraftsTitle: 'Offline Draft Sync Queue',
      syncNowBtn: 'Sync Now',
      biometricLockLabel: 'Face ID App Lock',
      privacyResetBtn: 'Review DPDP Consent',
      officialInboxTitle: 'Ward Official Field Inbox (SLA Urgent)',
      uploadProofTitle: 'Mandatory Proof-of-Work Lock',
      liveCameraOnlyHint: 'Gallery blocked • Live camera within 50m of original pin required',
      captureLiveRepairBtn: 'Capture Live After-Repair Photo',
      simulateGpsWithin50m: 'Current GPS (Within 50m)',
      simulateGpsOutside50m: 'Far GPS (>50m check)',
      remarksPlaceholder: 'Work completion remarks (min 8 chars)...',
      crewLogPlaceholder: 'Material & crew deployment log...',
      submitProofBtn: 'Submit Repair Proof',
      icccTitle: 'Commissioner / SSCL ICCC Command',
      top5Wards: 'Top 5 Performing Wards',
      bottom5Wards: 'Bottom 5 Wards (Needs Action)',
      agencyCompliance: 'Agency SLA Compliance',
      hotspotMap: 'Spatial Hotspot Heatmap',
      broadcastComposer: 'Ward Broadcast Composer',
      sendBroadcastBtn: 'Publish Ward Broadcast',
      exportCsvBtn: 'Export CSV Audit',
      exportPdfBtn: 'Print / PDF Report',
    },
    statuses: {
      SUBMITTED: 'Submitted',
      ROUTED: 'Auto-Routed',
      ASSIGNED: 'Assigned',
      IN_PROGRESS: 'In Progress',
      PROOF_SUBMITTED: 'Proof Submitted',
      CITIZEN_VERIFIED: 'Verified Fixed',
      REOPENED: 'Reopened',
      ESCALATED: 'Escalated',
    },
    urgencies: {
      P0: 'P0 Life-Safety',
      P1: 'P1 High',
      P2: 'P2 Normal',
      P3: 'P3 Maintenance',
    },
  },
  hi: {
    appName: 'नम्मा शिवमोग्गा',
    appSubtitle: 'तुंगा 2.0 • नागरिक सेवा सुपर-ऐप',
    cityTagline: 'शिवमोग्गा नगर निगम एवं जिला उपयोगिताएं',
    tabs: {
      home: 'होम',
      report: 'शिकायत',
      track: 'ट्रैक',
      civicHub: 'सिविक हब',
      profile: 'प्रोफ़ाइल',
    },
    onboarding: {
      welcomeTitle: 'नम्मा शिवमोग्गा (तुंगा 2.0)',
      welcomeDesc:
        'शिवमोग्गा शहर के लिए आधिकारिक एकीकृत नागरिक शिकायत निवारण और नगर सेवा ऐप।',
      selectLanguage: 'भाषा चुनें / Select Language',
      dpdpTitle: 'DPDP अधिनियम 2023 गोपनीयता सहमति',
      dpdpDesc:
        'आपका डेटा केवल शिवमोग्गा नगर निगम सेवा समाधान के लिए उपयोग किया जाता है।',
      gpsToggleTitle: 'सटीक GPS स्थान (वार्ड 1–35)',
      gpsToggleDesc: 'स्वचालित वार्ड पहचान और 150मी डुप्लीकेट जांच के लिए।',
      cameraToggleTitle: 'कैमरा और मीडिया अनुमति',
      cameraToggleDesc: 'EXIF फोटो, 15 सेकंड वीडियो और वॉइस नोट के लिए।',
      anonToggleTitle: 'गुमनाम शिकायत मोड',
      anonToggleDesc: 'सार्वजनिक फ़ीड में आपका नाम छुपाएं।',
      acceptAndContinue: 'स्वीकार करें और आगे बढ़ें',
      authTitle: 'नागरिक / अधिकारी लॉगिन',
      mobileLabel: 'मोबाइल नंबर',
      passwordLabel: 'पासवर्ड',
      citizenIdLabel: 'नागरिक आईडी (वैकल्पिक)',
      signIn: 'साइन इन करें',
      faceIdSignIn: 'Face ID से अनलॉक करें',
      guestEmergency: 'आपातकालीन अतिथि शिकायत (P0)',
      guestEmergencySub: 'जीवित बिजली तार या तुंगा बाढ़ के लिए बिना लॉगिन रिपोर्ट',
      demoRoleLabel: 'भूमिका चुनें (डेमो)',
    },
    home: {
      largeTitle: 'नम्मा शिवमोग्गा',
      wardPrefix: 'वार्ड',
      monsoonAlertPrefix: 'तुंगा अलर्ट',
      reportHeroTitle: 'नागरिक समस्या दर्ज करें',
      reportHeroSub: '30 सेकंड में फोटो लें और सीधे विभाग को भेजें',
      trackAction: 'टिकट ट्रैक',
      emergencyAction: 'आपातकाल 112 / 1912',
      livePulseTitle: 'लाइव शिवमोग्गा पल्स',
      activeIssuesStat: 'सक्रिय वार्ड समस्याएं',
      avgSlaStat: 'औसत SMC समाधान',
      waterScheduleStat: 'तुंगा पेयजल समय',
      broadcastsStat: 'आधिकारिक सूचनाएं',
      nearbyFeedTitle: 'आस-पास की वार्ड समस्याएं',
      sortNearest: 'निकटतम',
      sortUpvoted: 'सर्वाधिक समर्थित',
      sortCritical: 'तत्काल SLA',
      upvoteBoost: 'समर्थन करें',
      upvoted: 'समर्थित',
      backButton: 'वापस',
    },
    report: {
      largeTitle: 'स्नैप और फ़िक्स',
      step1Title: '1. साक्ष्य कैप्चर करें',
      step2Title: '2. स्मार्ट वर्गीकरण',
      step3Title: '3. शिवमोग्गा मानचित्र पिन',
      step4Title: '4. समीक्षा और टिकट',
      capturePhotoBtn: 'फोटो जोड़ें',
      captureDemoPhotoBtn: 'फोटो लें',
      addVideoNote: '15से वीडियो',
      voiceNoteBtn: 'वॉइस नोट',
      recordingVoice: 'ऑडियो रिकॉर्ड हो रहा है...',
      recordingVideo: 'वीडियो रिकॉर्ड हो रहा है...',
      stopRecording: 'रोकें',
      exifStamped: 'EXIF GPS अंकित',
      compressedBadge: '≤800KB संपीड़ित',
      titleLabel: 'समस्या शीर्षक',
      titlePlaceholder: 'उदा. गोपी सर्कल के पास गहरा गड्ढा',
      descLabel: 'विवरण',
      descPlaceholder: 'सड़क, लैंडमार्क और गंभीरता का विवरण लिखें...',
      categoryLabel: 'श्रेणी और एजेंसी',
      aiSuggested: 'AI स्व-चयनित विभाग',
      duplicateTitle: '150मी के भीतर समान शिकायत मिली!',
      duplicateBody: 'पड़ोसियों ने पहले ही पास में शिकायत की है। प्राथमिकता (+1) बढ़ाएं?',
      boostExistingBtn: 'मौजूदा टिकट बढ़ाएं (+1)',
      proceedNewBtn: 'नया टिकट दर्ज करें',
      mapInstruction: 'शिवमोग्गा मानचित्र पर पिन चुनें (वार्ड 1–35 स्वचालित)',
      detectedWard: 'पहचाना गया वार्ड',
      offlineSaveBtn: 'ऑफ़लाइन ड्राफ़्ट सहेजें',
      offlineSavedToast: 'एन्क्रिप्टेड ऑफ़लाइन ड्राफ़्ट सहेजा गया।',
      anonymousSubmitToggle: 'गुमनाम रूप से जमा करें',
      submitTicketBtn: 'शिकायत दर्ज करें',
      nextBtn: 'आगे बढ़ें',
      prevBtn: 'पीछे',
      ticketIssuedTitle: 'टिकट सफलतापूर्वक जारी!',
      ticketIssuedSub: 'आवंटित विभाग, अधिकारी और SLA समयसीमा:',
      viewTicketBtn: 'टिकट विवरण देखें',
    },
    track: {
      largeTitle: 'टिकट ट्रैक करें',
      filterAll: 'सभी',
      filterActive: 'सक्रिय',
      filterVerify: 'सत्यापन',
      filterClosed: 'पूर्ण',
      filterMap: 'मानचित्र',
      filterList: 'सूची',
      searchPlaceholder: 'SMG-2026 ID या सड़क खोजें...',
      slaRemaining: 'शेष SLA',
      slaOverdue: 'SLA समाप्त',
      escalationTier: 'स्तर',
      beforeAfterTitle: 'पहले / बाद मरम्मत प्रमाण',
      verifyPromptTitle: '72-घंटे नागरिक सत्यापन',
      verifyPromptDesc: 'अधिकारी ने मरम्मत फोटो अपलोड की है। क्या समस्या हल हुई?',
      confirmFixedBtn: 'सही हो गया',
      reopenEscalateBtn: 'ठीक नहीं — पुनः खोलें',
      reopenReasonPlaceholder: 'बताएं कि समस्या अभी भी क्यों बनी हुई है...',
      rateOfficerLabel: 'अधिकारी रेटिंग (1–5★)',
      auditTimelineTitle: 'अपरिवर्तनीय ऑडिट टाइमलाइन',
      noTicketsFound: 'कोई शिकायत नहीं मिली।',
    },
    civicHub: {
      largeTitle: 'तुंगा वन-विंडो',
      oneWindowTitle: 'शिवमोग्गा नागरिक सेवाएं',
      propertyTax: 'संपत्ति कर (SMC SAS) और ई-खाता',
      propertyTaxSub: 'shivamoggacity.mrc.gov.in आधिकारिक पोर्टल',
      waterSchedule: 'KUWS&DB तुंगा पेयजल अनुसूची',
      waterScheduleSub: 'वार्ड-वार समय और टैंकर अनुरोध',
      mescomOutage: 'MESCOM बिजली कटौती अलर्ट',
      mescomOutageSub: 'शिवमोग्गा सर्कल CSD • 1912',
      autoTipper: 'कचरा ऑटो-टिपर समय',
      autoTipperSub: 'सुबह का समय और छूटी पिकअप रिपोर्ट',
      helplinesTitle: 'नागरिक हेल्पलाइन निर्देशिका',
      knowYourWardTitle: 'अपना वार्ड जानें',
      corporatorLabel: 'पार्षद',
      engineerLabel: 'वार्ड इंजीनियर',
      healthInspectorLabel: 'स्वास्थ्य निरीक्षक',
      wardScoreLabel: 'वार्ड पारदर्शिता स्कोरकार्ड',
      requestTankerBtn: 'पानी का टैंकर मांगें',
      tankerRequestedToast: 'KUWS&DB टैंकर अनुरोध दर्ज हो गया!',
      call1912Btn: '1912 पर कॉल करें',
    },
    profile: {
      largeTitle: 'प्रोफ़ाइल और कमांड',
      modeSwitcherTitle: 'ऐप मोड बदलें',
      citizenMode: 'नागरिक',
      officialMode: 'अधिकारी',
      commissionerMode: 'ICCC एडमिन',
      appearanceTitle: 'iPhone डिस्प्ले और भाषा',
      darkModeLabel: 'True OLED डार्क मोड',
      dynamicTypeLabel: 'बड़ा फ़ॉन्ट (Dynamic Type)',
      languageLabel: 'भाषा',
      offlineNetworkLabel: 'ऑफ़लाइन कतार मोड',
      offlineDraftsTitle: 'ऑफ़लाइन ड्राफ़्ट कतार',
      syncNowBtn: 'अभी सिंक करें',
      biometricLockLabel: 'Face ID ऐप लॉक',
      privacyResetBtn: 'DPDP सहमति रीसेट करें',
      officialInboxTitle: 'वार्ड अधिकारी फ़ील्ड इनबॉक्स',
      uploadProofTitle: 'अनिवार्य कार्य-प्रमाण लॉक',
      liveCameraOnlyHint: 'गैलरी अवरुद्ध • मूल पिन के 50मी भीतर लाइव कैमरा आवश्यक',
      captureLiveRepairBtn: 'लाइव मरम्मत फोटो कैप्चर करें',
      simulateGpsWithin50m: 'वर्तमान GPS (50मी भीतर)',
      simulateGpsOutside50m: 'दूर GPS (>50मी जांच)',
      remarksPlaceholder: 'कार्य पूर्ण टिप्पणी (न्यूनतम 8 अक्षर)...',
      crewLogPlaceholder: 'सामग्री और टीम विवरण...',
      submitProofBtn: 'मरम्मत प्रमाण जमा करें',
      icccTitle: 'आयुक्त / SSCL ICCC कमांड डैशबोर्ड',
      top5Wards: 'शीर्ष 5 श्रेष्ठ वार्ड',
      bottom5Wards: 'निचले 5 वार्ड (सुधार आवश्यक)',
      agencyCompliance: 'एजेंसी SLA अनुपालन',
      hotspotMap: 'स्थानिक हॉटस्पॉट हीटमैप',
      broadcastComposer: 'वार्ड प्रसारण संदेश',
      sendBroadcastBtn: 'प्रसारण प्रकाशित करें',
      exportCsvBtn: 'CSV निर्यात',
      exportPdfBtn: 'PDF ऑडिट रिपोर्ट',
    },
    statuses: {
      SUBMITTED: 'दर्ज',
      ROUTED: 'स्व-प्रेषित',
      ASSIGNED: 'आवंटित',
      IN_PROGRESS: 'प्रगति पर',
      PROOF_SUBMITTED: 'प्रमाण प्रस्तुत',
      CITIZEN_VERIFIED: 'सत्यापित पूर्ण',
      REOPENED: 'पुनः खोला गया',
      ESCALATED: 'उच्च स्तर प्रेषित',
    },
    urgencies: {
      P0: 'P0 जीवन-सुरक्षा',
      P1: 'P1 उच्च',
      P2: 'P2 सामान्य',
      P3: 'P3 रखरखाव',
    },
  },
};
