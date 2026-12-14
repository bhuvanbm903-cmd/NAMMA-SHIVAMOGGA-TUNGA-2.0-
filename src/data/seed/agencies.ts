import type { AgencyId, AgencyMetadata } from '@/domain/models/types';

export const SHIVAMOGGA_AGENCIES: Record<AgencyId, AgencyMetadata> = {
  SMC: {
    id: 'SMC',
    shortName: 'SMC',
    name: {
      en: 'Shivamogga City Corporation (SMC)',
      kn: 'ಶಿವಮೊಗ್ಗ ಮಹಾನಗರ ಪಾಲಿಕೆ (SMC)',
      hi: 'शिवमोग्गा नगर निगम (SMC)',
    },
    helpline: '08182-222525',
    portalUrl: 'https://shivamoggacity.mrc.gov.in',
    nodalOffice: {
      en: 'B.H. Road, Near Gopi Circle, Shivamogga 577201',
      kn: 'ಬಿ.ಎಚ್. ರಸ್ತೆ, ಗೋಪಿ ವೃತ್ತದ ಹತ್ತಿರ, ಶಿವಮೊಗ್ಗ 577201',
      hi: 'बी.एच. रोड, गोपी सर्कल के पास, शिवमोग्गा 577201',
    },
    accentColor: '#007AFF',
  },
  SSCL: {
    id: 'SSCL',
    shortName: 'SSCL',
    name: {
      en: 'Shivamogga Smart City Limited (SSCL)',
      kn: 'ಶಿವಮೊಗ್ಗ ಸ್ಮಾರ್ಟ್ ಸಿಟಿ ಲಿಮಿಟೆಡ್ (SSCL)',
      hi: 'शिवमोग्गा स्मार्ट सिटी लिमिटेड (SSCL)',
    },
    helpline: '08182-279990',
    portalUrl: 'https://shivamoggasmartcity.co.in',
    nodalOffice: {
      en: 'Nehru Road ICCC HQ, Shivamogga 577201',
      kn: 'ನೆಹರು ರಸ್ತೆ ಐಸಿಸಿಸಿ ಕೇಂದ್ರ ಕಚೇರಿ, ಶಿವಮೊಗ್ಗ 577201',
      hi: 'नेहरू रोड आईसीसीसी मुख्यालय, शिवमोग्गा 577201',
    },
    accentColor: '#5856D6',
  },
  MESCOM: {
    id: 'MESCOM',
    shortName: 'MESCOM',
    name: {
      en: 'MESCOM Shivamogga Circle',
      kn: 'ಮೆಸ್ಕಾಂ (MESCOM) ಶಿವಮೊಗ್ಗ ವೃತ್ತ',
      hi: 'मेसकॉम (MESCOM) शिवमोग्गा सर्कल',
    },
    helpline: '1912',
    portalUrl: 'https://mescom.karnataka.gov.in',
    nodalOffice: {
      en: 'Balraj Urs Road, MESCOM Circle Office, Shivamogga',
      kn: 'ಬಾಲರಾಜ್ ಅರಸ್ ರಸ್ತೆ, ಮೆಸ್ಕಾಂ ವೃತ್ತ ಕಚೇರಿ, ಶಿವಮೊಗ್ಗ',
      hi: 'बलराज अर्स रोड, मेसकॉम सर्कल कार्यालय, शिवमोग्गा',
    },
    accentColor: '#FF9500',
  },
  KUWSDB: {
    id: 'KUWSDB',
    shortName: 'KUWS&DB',
    name: {
      en: 'KUWS&DB & SMC Water Wing (Tunga)',
      kn: 'ಕರ್ನಾಟಕ ನಗರ ನೀರು ಸರಬರಾಜು ಮತ್ತು ಒಳಚರಂಡಿ ಮಂಡಳಿ (KUWS&DB)',
      hi: 'केयूडब्ल्यूएस एंड डीबी व एसएमसी जल प्रभाग (तुंगा)',
    },
    helpline: '08182-255411',
    nodalOffice: {
      en: 'Krishnarajendra WTP, Mandli, Shivamogga 577202',
      kn: 'ಕೃಷ್ಣರಾಜೇಂದ್ರ ಜಲ ಶುದ್ಧೀಕರಣ ಘಟಕ, ಮಂಡ್ಲಿ, ಶಿವಮೊಗ್ಗ',
      hi: 'कृष्णराजेंद्र जल शोधन संयंत्र, मंडली, शिवमोग्गा',
    },
    accentColor: '#0D9488',
  },
  SUDA: {
    id: 'SUDA',
    shortName: 'SUDA',
    name: {
      en: 'Shivamogga–Bhadravathi Urban Dev. Authority (SUDA)',
      kn: 'ಶಿವಮೊಗ್ಗ–ಭದ್ರಾವತಿ ನಗರಾಭಿವೃದ್ಧಿ ಪ್ರಾಧಿಕಾರ (SUDA)',
      hi: 'शिवमोग्गा-भद्रावती शहरी विकास प्राधिकरण (SUDA)',
    },
    helpline: '08182-240142',
    portalUrl: 'https://shivamogga.uda.gov.in',
    nodalOffice: {
      en: '100 Feet Road, Vinoba Nagar, Shivamogga 577204',
      kn: '100 ಅಡಿ ರಸ್ತೆ, ವಿನೋಬಾ ನಗರ, ಶಿವಮೊಗ್ಗ 577204',
      hi: '100 फीट रोड, विनोबा नगर, शिवमोग्गा 577204',
    },
    accentColor: '#34C759',
  },
  TRAFFIC_KSRTC: {
    id: 'TRAFFIC_KSRTC',
    shortName: 'Traffic / KSRTC',
    name: {
      en: 'Shivamogga Traffic Police & City Bus / KSRTC',
      kn: 'ಶಿವಮೊಗ್ಗ ಸಂಚಾರ ಪೊಲೀಸ್ ಮತ್ತು ಸಿಟಿ ಬಸ್ / KSRTC',
      hi: 'शिवमोग्गा ट्रैफिक पुलिस और सिटी बस / केएसआरटीसी',
    },
    helpline: '112',
    nodalOffice: {
      en: 'Traffic East & West PS, B.H. Road, Shivamogga',
      kn: 'ಸಂಚಾರ ಪೂರ್ವ ಮತ್ತು ಪಶ್ಚಿಮ ಠಾಣೆ, ಬಿ.ಎಚ್. ರಸ್ತೆ, ಶಿವಮೊಗ್ಗ',
      hi: 'ट्रैफिक पूर्व व पश्चिम थाना, बी.एच. रोड, शिवमोग्गा',
    },
    accentColor: '#0A84FF',
  },
  DISASTER_CELL: {
    id: 'DISASTER_CELL',
    shortName: 'DC Disaster Cell',
    name: {
      en: 'District Disaster & Monsoon Cell (DC Office)',
      kn: 'ಜಿಲ್ಲಾ ವಿಪತ್ತು ಮತ್ತು ಮುಂಗಾರು ನಿಯಂತ್ರಣ ಕೋಶ (DC ಕಚೇರಿ)',
      hi: 'जिला आपदा और मानसून प्रकोष्ठ (डीसी कार्यालय)',
    },
    helpline: '1077',
    nodalOffice: {
      en: 'Deputy Commissioner Complex, Balraj Urs Rd, Shivamogga',
      kn: 'ಜಿಲ್ಲಾಧಿಕಾರಿಗಳ ಕಚೇರಿ ಸಂಕೀರ್ಣ, ಬಾಲರಾಜ್ ಅರಸ್ ರಸ್ತೆ, ಶಿವಮೊಗ್ಗ',
      hi: 'उपायुक्त कार्यालय परिसर, बलराज अर्स रोड, शिवमोग्गा',
    },
    accentColor: '#FF3B30',
  },
};

