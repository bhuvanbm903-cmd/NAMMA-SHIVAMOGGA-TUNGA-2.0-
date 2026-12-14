export type TungaAgencyId =
  | 'SMC_ENG'
  | 'SMC_SWM'
  | 'SMC_HORT'
  | 'SMC_TP_REV'
  | 'SSCL_ICCC'
  | 'MESCOM_CSD'
  | 'KUWSDB_TUNGA'
  | 'SUDA'
  | 'SMG_TRAFFIC'
  | 'DC_DISASTER';

export type TungaUrgencyTier =
  | 'P0_LIFE_SAFETY'
  | 'P1_HIGH'
  | 'P2_NORMAL'
  | 'P3_MAINTENANCE';

export interface TungaAgencySpec {
  id: TungaAgencyId;
  nameEn: string;
  nameKn: string;
  helpline: string;
  defaultSlaHours: number;
  monsoonSensitive: boolean;
}

export interface TungaWardSeed {
  wardId: string; // '1'..'35' or 'SUDA-EXT-1'
  wardNumber: number;
  nameEn: string;
  nameKn: string;
  smcZone: 'NORTH' | 'SOUTH' | 'CENTRAL' | 'EAST';
  mescomSubdivision: 'CSD-1 Durgigudi' | 'CSD-2 Vidyanagar' | 'CSD-3 Mandli-Gopala';
  waterZone: string;
  trafficPoliceJurisdiction: 'EAST_PS' | 'WEST_PS';
  centroidLat: number;
  centroidLng: number;
  polygon: [number, number][]; // [lng, lat]
  waterSchedule: { days: string; window: string; source: string };
  nodalOfficerName: string;
  resolutionPct: number;
}

export const SHIVAMOGGA_GEOFENCE = {
  minLat: 13.85,
  maxLat: 14.0,
  minLng: 75.5,
  maxLng: 75.65,
} as const;

