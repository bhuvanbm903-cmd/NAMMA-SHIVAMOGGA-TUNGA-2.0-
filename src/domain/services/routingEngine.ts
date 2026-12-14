import type {
  AgencyId,
  DepartmentId,
  DuplicateMatch,
  GeoPoint,
  GrievanceTicket,
  IssueCategoryId,
  LocalizedText,
  RoutingResult,
  UrgencyTier,
  WardRegistry,
} from '../models/types';
import { haversineDistanceMeters, resolveWardForLocation } from './geo';

export interface CategorySpec {
  id: IssueCategoryId;
  agencyId: AgencyId;
  department: DepartmentId;
  defaultUrgency: UrgencyTier;
  slaHours: number;
  nodalRole: string;
  label: LocalizedText;
  keywords: string[];
}

export const ISSUE_CATEGORIES: CategorySpec[] = [
  {
    id: 'live_wire',
    agencyId: 'MESCOM',
    department: 'MESCOM_POWER',
    defaultUrgency: 'P0',
    slaHours: 2,
    nodalRole: 'MESCOM AE (Emergency 1912 Squad)',
    label: {
      en: 'Snapped / Live Overhead Wire',
      kn: 'ತುಂಡಾದ / ಜೀವಂತ ವಿದ್ಯುತ್ ತಂತಿ',
      hi: 'टूटा / जीवित बिजली तार',
    },
    keywords: [
      'wire',
      'live wire',
      'snapped wire',
      'broken wire',
      'electric shock',
      'spark',
      'electrocution',
      'ತಂತಿ',
      'ವಿದ್ಯುತ್',
      'ಶಾಕ್',
      'तार',
      'करंट',
    ],
  },
  {
    id: 'transformer_fault',
    agencyId: 'MESCOM',
    department: 'MESCOM_POWER',
    defaultUrgency: 'P0',
    slaHours: 2,
    nodalRole: 'MESCOM Section Officer (CSD)',
    label: {
      en: 'Transformer Fault / Sparking',
      kn: 'ಟ್ರಾನ್ಸ್‌ಫಾರ್ಮರ್ ದೋಷ / ಕಿಡಿ',
      hi: 'ट्रांसफार्मर खराबी / चिंगारी',
    },
    keywords: [
      'transformer',
      'tc burst',
      'feeder',
      'short circuit',
      'ಟ್ರಾನ್ಸ್‌ಫಾರ್ಮರ್',
      'ट्रांसफार्मर',
    ],
  },
  {
    id: 'power_outage',
    agencyId: 'MESCOM',
    department: 'MESCOM_POWER',
    defaultUrgency: 'P1',
    slaHours: 6,
    nodalRole: 'MESCOM Junior Engineer',
    label: {
      en: 'Power Outage / Voltage Issue',
      kn: 'ವಿದ್ಯುತ್ ಕಡಿತ / ವೋಲ್ಟೇಜ್ ಸಮಸ್ಯೆ',
      hi: 'बिजली कटौती / वोल्टेज समस्या',
    },
    keywords: [
      'power outage',
      'no current',
      'blackout',
      'voltage',
      'mescom',
      'ಕರೆಂಟ್',
      'ವಿದ್ಯುತ್ ಕಡಿತ',
      'बिजली',
    ],
  },
  {
    id: 'tilted_pole',
    agencyId: 'MESCOM',
    department: 'MESCOM_POWER',
    defaultUrgency: 'P1',
    slaHours: 12,
    nodalRole: 'MESCOM Line Maintenance AE',
    label: {
      en: 'Tilted / Damaged Electric Pole',
      kn: 'ವಾಲಿದ / ಹಾನಿಗೊಳಗಾದ ವಿದ್ಯುತ್ ಕಂಬ',
      hi: 'झुका / क्षतिग्रस्त बिजली खंभा',
    },
    keywords: ['pole', 'electric pole', 'tilted', 'ಕಂಬ', 'खंभा'],
  },
  {
    id: 'flood_waterlogging',
    agencyId: 'DISASTER_CELL',
    department: 'DISASTER_MONSOON',
    defaultUrgency: 'P0',
    slaHours: 2,
    nodalRole: 'DC Disaster Cell Nodal Officer',
    label: {
      en: 'Tunga Flood / Severe Waterlogging',
      kn: 'ತುಂಗಾ ಪ್ರವಾಹ / ತೀವ್ರ ಜಲಾವೃತ',
      hi: 'तुंगा बाढ़ / गंभीर जलभराव',
    },
    keywords: [
      'flood',
      'waterlogging',
      'tunga',
      'gajanur',
      'inundation',
      'ಪ್ರವಾಹ',
      'ಜಲಾವೃತ',
      'बाढ़',
      'जलभराव',
    ],
  },
  {
    id: 'tunga_sewage',
    agencyId: 'KUWSDB',
    department: 'KUWSDB_WATER',
    defaultUrgency: 'P0',
    slaHours: 4,
    nodalRole: 'KUWS&DB Environmental AEE',
    label: {
      en: 'Raw Sewage Discharge into Tunga River',
      kn: 'ತುಂಗಾ ನದಿಗೆ ಕೊಳಚೆ ನೀರು ಸೇರ್ಪಡೆ',
      hi: 'तुंगा नदी में सीवेज रिसाव',
    },
    keywords: [
      'tunga river',
      'raw sewage',
      'sewage discharge',
      'river pollution',
      'ಕೊಳಚೆ',
      'ತುಂಗಾ ನದಿ',
    ],
  },
  {
    id: 'ugd_overflow',
    agencyId: 'KUWSDB',
    department: 'KUWSDB_WATER',
    defaultUrgency: 'P1',
    slaHours: 12,
    nodalRole: 'KUWS&DB UGD Junior Engineer',
    label: {
      en: 'UGD Manhole Overflow / Blockage',
      kn: 'ಒಳಚರಂಡಿ ಮ್ಯಾನ್‌ಹೋಲ್ ಉಕ್ಕಿ ಹರಿಯುವಿಕೆ',
      hi: 'भूमिगत नाली / मैनहोल ओवरफ्लो',
    },
    keywords: [
      'manhole',
      'ugd',
      'sewer',
      'sewage',
      'overflow',
      'drainage overflow',
      'ಮ್ಯಾನ್‌ಹೋಲ್',
      'ಒಳಚರಂಡಿ',
      'मैनहोल',
    ],
  },
  {
    id: 'water_leak',
    agencyId: 'KUWSDB',
    department: 'KUWSDB_WATER',
    defaultUrgency: 'P1',
    slaHours: 12,
    nodalRole: 'KUWS&DB Distribution AE (Mandli)',
    label: {
      en: 'Burst Drinking Water Main / Leak',
      kn: 'ಕುಡಿಯುವ ನೀರಿನ ಪೈಪ್ ಒಡೆದು ಸೋರಿಕೆ',
      hi: 'पेयजल मुख्य पाइप फटना / रिसाव',
    },
    keywords: [
      'water leak',
      'pipe burst',
      'drinking water',
      'kuwsdb',
      'mandli',
      'ನೀರು ಸೋರಿಕೆ',
      'ಪೈಪ್',
      'पानी रिसाव',
    ],
  },
  {
    id: 'water_supply_gap',
    agencyId: 'KUWSDB',
    department: 'KUWSDB_WATER',
    defaultUrgency: 'P2',
    slaHours: 24,
    nodalRole: 'SMC Water Wing Supervisor',
    label: {
      en: 'Tunga Water Supply Interruption',
      kn: 'ತುಂಗಾ ಕುಡಿಯುವ ನೀರು ಪೂರೈಕೆ ವ್ಯತ್ಯಯ',
      hi: 'तुंगा पेयजल आपूर्ति बाधा',
    },
    keywords: ['no water', 'water supply', 'low pressure', 'ನೀರು ಬಂದಿಲ್ಲ', 'पानी नहीं'],
  },
  {
    id: 'contaminated_water',
    agencyId: 'KUWSDB',
    department: 'KUWSDB_WATER',
    defaultUrgency: 'P1',
    slaHours: 8,
    nodalRole: 'Krishnarajendra WTP Quality Officer',
    label: {
      en: 'Contaminated / Turbid Tap Water',
      kn: 'ಕಲುಷಿತ / ಮಣ್ಣು ಮಿಶ್ರಿತ ಕುಡಿಯುವ ನೀರು',
      hi: 'दूषित / गंदा नल का पानी',
    },
    keywords: ['contaminated', 'dirty water', 'muddy water', 'turbid', 'ಕಲುಷಿತ ನೀರು'],
  },
  {
    id: 'fallen_tree',
    agencyId: 'SMC',
    department: 'SMC_HORTICULTURE',
    defaultUrgency: 'P1',
    slaHours: 8,
    nodalRole: 'SMC Horticulture Officer',
    label: {
      en: 'Fallen Tree / Dangerous Branch',
      kn: 'ಬಿದ್ದ ಮರ / ಅಪಾಯಕಾರಿ ಕೊಂಬೆ',
      hi: 'गिरा हुआ पेड़ / खतरनाक टहनी',
    },
    keywords: ['tree', 'fallen tree', 'branch', 'ಮರ', 'ಕೊಂಬೆ', 'पेड़'],
  },
  {
    id: 'garbage_missed',
    agencyId: 'SMC',
    department: 'SMC_SWM',
    defaultUrgency: 'P2',
    slaHours: 24,
    nodalRole: 'SMC Ward Health Inspector',
    label: {
      en: 'Garbage Auto-Tipper Missed Pickup',
      kn: 'ಕಸದ ಆಟೋ-ಟಿಪ್ಪರ್ ಬಾರದಿರುವುದು',
      hi: 'कचरा ऑटो-टिपर छूटना',
    },
    keywords: ['garbage', 'auto tipper', 'tipper', 'waste', 'ಕಸ', 'ಆಟೋ', 'कचरा'],
  },
  {
    id: 'black_spot_dumping',
    agencyId: 'SMC',
    department: 'SMC_SWM',
    defaultUrgency: 'P2',
    slaHours: 24,
    nodalRole: 'SMC SWM Sanitary Inspector',
    label: {
      en: 'Garbage Black-Spot Dumping',
      kn: 'ಕಸ ಸುರಿಯುವ ಬ್ಲ್ಯಾಕ್‌ಸ್ಪಾಟ್',
      hi: 'कचरा ब्लैक-स्पॉट डंपिंग',
    },
    keywords: ['dumping', 'black spot', 'trash pile', 'ಕಸದ ರಾಶಿ'],
  },
  {
    id: 'open_burning',
    agencyId: 'SMC',
    department: 'SMC_SWM',
    defaultUrgency: 'P1',
    slaHours: 12,
    nodalRole: 'SMC SWM Enforcement Officer',
    label: {
      en: 'Open Waste Burning',
      kn: 'ಬಹಿರಂಗ ಕಸ ಸುಡುವಿಕೆ',
      hi: 'खुले में कचरा जलाना',
    },
    keywords: ['burning', 'smoke', 'fire garbage', 'ಸುಡುವುದು'],
  },
  {
    id: 'stray_animals',
    agencyId: 'SMC',
    department: 'SMC_SWM',
    defaultUrgency: 'P2',
    slaHours: 24,
    nodalRole: 'SMC Veterinary Health Officer',
    label: {
      en: 'Stray Dogs / Cattle / Dead Animal',
      kn: 'ಬೀದಿ ನಾಯಿ / ಜಾನುವಾರು / ಸತ್ತ ಪ್ರಾಣಿ ತೆರವು',
      hi: 'आवारा कुत्ते / मवेशी / मृत पशु',
    },
    keywords: ['stray', 'dog', 'cattle', 'dead animal', 'ನಾಯಿ', 'ಜಾನುವಾರು'],
  },
  {
    id: 'smart_streetlight',
    agencyId: 'SSCL',
    department: 'SSCL_SMART_CITY',
    defaultUrgency: 'P2',
    slaHours: 24,
    nodalRole: 'SSCL Smart Lighting Engineer',
    label: {
      en: 'Smart LED Streetlight Outage',
      kn: 'ಸ್ಮಾರ್ಟ್ ಎಲ್‌ಇಡಿ ಬೀದಿ ದೀಪ ದೋಷ',
      hi: 'स्मार्ट एलईडी स्ट्रीटलाइट खराबी',
    },
    keywords: [
      'streetlight',
      'street light',
      'led light',
      'dark road',
      'lamp',
      'ಬೀದಿ ದೀಪ',
      'स्ट्रीटलाइट',
    ],
  },
  {
    id: 'iccc_cctv',
    agencyId: 'SSCL',
    department: 'SSCL_SMART_CITY',
    defaultUrgency: 'P2',
    slaHours: 36,
    nodalRole: 'SSCL ICCC Operations Lead (Nehru Rd)',
    label: {
      en: 'ICCC CCTV / Smart Pole Offline',
      kn: 'ಐಸಿಸಿಸಿ ಸಿಸಿಟಿವಿ / ಸ್ಮಾರ್ಟ್ ಪೋಲ್ ದೋಷ',
      hi: 'आईसीसीसी सीसीटीवी / स्मार्ट पोल ऑफलाइन',
    },
    keywords: ['cctv', 'iccc', 'smart pole', 'camera', 'ಸಿಸಿಟಿವಿ'],
  },
  {
    id: 'smart_market',
    agencyId: 'SSCL',
    department: 'SSCL_SMART_CITY',
    defaultUrgency: 'P2',
    slaHours: 36,
    nodalRole: 'SSCL Smart Market Facility Manager',
    label: {
      en: 'Smart Market / Smart Road Duct Issue',
      kn: 'ಸ್ಮಾರ್ಟ್ ಮಾರುಕಟ್ಟೆ / ಸ್ಮಾರ್ಟ್ ರಸ್ತೆ ಡಕ್ಟ್ ಸಮಸ್ಯೆ',
      hi: 'स्मार्ट मार्केट / स्मार्ट रोड डक्ट समस्या',
    },
    keywords: ['smart market', 'gandhi bazaar', 'shivappa nayaka', 'smart road', 'duct'],
  },
  {
    id: 'smart_bus_shelter',
    agencyId: 'SSCL',
    department: 'SSCL_SMART_CITY',
    defaultUrgency: 'P3',
    slaHours: 48,
    nodalRole: 'SSCL Urban Mobility Engineer',
    label: {
      en: 'Smart Bus Shelter / E-Mobility Fault',
      kn: 'ಸ್ಮಾರ್ಟ್ ಬಸ್ ತಂಗುದಾಣ / ಇ-ಮೊಬಿಲಿಟಿ ದೋಷ',
      hi: 'स्मार्ट बस शेल्टर / ई-मोबिलिटी खराबी',
    },
    keywords: ['smart shelter', 'e-mobility', 'ev charging', 'kiosk'],
  },
  {
    id: 'pothole',
    agencyId: 'SMC',
    department: 'SMC_ENGINEERING',
    defaultUrgency: 'P2',
    slaHours: 72,
    nodalRole: 'SMC Ward Junior Engineer',
    label: {
      en: 'Pothole / Road Crater',
      kn: 'ರಸ್ತೆ ಗುಂಡಿ / ಹೊಂಡ',
      hi: 'सड़क गड्ढा',
    },
    keywords: ['pothole', 'crater', 'road hole', 'ಗುಂಡಿ', 'ರಸ್ತೆ ಗುಂಡಿ', 'गड्ढा'],
  },
  {
    id: 'road_damage',
    agencyId: 'SMC',
    department: 'SMC_ENGINEERING',
    defaultUrgency: 'P2',
    slaHours: 72,
    nodalRole: 'SMC Ward Assistant Engineer',
    label: {
      en: 'Road Resurfacing / Cave-in',
      kn: 'ರಸ್ತೆ ಹಾನಿ / ಡಾಂಬರೀಕರಣ ಅಗತ್ಯ',
      hi: 'सड़क क्षति / मरम्मत',
    },
    keywords: ['road damage', 'resurface', 'asphalt', 'cave in', 'ರಸ್ತೆ ಹಾನಿ'],
  },
  {
    id: 'footpath_damage',
    agencyId: 'SMC',
    department: 'SMC_ENGINEERING',
    defaultUrgency: 'P3',
    slaHours: 72,
    nodalRole: 'SMC Ward Junior Engineer',
    label: {
      en: 'Damaged Footpath / Missing Slab',
      kn: 'ಹಾನಿಗೊಳಗಾದ ಪಾದಚಾರಿ ಮಾರ್ಗ / ಸ್ಲ್ಯಾಬ್',
      hi: 'क्षतिग्रस्त फुटपाथ / स्लैब',
    },
    keywords: ['footpath', 'sidewalk', 'slab', 'ಪಾದಚಾರಿ', 'फुटपाथ'],
  },
  {
    id: 'swd_drain',
    agencyId: 'SMC',
    department: 'SMC_ENGINEERING',
    defaultUrgency: 'P2',
    slaHours: 48,
    nodalRole: 'SMC Storm Water Drain AE',
    label: {
      en: 'Storm Water Drain / Raja Kaluve Block',
      kn: 'ಮಳೆನೀರು ಚರಂಡಿ / ರಾಜಕಾಲುವೆ ತಡೆ',
      hi: 'स्टॉर्म वॉटर ड्रेन / नाला अवरोध',
    },
    keywords: ['storm water', 'raja kaluve', 'culvert', 'drain', 'ಚರಂಡಿ', 'ರಾಜಕಾಲುವೆ', 'नाला'],
  },
  {
    id: 'park_upkeep',
    agencyId: 'SMC',
    department: 'SMC_HORTICULTURE',
    defaultUrgency: 'P3',
    slaHours: 72,
    nodalRole: 'SMC Park & Riverfront Supervisor',
    label: {
      en: 'Park / Tunga Riverfront Upkeep',
      kn: 'ಉದ್ಯಾನವನ / ತುಂಗಾ ನದಿ ತೀರ ನಿರ್ವಹಣೆ',
      hi: 'पार्क / तुंगा रिवरफ्रंट रखरखाव',
    },
    keywords: ['park', 'riverfront', 'bench', 'garden', 'ಉದ್ಯಾನ', 'पार्क'],
  },
  {
    id: 'encroachment',
    agencyId: 'SMC',
    department: 'SMC_REVENUE',
    defaultUrgency: 'P3',
    slaHours: 72,
    nodalRole: 'SMC Town Planning & Revenue Inspector',
    label: {
      en: 'Footpath Encroachment / Illegal Construction',
      kn: 'ಪಾದಚಾರಿ ಮಾರ್ಗ ಒತ್ತುವರಿ / ಅನಧಿಕೃತ ನಿರ್ಮಾಣ',
      hi: 'फुटपाथ अतिक्रमण / अवैध निर्माण',
    },
    keywords: ['encroachment', 'unauthorized', 'illegal construction', 'ಒತ್ತುವರಿ', 'अतिक्रमण'],
  },
  {
    id: 'suda_layout_issue',
    agencyId: 'SUDA',
    department: 'SUDA_PLANNING',
    defaultUrgency: 'P3',
    slaHours: 72,
    nodalRole: 'SUDA Town Planning Officer',
    label: {
      en: 'SUDA Outer Layout / Park Site Issue',
      kn: 'ಸೂಡಾ (SUDA) ಬಡಾವಣೆ / ಉದ್ಯಾನ ಒತ್ತುವರಿ',
      hi: 'सूडा (SUDA) लेआउट / पार्क स्थल समस्या',
    },
    keywords: ['suda', 'layout', 'master plan', 'civic amenity', 'ಸೂಡಾ', 'ಬಡಾವಣೆ'],
  },
  {
    id: 'traffic_signal',
    agencyId: 'TRAFFIC_KSRTC',
    department: 'TRAFFIC_TRANSIT',
    defaultUrgency: 'P1',
    slaHours: 8,
    nodalRole: 'Shivamogga Traffic Inspector (East/West)',
    label: {
      en: 'Malfunctioning Traffic Signal',
      kn: 'ಕೆಟ್ಟಿರುವ ಟ್ರಾಫಿಕ್ ಸಿಗ್ನಲ್',
      hi: 'खराब ट्रैफिक सिग्नल',
    },
    keywords: ['traffic signal', 'signal', 'red light', 'junction', 'ಸಿಗ್ನಲ್', 'सिग्नल'],
  },
  {
    id: 'illegal_parking',
    agencyId: 'TRAFFIC_KSRTC',
    department: 'TRAFFIC_TRANSIT',
    defaultUrgency: 'P2',
    slaHours: 24,
    nodalRole: 'Traffic Enforcement Sub-Inspector',
    label: {
      en: 'Illegal Parking / Bottleneck',
      kn: 'ಅನಧಿಕೃತ ಪಾರ್ಕಿಂಗ್ / ಸಂಚಾರ ದಟ್ಟಣೆ',
      hi: 'अवैध पार्किंग / ट्रैफिक जाम',
    },
    keywords: ['parking', 'traffic jam', 'bottleneck', 'bh road', 'gopi circle', 'ಪಾರ್ಕಿಂಗ್'],
  },
  {
    id: 'bus_stop_damage',
    agencyId: 'TRAFFIC_KSRTC',
    department: 'TRAFFIC_TRANSIT',
    defaultUrgency: 'P3',
    slaHours: 72,
    nodalRole: 'KSRTC Shivamogga Depot Manager',
    label: {
      en: 'Bus Stop Damage / City Bus Issue',
      kn: 'ಬಸ್ ನಿಲ್ದಾಣ ಹಾನಿ / ಸಿಟಿ ಬಸ್ ದೂರು',
      hi: 'बस स्टॉप क्षति / सिटी बस शिकायत',
    },
    keywords: ['bus', 'ksrtc', 'bus stop', 'rash driving', 'ಬಸ್', 'बस'],
  },
];

