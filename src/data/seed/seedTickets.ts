import type { AppLanguage, CivicBroadcast, GrievanceTicket } from '@/domain/models/types';

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function getTicketDisplayText(ticket: GrievanceTicket, lang: AppLanguage) {
  return {
    title: ticket.localizedTitle?.[lang] ?? ticket.title,
    description: ticket.localizedDescription?.[lang] ?? ticket.description,
    landmark: ticket.localizedLandmark?.[lang] ?? ticket.landmark,
  };
}

export const DEMO_PHOTO_POTHOLE_BEFORE = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 380">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#64748b"/><stop offset="100%" stop-color="#94a3b8"/></linearGradient>
    <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>
  </defs>
  <rect width="600" height="140" fill="url(#sky)"/>
  <rect y="140" width="600" height="240" fill="url(#road)"/>
  <rect x="20" y="90" width="90" height="60" rx="4" fill="#cbd5e1"/>
  <rect x="490" y="75" width="95" height="75" rx="4" fill="#e2e8f0"/>
  <path d="M220 265 Q295 220 385 262 Q405 305 320 322 Q210 315 220 265 Z" fill="#0f172a" stroke="#f59e0b" stroke-width="3" stroke-dasharray="10 6"/>
  <path d="M245 275 Q300 245 360 275 Q340 302 275 300 Z" fill="#78350f"/>
  <rect x="18" y="18" width="210" height="32" rx="16" fill="#FF3B30"/>
  <text x="123" y="39" font-family="sans-serif" font-size="14" font-weight="700" fill="#fff" text-anchor="middle">BEFORE • GOPI CIRCLE</text>
</svg>`);

export const DEMO_PHOTO_POTHOLE_AFTER = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 380">
  <defs>
    <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#bae6fd"/></linearGradient>
    <linearGradient id="road2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>
  </defs>
  <rect width="600" height="140" fill="url(#sky2)"/>
  <rect y="140" width="600" height="240" fill="url(#road2)"/>
  <rect x="20" y="90" width="90" height="60" rx="4" fill="#cbd5e1"/>
  <rect x="490" y="75" width="95" height="75" rx="4" fill="#e2e8f0"/>
  <ellipse cx="305" cy="278" rx="95" ry="38" fill="#475569" stroke="#34C759" stroke-width="3"/>
  <rect x="285" y="180" width="30" height="12" rx="2" fill="#facc15"/>
  <rect x="18" y="18" width="225" height="32" rx="16" fill="#34C759"/>
  <text x="130" y="39" font-family="sans-serif" font-size="14" font-weight="700" fill="#fff" text-anchor="middle">AFTER • LIVE CAM 14m</text>
</svg>`);

export const DEMO_PHOTO_LIGHT_BEFORE = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 380">
  <rect width="600" height="380" fill="#0f172a"/>
  <rect x="292" y="70" width="16" height="290" fill="#475569"/>
  <path d="M300 78 L390 78" stroke="#64748b" stroke-width="10" stroke-linecap="round"/>
  <rect x="365" y="82" width="46" height="16" rx="6" fill="#334155"/>
  <circle cx="388" cy="112" r="22" fill="#1e293b" stroke="#FF3B30" stroke-dasharray="5 4" stroke-width="2"/>
  <rect x="18" y="18" width="245" height="32" rx="16" fill="#5856D6"/>
  <text x="140" y="39" font-family="sans-serif" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">SSCL LED OFF • GANDHI BAZAAR</text>
</svg>`);

export const DEMO_PHOTO_LIGHT_AFTER = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 380">
  <rect width="600" height="380" fill="#0f172a"/>
  <polygon points="388,96 230,380 546,380" fill="#fde047" opacity="0.28"/>
  <rect x="292" y="70" width="16" height="290" fill="#64748b"/>
  <path d="M300 78 L390 78" stroke="#94a3b8" stroke-width="10" stroke-linecap="round"/>
  <rect x="365" y="82" width="46" height="16" rx="6" fill="#fef08a"/>
  <circle cx="388" cy="100" r="18" fill="#fef9c3"/>
  <rect x="18" y="18" width="245" height="32" rx="16" fill="#34C759"/>
  <text x="140" y="39" font-family="sans-serif" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">SSCL LED RESTORED • 11m GPS</text>
</svg>`);