export const TUNGA_AGENCIES: Record<TungaAgencyId, TungaAgencySpec> = {
  SMC_ENG: {
    id: 'SMC_ENG',
    nameEn: 'Shivamogga City Corporation — Engineering',
    nameKn: 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ — ಇಂಜಿನಿಯರಿಂಗ್',
    helpline: '08182-222525',
    defaultSlaHours: 72,
    monsoonSensitive: false,
  },
  SMC_SWM: {
    id: 'SMC_SWM',
    nameEn: 'SMC — Health & Solid Waste Management',
    nameKn: 'ಪಾಲಿಕೆ — ಆರೋಗ್ಯ ಮತ್ತು ಘನತ್ಯಾಜ್ಯ ನಿರ್ವಹಣೆ',
    helpline: '08182-222526',
    defaultSlaHours: 24,
    monsoonSensitive: false,
  },
  SMC_HORT: {
    id: 'SMC_HORT',
    nameEn: 'SMC — Horticulture & Parks',
    nameKn: 'ಪಾಲಿಕೆ — ತೋಟಗಾರಿಕೆ ಮತ್ತು ಉದ್ಯಾನವನಗಳು',
    helpline: '08182-222527',
    defaultSlaHours: 48,
    monsoonSensitive: true,
  },
  SMC_TP_REV: {
    id: 'SMC_TP_REV',
    nameEn: 'SMC — Town Planning & Revenue',
    nameKn: 'ಪಾಲಿಕೆ — ನಗರ ಯೋಜನೆ ಮತ್ತು ಕಂದಾಯ',
    helpline: '08182-222528',
    defaultSlaHours: 72,
    monsoonSensitive: false,
  },
  SSCL_ICCC: {
    id: 'SSCL_ICCC',
    nameEn: 'Shivamogga Smart City Ltd. (Nehru Rd ICCC HQ)',
    nameKn: 'ಶಿವಮೊಗ್ಗ ಸ್ಮಾರ್ಟ್ ಸಿಟಿ ಲಿಮಿಟೆಡ್ (ನೆಹರು ರಸ್ತೆ ICCC)',
    helpline: '08182-279990',
    defaultSlaHours: 24,
    monsoonSensitive: false,
  },
  MESCOM_CSD: {
    id: 'MESCOM_CSD',
    nameEn: 'MESCOM Shivamogga Circle (CSD)',
    nameKn: 'ಮೆಸ್ಕಾಂ ಶಿವಮೊಗ್ಗ ವೃತ್ತ (CSD)',
    helpline: '1912',
    defaultSlaHours: 12,
    monsoonSensitive: true,
  },
  KUWSDB_TUNGA: {
    id: 'KUWSDB_TUNGA',
    nameEn: 'KUWS&DB & SMC Water Wing (Tunga)',
    nameKn: 'ನೀರು ಸರಬರಾಜು ಮಂಡಳಿ ಮತ್ತು ತುಂಗಾ ಜಲ ವಿಭಾಗ',
    helpline: '08182-255411',
    defaultSlaHours: 6,
    monsoonSensitive: true,
  },
  SUDA: {
    id: 'SUDA',
    nameEn: 'Shivamogga–Bhadravathi Urban Dev. Authority (SUDA)',
    nameKn: 'ಶಿವಮೊಗ್ಗ–ಭದ್ರಾವತಿ ನಗರಾಭಿವೃದ್ಧಿ ಪ್ರಾಧಿಕಾರ (SUDA)',
    helpline: '08182-240142',
    defaultSlaHours: 72,
    monsoonSensitive: false,
  },
  SMG_TRAFFIC: {
    id: 'SMG_TRAFFIC',
    nameEn: 'Shivamogga Traffic Police (East/West) & City Bus',
    nameKn: 'ಶಿವಮೊಗ್ಗ ಸಂಚಾರ ಪೊಲೀಸ್ ಮತ್ತು ಸಿಟಿ ಬಸ್',
    helpline: '112',
    defaultSlaHours: 24,
    monsoonSensitive: false,
  },
  DC_DISASTER: {
    id: 'DC_DISASTER',
    nameEn: 'District Monsoon & Flood Control Cell (DC Office)',
    nameKn: 'ಜಿಲ್ಲಾ ಮುಂಗಾರು ಮತ್ತು ಪ್ರವಾಹ ನಿಯಂತ್ರಣ ಕೋಶ',
    helpline: '1077',
    defaultSlaHours: 1,
    monsoonSensitive: true,
  },
};

function makePolygon(lat: number, lng: number, dLat = 0.005, dLng = 0.006): [number, number][] {
  return [
    [+(lng - dLng).toFixed(5), +(lat - dLat).toFixed(5)],
    [+(lng + dLng).toFixed(5), +(lat - dLat).toFixed(5)],
    [+(lng + dLng).toFixed(5), +(lat + dLat).toFixed(5)],
    [+(lng - dLng).toFixed(5), +(lat + dLat).toFixed(5)],
    [+(lng - dLng).toFixed(5), +(lat - dLat).toFixed(5)],
  ];
}