export interface HelplineEntry {
  id: string;
  agencyId?: AgencyId;
  titleEn: string;
  titleKn: string;
  titleHi: string;
  number: string;
  badge: string;
}

export const CIVIC_HELPLINES: HelplineEntry[] = [
  {
    id: 'hl-smc',
    agencyId: 'SMC',
    titleEn: 'SMC Control Room (24×7)',
    titleKn: 'ಪಾಲಿಕೆ ನಿಯಂತ್ರಣ ಕೊಠಡಿ (SMC)',
    titleHi: 'एसएमसी नियंत्रण कक्ष (24×7)',
    number: '08182-222525',
    badge: 'SMC',
  },
  {
    id: 'hl-sscl',
    agencyId: 'SSCL',
    titleEn: 'SSCL ICCC Nehru Road HQ',
    titleKn: 'ಸ್ಮಾರ್ಟ್ ಸಿಟಿ ಐಸಿಸಿಸಿ (SSCL)',
    titleHi: 'स्मार्ट सिटी आईसीसीसी (SSCL)',
    number: '08182-279990',
    badge: 'ICCC',
  },
  {
    id: 'hl-mescom',
    agencyId: 'MESCOM',
    titleEn: 'MESCOM Power Emergency',
    titleKn: 'ಮೆಸ್ಕಾಂ ವಿದ್ಯುತ್ ತುರ್ತು ಸಹಾಯವಾಣಿ',
    titleHi: 'मेसकॉम बिजली आपातकालीन',
    number: '1912',
    badge: '1912',
  },
  {
    id: 'hl-kuwsdb',
    agencyId: 'KUWSDB',
    titleEn: 'KUWS&DB Tunga Water / UGD',
    titleKn: 'ತುಂಗಾ ನೀರು ಮತ್ತು ಒಳಚರಂಡಿ ಮಂಡಳಿ',
    titleHi: 'तुंगा जल एवं भूमिगत नाली बोर्ड',
    number: '08182-255411',
    badge: 'WATER',
  },
  {
    id: 'hl-suda',
    agencyId: 'SUDA',
    titleEn: 'SUDA Planning & Layout Desk',
    titleKn: 'ಸೂಡಾ (SUDA) ಬಡಾವಣೆ ಸಹಾಯವಾಣಿ',
    titleHi: 'सूडा (SUDA) लेआउट हेल्पडेस्क',
    number: '08182-240142',
    badge: 'SUDA',
  },
  {
    id: 'hl-traffic',
    agencyId: 'TRAFFIC_KSRTC',
    titleEn: 'Emergency / Traffic Police',
    titleKn: 'ತುರ್ತು / ಸಂಚಾರ ಪೊಲೀಸ್',
    titleHi: 'आपातकालीन / ट्रैफिक पुलिस',
    number: '112',
    badge: '112',
  },
  {
    id: 'hl-flood',
    agencyId: 'DISASTER_CELL',
    titleEn: 'DC Flood & Monsoon Control',
    titleKn: 'ಜಿಲ್ಲಾ ಪ್ರವಾಹ ಮತ್ತು ಮುಂಗಾರು ನಿಯಂತ್ರಣ',
    titleHi: 'जिला बाढ़ एवं मानसून नियंत्रण',
    number: '1077',
    badge: '1077',
  },
  {
    id: 'hl-women',
    titleEn: 'Women & Child Helpline',
    titleKn: 'ಮಹಿಳಾ ಮತ್ತು ಮಕ್ಕಳ ಸಹಾಯವಾಣಿ',
    titleHi: 'महिला एवं बाल हेल्पलाइन',
    number: '1098 / 181',
    badge: 'CARE',
  },
  {
    id: 'hl-fire',
    titleEn: 'Shivamogga Fire & Rescue',
    titleKn: 'ಶಿವಮೊಗ್ಗ ಅಗ್ನಿಶಾಮಕ ದಳ',
    titleHi: 'शिवमोग्गा अग्निशमन सेवा',
    number: '101',
    badge: '101',
  },
];