export function createSeedTickets(nowEpoch: number = Date.now()): GrievanceTicket[] {
  const hr = 3600 * 1000;
  return [
    {
      ticketId: 'SMG-2026-W17-00478',
      creatorUid: 'citizen-ananya',
      creatorName: 'Ananya Kulkarni',
      isAnonymous: false,
      agencyId: 'SMC',
      department: 'SMC_ENGINEERING',
      category: 'pothole',
      urgencyTier: 'P2',
      title: 'Deep pothole near Gopi Circle bus bay on B.H. Road',
      localizedTitle: {
        en: 'Deep pothole near Gopi Circle bus bay on B.H. Road',
        kn: 'ಬಿ.ಎಚ್. ರಸ್ತೆಯ ಗೋಪಿ ವೃತ್ತ ಬಸ್ ನಿಲ್ದಾಣದ ಬಳಿ ಆಳವಾದ ರಸ್ತೆ ಗುಂಡಿ',
        hi: 'बी.एच. रोड पर गोपी सर्कल बस बे के पास गहरा गड्ढा',
      },
      description:
        'Large water-filled pothole right outside Gopi Circle signal causing two-wheeler skids during evening peak traffic.',
      localizedDescription: {
        en: 'Large water-filled pothole right outside Gopi Circle signal causing two-wheeler skids during evening peak traffic.',
        kn: 'ಗೋಪಿ ವೃತ್ತದ ಸಿಗ್ನಲ್ ಹೊರಗೆ ನೀರು ತುಂಬಿದ ದೊಡ್ಡ ರಸ್ತೆ ಗುಂಡಿಯಿಂದ ಸಂಜೆ ದಟ್ಟಣೆಯಲ್ಲಿ ದ್ವಿಚಕ್ರ ವಾಹನಗಳು ಜಾರುತ್ತಿವೆ.',
        hi: 'गोपी सर्कल सिग्नल के ठीक बाहर पानी से भरे बड़े गड्ढे के कारण शाम के ट्रैफिक में दोपहिया वाहन फिसल रहे हैं।',
      },
      addressLabel: 'Gopi Circle, Ward 17 (Gopi Circle & B.H. Road), Shivamogga 577201',
      landmark: 'Opposite Gopi Circle Bus Bay, B.H. Road',
      localizedLandmark: {
        en: 'Opposite Gopi Circle Bus Bay, B.H. Road',
        kn: 'ಗೋಪಿ ವೃತ್ತ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ಬಿ.ಎಚ್. ರಸ್ತೆ',
        hi: 'गोपी सर्कल बस बे के सामने, बी.एच. रोड',
      },
      mediaBefore: [
        {
          id: 'm-gopi-1',
          kind: 'photo',
          dataUrl: DEMO_PHOTO_POTHOLE_BEFORE,
          mimeType: 'image/svg+xml',
          sizeBytes: 18420,
          sha256: 'a94f7c12d83a4400b2f990218a142d0194881122aabbccddeeff001122334455',
          capturedAtEpoch: nowEpoch - 16 * hr,
          captureSource: 'live_camera',
          exifLat: 13.9289,
          exifLng: 75.5682,
        },
      ],
      mediaAfter: [
        {
          id: 'm-gopi-after-1',
          kind: 'photo',
          dataUrl: DEMO_PHOTO_POTHOLE_AFTER,
          mimeType: 'image/svg+xml',
          sizeBytes: 19110,
          sha256: 'b14f7c12d83a4400b2f990218a142d0194881122aabbccddeeff001122334466',
          capturedAtEpoch: nowEpoch - 2 * hr,
          captureSource: 'live_camera',
          exifLat: 13.92895,
          exifLng: 75.56818,
        },
      ],
      proofSubmission: {
        afterMedia: [
          {
            id: 'm-gopi-after-1',
            kind: 'photo',
            dataUrl: DEMO_PHOTO_POTHOLE_AFTER,
            mimeType: 'image/svg+xml',
            sizeBytes: 19110,
            sha256: 'b14f7c12d83a4400b2f990218a142d0194881122aabbccddeeff001122334466',
            capturedAtEpoch: nowEpoch - 2 * hr,
            captureSource: 'live_camera',
            exifLat: 13.92895,
            exifLng: 75.56818,
          },
        ],
        gpsPoint: { lat: 13.92895, lng: 75.56818 },
        distanceFromOriginalMeters: 6,
        remarks: 'Hot-mix bitumen patch laid and compacted with 2-ton roller.',
        crewLog: 'SMC Ward 17 Cold-Mix Crew #2 (180kg bitumen mix)',
        submittedByUid: 'official-rakshith',
        submittedByName: 'Er. Rakshith P.',
        submittedAtEpoch: nowEpoch - 2 * hr,
      },
      geoPoint: { lat: 13.9289, lng: 75.5682 },
      wardId: 17,
      status: 'PROOF_SUBMITTED',
      createdAtEpoch: nowEpoch - 16 * hr,
      updatedAtEpoch: nowEpoch - 2 * hr,
      slaDeadlineEpoch: nowEpoch + 56 * hr,
      verificationDeadlineEpoch: nowEpoch + 70 * hr,
      escalationTier: 1,
      assignedOfficerName: 'Er. Rakshith P.',
      assignedOfficerRole: 'SMC Ward Junior Engineer (Ward 17 - Gopi Circle)',
      upvoteCount: 19,
      upvotedByUids: ['citizen-2', 'citizen-3'],
      auditTimeline: [
        {
          eventId: 'EVT-101',
          actorUid: 'citizen-ananya',
          actorName: 'Ananya Kulkarni',
          actorRole: 'CITIZEN',
          actionType: 'CREATED',
          timestampEpoch: nowEpoch - 16 * hr,
          notes: 'Submitted via Snap & Fix with EXIF GPS lock.',
        },
        {
          eventId: 'EVT-102',
          actorUid: 'SYSTEM_ROUTER',
          actorName: 'Tunga Auto-Router',
          actorRole: 'SYSTEM',
          actionType: 'AUTO_ROUTED',
          timestampEpoch: nowEpoch - 16 * hr + 1200,
          notes: 'Routed to SMC Engineering Dept (Ward 17, 72h SLA).',
        },
        {
          eventId: 'EVT-103',
          actorUid: 'official-rakshith',
          actorName: 'Er. Rakshith P.',
          actorRole: 'WARD_ENGINEER',
          actionType: 'IN_PROGRESS',
          timestampEpoch: nowEpoch - 5 * hr,
          notes: 'Patch team dispatched to Gopi Circle.',
        },
        {
          eventId: 'EVT-104',
          actorUid: 'official-rakshith',
          actorName: 'Er. Rakshith P.',
          actorRole: 'WARD_ENGINEER',
          actionType: 'PROOF_SUBMITTED',
          timestampEpoch: nowEpoch - 2 * hr,
          gpsVerifiedDistanceMeters: 6,
          notes: 'Live camera repair proof submitted 6m from original pin. Awaiting 72h citizen verification.',
        },
      ],
    },
    {
      ticketId: 'SMG-2026-W07-00481',
      creatorUid: 'citizen-prashanth',
      creatorName: 'Prashanth Gowda',
      isAnonymous: false,
      agencyId: 'MESCOM',
      department: 'MESCOM_POWER',
      category: 'transformer_fault',
      urgencyTier: 'P0',
      title: 'MESCOM Transformer sparking on 100 Feet Road, Vinoba Nagar',
      localizedTitle: {
        en: 'MESCOM Transformer sparking on 100 Feet Road, Vinoba Nagar',
        kn: 'ವಿನೋಬಾ ನಗರ 100 ಅಡಿ ರಸ್ತೆಯಲ್ಲಿ ಮೆಸ್ಕಾಂ ಟ್ರಾನ್ಸ್‌ಫಾರ್ಮರ್ ಕಿಡಿ',
        hi: 'विनोबा नगर 100 फीट रोड पर मेसकॉम ट्रांसफार्मर में चिंगारी',
      },
      description:
        'Heavy arcing and burning smell from 250kVA distribution transformer near 100 Feet Road cross; feeder tripping.',
      localizedDescription: {
        en: 'Heavy arcing and burning smell from 250kVA distribution transformer near 100 Feet Road cross; feeder tripping.',
        kn: '100 ಅಡಿ ರಸ್ತೆ ತಿರುವಿನ ಬಳಿ 250kVA ಟ್ರಾನ್ಸ್‌ಫಾರ್ಮರ್‌ನಿಂದ ಕಿಡಿ ಮತ್ತು ಸುಟ್ಟ ವಾಸನೆ ಬರುತ್ತಿದ್ದು ಫೀಡರ್ ಟ್ರಿಪ್ ಆಗುತ್ತಿದೆ.',
        hi: '100 फीट रोड क्रॉस के पास 250kVA ट्रांसफार्मर से तेज चिंगारी और जलने की गंध आ रही है; फीडर ट्रिप हो रहा है।',
      },
      addressLabel: '100 Feet Road, Ward 7 (Vinoba Nagar), Shivamogga 577204',
      landmark: 'Near SUDA Complex Junction, Vinoba Nagar',
      localizedLandmark: {
        en: 'Near SUDA Complex Junction, Vinoba Nagar',
        kn: 'ಸೂಡಾ ಸಂಕೀರ್ಣ ಜಂಕ್ಷನ್ ಹತ್ತಿರ, ವಿನೋಬಾ ನಗರ',
        hi: 'सूडा कॉम्प्लेक्स जंक्शन के पास, विनोबा नगर',
      },
      mediaBefore: [],
      mediaAfter: [],
      geoPoint: { lat: 13.9472, lng: 75.5565 },
      wardId: 7,
      status: 'IN_PROGRESS',
      createdAtEpoch: nowEpoch - 0.8 * hr,
      updatedAtEpoch: nowEpoch - 0.3 * hr,
      slaDeadlineEpoch: nowEpoch + 1.2 * hr,
      escalationTier: 1,
      assignedOfficerName: 'MESCOM CSD-2 Emergency Squad',
      assignedOfficerRole: 'MESCOM Section Officer (CSD-2 Vidyanagar)',
      upvoteCount: 27,
      upvotedByUids: ['citizen-ananya'],
      auditTimeline: [
        {
          eventId: 'EVT-201',
          actorUid: 'citizen-prashanth',
          actorName: 'Prashanth Gowda',
          actorRole: 'CITIZEN',
          actionType: 'CREATED',
          timestampEpoch: nowEpoch - 0.8 * hr,
          notes: 'Auto-flagged LIFE-SAFETY P0 (1912 emergency sync).',
        },
        {
          eventId: 'EVT-202',
          actorUid: 'official-mescom-1',
          actorName: 'MESCOM CSD-2 AE',
          actorRole: 'AGENCY_NODAL',
          actionType: 'IN_PROGRESS',
          timestampEpoch: nowEpoch - 0.3 * hr,
          notes: 'Line clearance isolated; replacement bushing & oil test underway.',
        },
      ],
    },
    {
      ticketId: 'SMG-2026-W28-00475',
      creatorUid: 'citizen-naveen',
      creatorName: 'Naveen Hegde',
      isAnonymous: false,
      agencyId: 'KUWSDB',
      department: 'KUWSDB_WATER',
      category: 'water_leak',
      urgencyTier: 'P1',
      title: 'Burst drinking water main near Krishnarajendra WTP, Mandli',
      localizedTitle: {
        en: 'Burst drinking water main near Krishnarajendra WTP, Mandli',
        kn: 'ಮಂಡ್ಲಿ ಕೃಷ್ಣರಾಜೇಂದ್ರ WTP ಹತ್ತಿರ ಕುಡಿಯುವ ನೀರಿನ ಮುಖ್ಯ ಪೈಪ್ ಒಡೆದಿದೆ',
        hi: 'मंडली कृष्णराजेंद्र WTP के पास पेयजल मुख्य पाइप फटा',
      },
      description:
        'High-pressure 300mm treated water pipeline leaking heavily near Mandli Main Road, flooding roadside.',
      localizedDescription: {
        en: 'High-pressure 300mm treated water pipeline leaking heavily near Mandli Main Road, flooding roadside.',
        kn: 'ಮಂಡ್ಲಿ ಮುಖ್ಯ ರಸ್ತೆಯ ಬಳಿ 300mm ಶುದ್ಧೀಕರಿಸಿದ ನೀರಿನ ಪೈಪ್‌ನಿಂದ ಭಾರಿ ನೀರು ಸೋರಿಕೆಯಾಗಿ ರಸ್ತೆ ಬದಿಯಲ್ಲಿ ಹರಿಯುತ್ತಿದೆ.',
        hi: 'मंडली मेन रोड के पास 300 मिमी पेयजल पाइपलाइन से भारी रिसाव हो रहा है, सड़क किनारे पानी भर गया है।',
      },
      addressLabel: 'Mandli Main Rd, Ward 28 (Mandli), Shivamogga 577202',
      landmark: '200m from Krishnarajendra Water Purification Plant',
      localizedLandmark: {
        en: '200m from Krishnarajendra Water Purification Plant',
        kn: 'ಕೃಷ್ಣರಾಜೇಂದ್ರ ಜಲ ಶುದ್ಧೀಕರಣ ಘಟಕದಿಂದ 200ಮೀ ದೂರ',
        hi: 'कृष्णराजेंद्र जल शोधन संयंत्र से 200 मीटर दूर',
      },
      mediaBefore: [],
      mediaAfter: [],
      geoPoint: { lat: 13.9086, lng: 75.5612 },
      wardId: 28,
      status: 'ASSIGNED',
      createdAtEpoch: nowEpoch - 14 * hr,
      updatedAtEpoch: nowEpoch - 10 * hr,
      slaDeadlineEpoch: nowEpoch - 2 * hr,
      escalationTier: 1,
      assignedOfficerName: 'KUWS&DB Mandli Valve Team',
      assignedOfficerRole: 'KUWS&DB Distribution AE (Mandli)',
      upvoteCount: 14,
      upvotedByUids: [],
      auditTimeline: [
        {
          eventId: 'EVT-301',
          actorUid: 'citizen-naveen',
          actorName: 'Naveen Hegde',
          actorRole: 'CITIZEN',
          actionType: 'CREATED',
          timestampEpoch: nowEpoch - 14 * hr,
          notes: 'Water leak reported near Mandli WTP.',
        },
        {
          eventId: 'EVT-302',
          actorUid: 'official-kuwsdb',
          actorName: 'Er. Lohith S.',
          actorRole: 'AGENCY_NODAL',
          actionType: 'ASSIGNED',
          timestampEpoch: nowEpoch - 10 * hr,
          notes: 'Assigned to Mandli pipeline repair crew.',
        },
      ],
    },
    {
      ticketId: 'SMG-2026-W19-00479',
      creatorUid: 'citizen-kavya',
      creatorName: 'Kavya Bhat',
      isAnonymous: false,
      agencyId: 'SSCL',
      department: 'SSCL_SMART_CITY',
      category: 'smart_streetlight',
      urgencyTier: 'P2',
      title: 'Smart LED streetlight bank dark in Gandhi Bazaar Smart Market',
      localizedTitle: {
        en: 'Smart LED streetlight bank dark in Gandhi Bazaar Smart Market',
        kn: 'ಗಾಂಧಿ ಬಜಾರ್ ಸ್ಮಾರ್ಟ್ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಸ್ಮಾರ್ಟ್ ಎಲ್‌ಇಡಿ ಬೀದಿ ದೀಪಗಳು ಸ್ಥಗಿತ',
        hi: 'गांधी बाजार स्मार्ट मार्केट में स्मार्ट एलईडी स्ट्रीटलाइट बंद',
      },
      description:
        'Four consecutive SSCL smart poles between Shivappa Nayaka Circle and Gandhi Bazaar entrance are offline since yesterday.',
      localizedDescription: {
        en: 'Four consecutive SSCL smart poles between Shivappa Nayaka Circle and Gandhi Bazaar entrance are offline since yesterday.',
        kn: 'ಶಿವಪ್ಪ ನಾಯಕ ವೃತ್ತ ಮತ್ತು ಗಾಂಧಿ ಬಜಾರ್ ಪ್ರವೇಶದ ನಡುವೆ ನಾಲ್ಕು ಸತತ SSCL ಸ್ಮಾರ್ಟ್ ಕಂಬಗಳು ನಿನ್ನೆಯಿಂದ ಆಫ್‌ಲೈನ್ ಆಗಿವೆ.',
        hi: 'शिवप्पा नायक सर्कल और गांधी बाजार प्रवेश द्वार के बीच कल से चार लगातार SSCL स्मार्ट पोल बंद हैं।',
      },
      addressLabel: 'Gandhi Bazaar Smart Market, Ward 19 (Gandhi Bazaar), Shivamogga 577201',
      landmark: 'Near Shivappa Nayaka Circle Smart Arch',
      localizedLandmark: {
        en: 'Near Shivappa Nayaka Circle Smart Arch',
        kn: 'ಶಿವಪ್ಪ ನಾಯಕ ವೃತ್ತ ಸ್ಮಾರ್ಟ್ ಆರ್ಚ್ ಹತ್ತಿರ',
        hi: 'शिवप्पा नायक सर्कल स्मार्ट आर्च के पास',
      },
      mediaBefore: [
        {
          id: 'm-gb-before',
          kind: 'photo',
          dataUrl: DEMO_PHOTO_LIGHT_BEFORE,
          mimeType: 'image/svg+xml',
          sizeBytes: 14120,
          sha256: 'c44f7c12d83a4400b2f990218a142d0194881122aabbccddeeff001122334477',
          capturedAtEpoch: nowEpoch - 20 * hr,
          captureSource: 'live_camera',
        },
      ],
      mediaAfter: [
        {
          id: 'm-gb-after',
          kind: 'photo',
          dataUrl: DEMO_PHOTO_LIGHT_AFTER,
          mimeType: 'image/svg+xml',
          sizeBytes: 15200,
          sha256: 'd55f7c12d83a4400b2f990218a142d0194881122aabbccddeeff001122334488',
          capturedAtEpoch: nowEpoch - 6 * hr,
          captureSource: 'live_camera',
        },
      ],
      proofSubmission: {
        afterMedia: [
          {
            id: 'm-gb-after',
            kind: 'photo',
            dataUrl: DEMO_PHOTO_LIGHT_AFTER,
            mimeType: 'image/svg+xml',
            sizeBytes: 15200,
            sha256: 'd55f7c12d83a4400b2f990218a142d0194881122aabbccddeeff001122334488',
            capturedAtEpoch: nowEpoch - 6 * hr,
            captureSource: 'live_camera',
          },
        ],
        gpsPoint: { lat: 13.92355, lng: 75.57448 },
        distanceFromOriginalMeters: 11,
        remarks: 'Replaced faulty Smart Feeder Pillar contactor and verified ICCC telemetry.',
        crewLog: 'SSCL Electrical Team #1 (Nehru Rd ICCC)',
        submittedByUid: 'official-sscl-1',
        submittedByName: 'SSCL Lighting AE',
        submittedAtEpoch: nowEpoch - 6 * hr,
      },
      geoPoint: { lat: 13.9235, lng: 75.5745 },
      wardId: 19,
      status: 'PROOF_SUBMITTED',
      createdAtEpoch: nowEpoch - 20 * hr,
      updatedAtEpoch: nowEpoch - 6 * hr,
      slaDeadlineEpoch: nowEpoch + 4 * hr,
      verificationDeadlineEpoch: nowEpoch + 66 * hr,
      escalationTier: 1,
      assignedOfficerName: 'SSCL Lighting AE',
      assignedOfficerRole: 'SSCL Smart Lighting Engineer (Ward 19)',
      upvoteCount: 11,
      upvotedByUids: [],
      auditTimeline: [
        {
          eventId: 'EVT-401',
          actorUid: 'citizen-kavya',
          actorName: 'Kavya Bhat',
          actorRole: 'CITIZEN',
          actionType: 'CREATED',
          timestampEpoch: nowEpoch - 20 * hr,
          notes: 'Smart streetlight outage reported near Gandhi Bazaar.',
        },
        {
          eventId: 'EVT-402',
          actorUid: 'official-sscl-1',
          actorName: 'SSCL Lighting AE',
          actorRole: 'AGENCY_NODAL',
          actionType: 'PROOF_SUBMITTED',
          timestampEpoch: nowEpoch - 6 * hr,
          gpsVerifiedDistanceMeters: 11,
          notes: 'Feeder pillar restored & live-camera night illumination uploaded.',
        },
      ],
    },
    {
      ticketId: 'SMG-2026-W12-00480',
      creatorUid: 'citizen-rohit',
      creatorName: 'Rohit Shenoy',
      isAnonymous: false,
      agencyId: 'SMC',
      department: 'SMC_SWM',
      category: 'garbage_missed',
      urgencyTier: 'P2',
      title: 'Garbage auto-tipper missed 3rd Cross, Vidyanagar',
      localizedTitle: {
        en: 'Garbage auto-tipper missed 3rd Cross, Vidyanagar',
        kn: 'ವಿದ್ಯಾನಗರ 3ನೇ ಕ್ರಾಸ್‌ಗೆ ಕಸದ ಆಟೋ-ಟಿಪ್ಪರ್ ಬಂದಿಲ್ಲ',
        hi: 'विद्यानगर 3rd क्रॉस में कचरा ऑटो-टिपर नहीं आया',
      },
      description:
        'Morning SWM auto-tipper did not enter Vidyanagar 3rd Cross near Kuvempu Stadium road today.',
      localizedDescription: {
        en: 'Morning SWM auto-tipper did not enter Vidyanagar 3rd Cross near Kuvempu Stadium road today.',
        kn: 'ಇಂದು ಬೆಳಿಗ್ಗೆ ಕುವೆಂಪು ಕ್ರೀಡಾಂಗಣ ರಸ್ತೆಯ ವಿದ್ಯಾನಗರ 3ನೇ ಕ್ರಾಸ್‌ಗೆ ಪಾಲಿಕೆ ಕಸದ ಆಟೋ-ಟಿಪ್ಪರ್ ಬಂದಿಲ್ಲ.',
        hi: 'आज सुबह कुवेम्पु स्टेडियम रोड के पास विद्यानगर 3rd क्रॉस में एसएमसी कचरा ऑटो-टिपर नहीं आया।',
      },
      addressLabel: 'Vidyanagar Main Rd, Ward 12 (Vidyanagar), Shivamogga 577203',
      landmark: 'Near Kuvempu Stadium Cross, Vidyanagar',
      localizedLandmark: {
        en: 'Near Kuvempu Stadium Cross, Vidyanagar',
        kn: 'ಕುವೆಂಪು ಕ್ರೀಡಾಂಗಣ ಕ್ರಾಸ್ ಹತ್ತಿರ, ವಿದ್ಯಾನಗರ',
        hi: 'कुवेम्पु स्टेडियम क्रॉस के पास, विद्यानगर',
      },
      mediaBefore: [],
      mediaAfter: [],
      geoPoint: { lat: 13.9365, lng: 75.5810 },
      wardId: 12,
      status: 'ASSIGNED',
      createdAtEpoch: nowEpoch - 4 * hr,
      updatedAtEpoch: nowEpoch - 2 * hr,
      slaDeadlineEpoch: nowEpoch + 20 * hr,
      escalationTier: 1,
      assignedOfficerName: 'Sri Vinod Naik',
      assignedOfficerRole: 'SMC Ward Health Inspector (Ward 12 - Vidyanagar)',
      upvoteCount: 8,
      upvotedByUids: [],
      auditTimeline: [
        {
          eventId: 'EVT-501',
          actorUid: 'citizen-rohit',
          actorName: 'Rohit Shenoy',
          actorRole: 'CITIZEN',
          actionType: 'CREATED',
          timestampEpoch: nowEpoch - 4 * hr,
          notes: 'Reported missed door-to-door SWM auto-tipper.',
        },
      ],
    },
    {
      ticketId: 'SMG-2026-W10-00472',
      creatorUid: 'citizen-ananya',
      creatorName: 'Ananya Kulkarni',
      isAnonymous: false,
      agencyId: 'SMC',
      department: 'SMC_ENGINEERING',
      category: 'pothole',
      urgencyTier: 'P2',
      title: 'Road crater near Usha Nursing Home Cross, Savalanga Road',
      localizedTitle: {
        en: 'Road crater near Usha Nursing Home Cross, Savalanga Road',
        kn: 'ಸವಳಂಗ ರಸ್ತೆಯ ಉಷಾ ನರ್ಸಿಂಗ್ ಹೋಂ ಕ್ರಾಸ್ ಬಳಿ ರಸ್ತೆ ಹೊಂಡ',
        hi: 'सवलंगा रोड पर उषा नर्सिंग होम क्रॉस के पास सड़क का गड्ढा',
      },
      description:
        'Deep pothole on Savalanga Road slowing down city buses and ambulances.',
      localizedDescription: {
        en: 'Deep pothole on Savalanga Road slowing down city buses and ambulances.',
        kn: 'ಸವಳಂಗ ರಸ್ತೆಯಲ್ಲಿನ ಆಳವಾದ ಗುಂಡಿಯಿಂದ ಸಿಟಿ ಬಸ್ ಮತ್ತು ಆಂಬ್ಯುಲೆನ್ಸ್ ಸಂಚಾರಕ್ಕೆ ಅಡ್ಡಿಯಾಗುತ್ತಿದೆ.',
        hi: 'सवलंगा रोड पर गहरे गड्ढे के कारण सिटी बसें और एम्बुलेंस धीमी हो रही हैं।',
      },
      addressLabel: 'Savalanga Main Rd, Ward 10 (Savalanga Road), Shivamogga 577201',
      landmark: '45m North of Usha Nursing Home Cross',
      localizedLandmark: {
        en: '45m North of Usha Nursing Home Cross',
        kn: 'ಉಷಾ ನರ್ಸಿಂಗ್ ಹೋಂ ಕ್ರಾಸ್‌ನಿಂದ 45ಮೀ ಉತ್ತರಕ್ಕೆ',
        hi: 'उषा नर्सिंग होम क्रॉस से 45 मीटर उत्तर',
      },
      mediaBefore: [
        {
          id: 'm-sav-before',
          kind: 'photo',
          dataUrl: DEMO_PHOTO_POTHOLE_BEFORE,
          mimeType: 'image/svg+xml',
          sizeBytes: 18420,
          sha256: 'e66f7c12d83a4400b2f990218a142d0194881122aabbccddeeff001122334499',
          capturedAtEpoch: nowEpoch - 12 * hr,
          captureSource: 'live_camera',
        },
      ],
      mediaAfter: [],
      geoPoint: { lat: 13.9410, lng: 75.5655 },
      wardId: 10,
      status: 'IN_PROGRESS',
      createdAtEpoch: nowEpoch - 12 * hr,
      updatedAtEpoch: nowEpoch - 6 * hr,
      slaDeadlineEpoch: nowEpoch + 60 * hr,
      escalationTier: 1,
      assignedOfficerName: 'Er. Naveen H.',
      assignedOfficerRole: 'SMC Ward Junior Engineer (Ward 10 - Savalanga Road)',
      upvoteCount: 23,
      upvotedByUids: ['citizen-2', 'citizen-3', 'citizen-4'],
      auditTimeline: [
        {
          eventId: 'EVT-601',
          actorUid: 'citizen-ananya',
          actorName: 'Ananya Kulkarni',
          actorRole: 'CITIZEN',
          actionType: 'CREATED',
          timestampEpoch: nowEpoch - 12 * hr,
          notes: 'Pothole logged on Savalanga Road.',
        },
        {
          eventId: 'EVT-602',
          actorUid: 'official-naveen',
          actorName: 'Er. Naveen H.',
          actorRole: 'WARD_ENGINEER',
          actionType: 'IN_PROGRESS',
          timestampEpoch: nowEpoch - 6 * hr,
          notes: 'Aggregate base filling scheduled tonight.',
        },
      ],
    },
    {
      ticketId: 'SMG-2026-W29-00469',
      creatorUid: 'citizen-sumathi',
      creatorName: 'Sumathi Rao',
      isAnonymous: false,
      agencyId: 'DISASTER_CELL',
      department: 'DISASTER_MONSOON',
      category: 'flood_waterlogging',
      urgencyTier: 'P1',
      title: 'Storm drain backflow & waterlogging in Urgadur low-lying belt',
      localizedTitle: {
        en: 'Storm drain backflow & waterlogging in Urgadur low-lying belt',
        kn: 'ಉರ್ಗದೂರು ತಗ್ಗು ಪ್ರದೇಶದಲ್ಲಿ ಚರಂಡಿ ಹಿಮ್ಮುಖ ಹರಿವು ಮತ್ತು ಜಲಾವೃತ',
        hi: 'उरगादूर निचले इलाके में नाले का उल्टा बहाव व जलभराव',
      },
      description:
        'Following Gajanur Dam outflow rise, low-lying cross roads in Urgadur experiencing knee-deep waterlogging.',
      localizedDescription: {
        en: 'Following Gajanur Dam outflow rise, low-lying cross roads in Urgadur experiencing knee-deep waterlogging.',
        kn: 'ಗಾಜನೂರು ಜಲಾಶಯ ಹೊರಹರಿವು ಹೆಚ್ಚಳದಿಂದ ಉರ್ಗದೂರಿನ ತಗ್ಗು ರಸ್ತೆಗಳಲ್ಲಿ ಮೊಣಕಾಲುದ್ದ ನೀರು ನಿಂತಿದೆ.',
        hi: 'गाजनूर बांध से पानी छोड़े जाने के बाद उरगादूर की निचली सड़कों पर घुटनों तक पानी भर गया है।',
      },
      addressLabel: 'Urgadur Main Rd, Ward 29 (Urgadur), Shivamogga 577202',
      landmark: 'Near Urgadur Tunga Floodplain Bridge',
      localizedLandmark: {
        en: 'Near Urgadur Tunga Floodplain Bridge',
        kn: 'ಉರ್ಗದೂರು ತುಂಗಾ ಪ್ರವಾಹ ಸೇತುವೆ ಹತ್ತಿರ',
        hi: 'उरगादूर तुंगा बाढ़ पुल के पास',
      },
      mediaBefore: [],
      mediaAfter: [],
      geoPoint: { lat: 13.8965, lng: 75.5520 },
      wardId: 29,
      status: 'ESCALATED',
      createdAtEpoch: nowEpoch - 18 * hr,
      updatedAtEpoch: nowEpoch - 3 * hr,
      slaDeadlineEpoch: nowEpoch + 9 * hr,
      escalationTier: 2,
      assignedOfficerName: 'DC Monsoon Rapid Task Force',
      assignedOfficerRole: 'Tier 2 • AEE / Zonal Officer (DISASTER_CELL)',
      upvoteCount: 31,
      upvotedByUids: [],
      auditTimeline: [
        {
          eventId: 'EVT-701',
          actorUid: 'citizen-sumathi',
          actorName: 'Sumathi Rao',
          actorRole: 'CITIZEN',
          actionType: 'CREATED',
          timestampEpoch: nowEpoch - 18 * hr,
          notes: 'Monsoon waterlogging alert.',
        },
        {
          eventId: 'EVT-702',
          actorUid: 'SYSTEM_SLA_WORKER',
          actorName: 'Tunga SLA Watchdog',
          actorRole: 'SYSTEM',
          actionType: 'SLA_BREACH_ESCALATED',
          timestampEpoch: nowEpoch - 3 * hr,
          notes: 'Auto-escalated to Tier 2 Zonal Officer; dewatering pumps deployed.',
        },
      ],
    },
    {
      ticketId: 'SMG-2026-W14-00460',
      creatorUid: 'citizen-deepak',
      creatorName: 'Deepak Shenoy',
      isAnonymous: false,
      agencyId: 'SMC',
      department: 'SMC_HORTICULTURE',
      category: 'fallen_tree',
      urgencyTier: 'P1',
      title: 'Overhanging gulmohar branch cleared on Durgigudi 2nd Cross',
      localizedTitle: {
        en: 'Overhanging gulmohar branch cleared on Durgigudi 2nd Cross',
        kn: 'ದುರ್ಗಿಗುಡಿ 2ನೇ ಕ್ರಾಸ್‌ನಲ್ಲಿ ವಾಲಿದ್ದ ಗುಲ್ಮೊಹರ್ ಕೊಂಬೆ ತೆರವು',
        hi: 'दुर्गीगुडी 2nd क्रॉस पर लटकी गुलमोहर की टहनी हटाई गई',
      },
      description: 'Monsoon wind snapped heavy branch resting on compound wall.',
      localizedDescription: {
        en: 'Monsoon wind snapped heavy branch resting on compound wall.',
        kn: 'ಮುಂಗಾರು ಗಾಳಿಗೆ ಕಾಂಪೌಂಡ್ ಗೋಡೆಯ ಮೇಲೆ ಮುರಿದು ಬಿದ್ದಿದ್ದ ಭಾರೀ ಮರದ ಕೊಂಬೆಯನ್ನು ತೆರವುಗೊಳಿಸಲಾಗಿದೆ.',
        hi: 'मानसूनी हवा से चारदीवारी पर गिरी भारी टहनी को हटाया गया।',
      },
      addressLabel: 'Durgigudi Main Rd, Ward 14 (Durgigudi), Shivamogga 577201',
      landmark: 'Near Park Extension, Durgigudi',
      localizedLandmark: {
        en: 'Near Park Extension, Durgigudi',
        kn: 'ಪಾರ್ಕ್ ಎಕ್ಸ್‌ಟೆನ್ಷನ್ ಹತ್ತಿರ, ದುರ್ಗಿಗುಡಿ',
        hi: 'पार्क एक्सटेंशन के पास, दुर्गीगुडी',
      },
      mediaBefore: [],
      mediaAfter: [],
      geoPoint: { lat: 13.9318, lng: 75.5635 },
      wardId: 14,
      status: 'CITIZEN_VERIFIED',
      createdAtEpoch: nowEpoch - 40 * hr,
      updatedAtEpoch: nowEpoch - 32 * hr,
      slaDeadlineEpoch: nowEpoch - 32 * hr,
      escalationTier: 1,
      assignedOfficerName: 'Er. Chethan M.',
      assignedOfficerRole: 'SMC Horticulture Officer (Ward 14)',
      upvoteCount: 9,
      upvotedByUids: [],
      citizenRating: 5,
      citizenFeedback: 'Cleared within 6 hours by SMC tree squad!',
      auditTimeline: [
        {
          eventId: 'EVT-801',
          actorUid: 'citizen-deepak',
          actorName: 'Deepak Shenoy',
          actorRole: 'CITIZEN',
          actionType: 'CREATED',
          timestampEpoch: nowEpoch - 40 * hr,
          notes: 'Branch hazard logged.',
        },
        {
          eventId: 'EVT-802',
          actorUid: 'citizen-deepak',
          actorName: 'Deepak Shenoy',
          actorRole: 'CITIZEN',
          actionType: 'CITIZEN_VERIFIED',
          timestampEpoch: nowEpoch - 32 * hr,
          notes: 'Citizen confirmed fix (5/5★).',
        },
      ],
    },
  ];
}