const RAW_35_WARDS: [number, string, string, number, number, 'NORTH' | 'SOUTH' | 'CENTRAL' | 'EAST', 'EAST_PS' | 'WEST_PS'][] = [
  [1, 'Navule', 'ನವುಲೆ', 13.9675, 75.5655, 'NORTH', 'WEST_PS'],
  [2, 'Bommanakatte', 'ಬೊಮ್ಮನಕಟ್ಟೆ', 13.9632, 75.5815, 'NORTH', 'EAST_PS'],
  [3, 'Kashipura', 'ಕಾಶೀಪುರ', 13.9565, 75.5475, 'NORTH', 'WEST_PS'],
  [4, 'Sominkoppa', 'ಸೋಮಿನಕೊಪ್ಪ', 13.9605, 75.5295, 'NORTH', 'WEST_PS'],
  [5, 'Gadikoppa', 'ಗಾಡಿಕೊಪ್ಪ', 13.9540, 75.5205, 'NORTH', 'WEST_PS'],
  [6, 'Alkola', 'ಆಲ್ಕೊಳ', 13.9475, 75.5415, 'NORTH', 'WEST_PS'],
  [7, 'Vinoba Nagar', 'ವಿನೋಬಾ ನಗರ', 13.9472, 75.5565, 'NORTH', 'WEST_PS'],
  [8, 'Gopala', 'ಗೋಪಾಳ', 13.9390, 75.5440, 'CENTRAL', 'WEST_PS'],
  [9, 'Kuvempu Nagar', 'ಕುವೆಂಪು ನಗರ', 13.9465, 75.5735, 'NORTH', 'EAST_PS'],
  [10, 'Savalanga Road', 'ಸವಳಂಗ ರಸ್ತೆ', 13.9410, 75.5655, 'CENTRAL', 'WEST_PS'],
  [11, 'Jayanagar', 'ಜಯನಗರ', 13.9380, 75.5570, 'CENTRAL', 'WEST_PS'],
  [12, 'Vidyanagar', 'ವಿದ್ಯಾನಗರ', 13.9365, 75.5810, 'EAST', 'EAST_PS'],
  [13, 'Basavanagudi', 'ಬಸವನಗುಡಿ', 13.9345, 75.5685, 'CENTRAL', 'EAST_PS'],
  [14, 'Durgigudi', 'ದುರ್ಗಿಗುಡಿ', 13.9318, 75.5635, 'CENTRAL', 'WEST_PS'],
  [15, 'Jail Road', 'ಜೈಲು ರಸ್ತೆ', 13.9332, 75.5572, 'CENTRAL', 'WEST_PS'],
  [16, 'Tilak Nagar', 'ತಿಲಕ್ ನಗರ', 13.9295, 75.5598, 'CENTRAL', 'WEST_PS'],
  [17, 'Gopi Circle & B.H. Road', 'ಗೋಪಿ ವೃತ್ತ ಮತ್ತು ಬಿ.ಎಚ್. ರಸ್ತೆ', 13.9288, 75.5681, 'CENTRAL', 'EAST_PS'],
  [18, 'Nehru Road & Amir Ahmed Circle', 'ನೆಹರು ರಸ್ತೆ ಮತ್ತು ಅಮೀರ್ ಅಹ್ಮದ್ ವೃತ್ತ', 13.9265, 75.5715, 'CENTRAL', 'EAST_PS'],
  [19, 'Gandhi Bazaar', 'ಗಾಂಧಿ ಬಜಾರ್', 13.9235, 75.5745, 'CENTRAL', 'EAST_PS'],
  [20, 'Lashkar Mohalla', 'ಲಷ್ಕರ್ ಮೊಹಲ್ಲಾ', 13.9222, 75.5680, 'SOUTH', 'EAST_PS'],
  [21, 'Mission Compound', 'ಮಿಷನ್ ಕಾಂಪೌಂಡ್', 13.9260, 75.5615, 'CENTRAL', 'WEST_PS'],
  [22, 'Rajarajeshwari Nagar', 'ರಾಜರಾಜೇಶ್ವರಿ ನಗರ', 13.9302, 75.5495, 'CENTRAL', 'WEST_PS'],
  [23, 'RML Nagar', 'ಆರ್.ಎಂ.ಎಲ್. ನಗರ', 13.9245, 75.5510, 'SOUTH', 'WEST_PS'],
  [24, 'Millaghatta', 'ಮಿಲ್ಲಘಟ್ಟ', 13.9188, 75.5555, 'SOUTH', 'WEST_PS'],
  [25, 'Kote', 'ಕೋಟೆ', 13.9175, 75.5735, 'SOUTH', 'EAST_PS'],
  [26, 'Shivappa Nayaka Nagar', 'ಶಿವಪ್ಪ ನಾಯಕ ನಗರ', 13.9205, 75.5795, 'EAST', 'EAST_PS'],
  [27, 'Hosamane', 'ಹೊಸಮನೆ', 13.9135, 75.5685, 'SOUTH', 'EAST_PS'],
  [28, 'Mandli', 'ಮಂಡ್ಲಿ', 13.9085, 75.5610, 'SOUTH', 'WEST_PS'],
  [29, 'Urgadur', 'ಉರ್ಗದೂರು', 13.8965, 75.5520, 'SOUTH', 'WEST_PS'],
  [30, 'Ragigudda', 'ರಾಗಿಗುಡ್ಡ', 13.9412, 75.5885, 'EAST', 'EAST_PS'],
  [31, 'Ravindra Nagar', 'ರವೀಂದ್ರ ನಗರ', 13.9308, 75.5865, 'EAST', 'EAST_PS'],
  [32, 'Sharavathi Nagar', 'ಶರಾವತಿ ನಗರ', 13.9248, 75.5920, 'EAST', 'EAST_PS'],
  [33, 'Vinayaka Nagar', 'ವಿನಾಯಕ ನಗರ', 13.9165, 75.5870, 'EAST', 'EAST_PS'],
  [34, 'Seegehatti', 'ಸೀಗೆಹಟ್ಟಿ', 13.9110, 75.5795, 'EAST', 'EAST_PS'],
  [35, 'Harige & Malleshwara Nagar', 'ಹರಿಗೆ ಮತ್ತು ಮಲ್ಲೇಶ್ವರ ನಗರ', 13.9025, 75.5955, 'EAST', 'EAST_PS'],
];