export function getCategorySpec(categoryId: IssueCategoryId): CategorySpec {
  return (
    ISSUE_CATEGORIES.find((c) => c.id === categoryId) ??
    ISSUE_CATEGORIES.find((c) => c.id === 'pothole')!
  );
}

/**
 * Classifies free-text (English, Kannada, Hindi) into the exact Shivamogga Agency,
 * Department, Category, and Urgency tier.
 */
export function classifyGrievance(
  text: string,
  explicitCategory?: IssueCategoryId,
): { spec: CategorySpec; confidence: number } {
  if (explicitCategory) {
    return { spec: getCategorySpec(explicitCategory), confidence: 0.99 };
  }

  const normalized = text.toLowerCase().trim();
  if (!normalized) {
    return { spec: getCategorySpec('pothole'), confidence: 0.45 };
  }

  let bestSpec = getCategorySpec('pothole');
  let bestScore = 0;

  for (const spec of ISSUE_CATEGORIES) {
    let score = 0;
    for (const kw of spec.keywords) {
      if (normalized.includes(kw.toLowerCase())) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (spec.defaultUrgency === 'P0' && score > 0) {
      score += 2; // Prioritize life-safety matches
    }
    if (score > bestScore) {
      bestScore = score;
      bestSpec = spec;
    }
  }

  const confidence = bestScore > 0 ? Math.min(0.97, 0.62 + bestScore * 0.08) : 0.52;
  return { spec: bestSpec, confidence };
}

/**
 * Routes a civic report using GPS geofencing (Ward 1..35) + AI/Keyword classifier.
 */
export function routeGrievance(params: {
  text: string;
  explicitCategory?: IssueCategoryId;
  geoPoint: GeoPoint;
  wards: WardRegistry[];
}): RoutingResult {
  const ward = resolveWardForLocation(params.geoPoint, params.wards);
  const { spec, confidence } = classifyGrievance(params.text, params.explicitCategory);

  return {
    wardId: ward.wardId,
    agencyId: spec.agencyId,
    department: spec.department,
    category: spec.id,
    urgencyTier: spec.defaultUrgency,
    slaHours: spec.slaHours,
    assignedOfficerRole: `${spec.nodalRole} (Ward ${ward.wardId} - ${ward.nameEn})`,
    confidence,
    isLifeSafety: spec.defaultUrgency === 'P0',
  };
}

function tokenizeSemantic(text: string): Set<string> {
  const stopWords = new Set([
    'the',
    'a',
    'an',
    'near',
    'at',
    'on',
    'in',
    'is',
    'are',
    'and',
    'or',
    'road',
    'shivamogga',
    'ward',
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2 && !stopWords.has(t)),
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * 150-Meter Spatial + Semantic Duplicate Detector.
 * Returns active tickets within 150m that share the same category or high semantic overlap.
 */
export function detectSpatialSemanticDuplicates(params: {
  geoPoint: GeoPoint;
  category: IssueCategoryId;
  title: string;
  description: string;
  existingTickets: GrievanceTicket[];
  maxDistanceMeters?: number;
}): DuplicateMatch[] {
  const radius = params.maxDistanceMeters ?? 150;
  const inputTokens = tokenizeSemantic(`${params.title} ${params.description}`);
  const matches: DuplicateMatch[] = [];

  for (const ticket of params.existingTickets) {
    if (ticket.status === 'CITIZEN_VERIFIED') continue;
    const distance = haversineDistanceMeters(params.geoPoint, ticket.geoPoint);
    if (distance > radius) continue;

    const ticketTokens = tokenizeSemantic(`${ticket.title} ${ticket.description}`);
    const semanticScore = jaccardSimilarity(inputTokens, ticketTokens);
    const sameCategory = ticket.category === params.category;

    if (sameCategory || semanticScore >= 0.25) {
      matches.push({
        ticket,
        distanceMeters: Math.round(distance),
        semanticScore: sameCategory ? Math.max(semanticScore, 0.75) : semanticScore,
      });
    }
  }

  return matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
}