export function createSeedBroadcasts(nowEpoch: number = Date.now()): CivicBroadcast[] {
  const hr = 3600 * 1000;
  return [
    {
      broadcastId: 'BRC-TUNGA-2026-01',
      agencyId: 'DISASTER_CELL',
      targetWards: [25, 27, 28, 29, 34],
      severity: 'warning',
      titleEn: 'Gajanur Dam Outflow Advisory: 28,500 Cusecs',
      titleKn: 'ಗಾಜನೂರು ಜಲಾಶಯ ಹೊರಹರಿವು ಎಚ್ಚರಿಕೆ: 28,500 ಕ್ಯೂಸೆಕ್ಸ್',
      titleHi: 'गाजनूर बांध बहिर्वाह सलाह: 28,500 क्यूसेक',
      bodyEn:
        'Tunga River water level rising near Kote, Mandli, Hosamane & Urgadur banks. Avoid riverfront steps tonight; DC Monsoon Squad on standby (1077).',
      bodyKn:
        'ಕೋಟೆ, ಮಂಡ್ಲಿ, ಹೊಸಮನೆ ಮತ್ತು ಉರ್ಗದೂರು ತಗ್ಗು ಪ್ರದೇಶಗಳಲ್ಲಿ ತುಂಗಾ ನದಿ ನೀರಿನ ಮಟ್ಟ ಏರಿಕೆಯಾಗಿದೆ. ನದಿ ತೀರದಿಂದ ದೂರವಿರಿ; ತುರ್ತು ಸಹಾಯಕ್ಕೆ 1077 ಕರೆ ಮಾಡಿ.',
      bodyHi:
        'कोटे, मंडली, होसामने और उरगादूर में तुंगा नदी का जलस्तर बढ़ रहा है। नदी किनारे जाने से बचें; आपात सहायता हेतु 1077 पर कॉल करें।',
      issuedAtEpoch: nowEpoch - 3 * hr,
      expiresAtEpoch: nowEpoch + 21 * hr,
    },
    {
      broadcastId: 'BRC-KUWSDB-2026-02',
      agencyId: 'KUWSDB',
      targetWards: [7, 12, 13, 14],
      severity: 'info',
      titleEn: 'Krishnarajendra WTP Scheduled Valve Maintenance',
      titleKn: 'ಕೃಷ್ಣರಾಜೇಂದ್ರ ಜಲ ಶುದ್ಧೀಕರಣ ಘಟಕ ವಾಲ್ವ್ ನಿರ್ವಹಣೆ',
      titleHi: 'कृष्णराजेंद्र जल संयंत्र वाल्व रखरखाव सूचना',
      bodyEn:
        'Tunga drinking water supply for Vidyanagar (Ward 12) & Vinoba Nagar (Ward 7) will run 6:00 AM–8:30 AM tomorrow with full pressure.',
      bodyKn:
        'ವಿದ್ಯಾನಗರ (ವಾರ್ಡ್ 12) ಮತ್ತು ವಿನೋಬಾ ನಗರ (ವಾರ್ಡ್ 7) ವ್ಯಾಪ್ತಿಗೆ ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6:00 ರಿಂದ 8:30 ರವರೆಗೆ ಪೂರ್ಣ ಒತ್ತಡದಲ್ಲಿ ತುಂಗಾ ನೀರು ಪೂರೈಕೆಯಾಗಲಿದೆ.',
      bodyHi:
        'विद्यानगर (वार्ड 12) और विनोबा नगर (वार्ड 7) में कल सुबह 6:00 से 8:30 बजे तक पूर्ण दबाव के साथ तुंगा पेयजल आपूर्ति होगी।',
      issuedAtEpoch: nowEpoch - 5 * hr,
      expiresAtEpoch: nowEpoch + 19 * hr,
    },
    {
      broadcastId: 'BRC-SSCL-2026-03',
      agencyId: 'SSCL',
      targetWards: [],
      severity: 'info',
      titleEn: 'SSCL Smart Bus & Gandhi Bazaar Parking Update',
      titleKn: 'SSCL ಸ್ಮಾರ್ಟ್ ಬಸ್ ಮತ್ತು ಗಾಂಧಿ ಬಜಾರ್ ಪಾರ್ಕಿಂಗ್ ಮಾಹಿತಿ',
      titleHi: 'SSCL स्मार्ट बस व गांधी बाजार पार्किंग अपडेट',
      bodyEn:
        'ICCC Nehru Road live CCTV analytics active at Gopi Circle, Amir Ahmed Circle & Gandhi Bazaar Smart Market.',
      bodyKn:
        'ಗೋಪಿ ವೃತ್ತ, ಅಮೀರ್ ಅಹ್ಮದ್ ವೃತ್ತ ಮತ್ತು ಗಾಂಧಿ ಬಜಾರ್ ಸ್ಮಾರ್ಟ್ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ನೆಹರು ರಸ್ತೆ ಐಸಿಸಿಸಿ ಸಿಸಿಟಿವಿ ನಿಗಾ ಸಕ್ರಿಯವಾಗಿದೆ.',
      bodyHi:
        'गोपी सर्कल, अमीर अहमद सर्कल और गांधी बाजार स्मार्ट मार्केट में नेहरू रोड आईसीसीसी सीसीटीवी निगरानी सक्रिय है।',
      issuedAtEpoch: nowEpoch - 8 * hr,
      expiresAtEpoch: nowEpoch + 48 * hr,
    },
  ];
}