export const TUNGA_35_WARDS: TungaWardSeed[] = [
  ...RAW_35_WARDS.map(([num, nameEn, nameKn, lat, lng, smcZone, trafficPs]) => ({
    wardId: String(num),
    wardNumber: num,
    nameEn,
    nameKn,
    smcZone,
    mescomSubdivision:
      smcZone === 'NORTH'
        ? ('CSD-2 Vidyanagar' as const)
        : smcZone === 'SOUTH'
          ? ('CSD-3 Mandli-Gopala' as const)
          : ('CSD-1 Durgigudi' as const),
    waterZone: num >= 25 ? 'Krishnarajendra WTP Zone-S' : 'Tunga Main Distribution Zone',
    trafficPoliceJurisdiction: trafficPs,
    centroidLat: lat,
    centroidLng: lng,
    polygon: makePolygon(lat, lng),
    waterSchedule: {
      days: num % 2 === 0 ? 'Daily Morning' : 'Mon / Wed / Fri',
      window: '06:00 AM - 08:30 AM IST',
      source: 'Krishnarajendra WTP (Mandli) - Tunga River',
    },
    nodalOfficerName: `Er. Ward-${num} JE`,
    resolutionPct: 78 + (num % 18),
  })),
  {
    wardId: 'SUDA-EXT-1',
    wardNumber: 101,
    nameEn: 'SUDA Peripheral Layout Zone',
    nameKn: 'ಸೂಡಾ (SUDA) ಹೊರವಲಯ ಬಡಾವಣೆ ವಲಯ',
    smcZone: 'NORTH',
    mescomSubdivision: 'CSD-2 Vidyanagar',
    waterZone: 'SUDA Peripheral Borewell / Tunga Extension',
    trafficPoliceJurisdiction: 'WEST_PS',
    centroidLat: 13.982,
    centroidLng: 75.545,
    polygon: makePolygon(13.982, 75.545, 0.015, 0.04),
    waterSchedule: {
      days: 'Tue / Thu / Sat',
      window: '06:30 AM - 09:00 AM IST',
      source: 'SUDA Layout Water Network',
    },
    nodalOfficerName: 'SUDA Town Planning Officer',
    resolutionPct: 82,
  },
];
