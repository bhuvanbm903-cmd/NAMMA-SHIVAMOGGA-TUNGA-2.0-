import React from 'react';

interface IconProps {
  active?: boolean;
  size?: number;
  color?: string;
}

export const SfHomeIcon: React.FC<IconProps> = ({
  active = false,
  size = 24,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M3.5 10.5L12 3.5L20.5 10.5V19.5C20.5 20.328 19.828 21 19 21H14.5V15.5C14.5 14.672 13.828 14 13 14H11C10.172 14 9.5 14.672 9.5 15.5V21H5C4.172 21 3.5 20.328 3.5 19.5V10.5Z"
      fill={active ? color : 'none'}
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SfPlusCircleIcon: React.FC<IconProps> = ({
  active = false,
  size = 24,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle
      cx="12"
      cy="12"
      r="9.25"
      fill={active ? color : 'none'}
      stroke={color}
      strokeWidth={2}
    />
    <path
      d="M12 8V16M8 12H16"
      stroke={active ? '#FFFFFF' : color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);

export const SfTrackIcon: React.FC<IconProps> = ({
  active = false,
  size = 24,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect
      x="4"
      y="4"
      width="16"
      height="16"
      rx="4.5"
      fill={active ? color : 'none'}
      stroke={color}
      strokeWidth={2}
    />
    <path
      d="M8.5 12.2L10.8 14.5L15.8 9.5"
      stroke={active ? '#FFFFFF' : color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SfCivicHubIcon: React.FC<IconProps> = ({
  active = false,
  size = 24,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M4 9L12 4L20 9M5.5 10.5V18.5M10 10.5V18.5M14 10.5V18.5M18.5 10.5V18.5M3.5 19.5H20.5"
      fill={active ? color : 'none'}
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SfProfileIcon: React.FC<IconProps> = ({
  active = false,
  size = 24,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle
      cx="12"
      cy="8.5"
      r="3.75"
      fill={active ? color : 'none'}
      stroke={color}
      strokeWidth={2}
    />
    <path
      d="M5 19.5C5.8 16.2 8.6 14.5 12 14.5C15.4 14.5 18.2 16.2 19 19.5"
      fill={active ? color : 'none'}
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);

export const SfChevronLeft: React.FC<{ size?: number; color?: string }> = ({
  size = 20,
  color = '#007AFF',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M15 5L8 12L15 19"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SfCameraIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 20,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M4 8.5C4 7.4 4.9 6.5 6 6.5H8.2L9.6 4.5H14.4L15.8 6.5H18C19.1 6.5 20 7.4 20 8.5V17.5C20 18.6 19.1 19.5 18 19.5H6C4.9 19.5 4 18.6 4 17.5V8.5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <circle cx="12" cy="13" r="3.2" stroke={color} strokeWidth={2} />
  </svg>
);

export const SfPhotoPlusIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="3.5" y="5" width="17" height="14" rx="3" stroke={color} strokeWidth={2} />
    <circle cx="8.5" cy="10" r="1.5" fill={color} />
    <path
      d="M4.5 17L9.5 12.5L13.5 16L16.5 13.5L19.5 17"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SfMicIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 20,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="9" y="3.5" width="6" height="11" rx="3" stroke={color} strokeWidth={2} />
    <path
      d="M6 11.5C6 14.8 8.7 17.5 12 17.5C15.3 17.5 18 14.8 18 11.5M12 17.5V20.5M9 20.5H15"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);

export const SfVideoIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="3.5" y="6.5" width="12.5" height="11" rx="2.5" stroke={color} strokeWidth={2} />
    <path
      d="M16 10.5L20.5 7.8V16.2L16 13.5V10.5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </svg>
);

export const SfPinIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M12 21C12 21 18.5 14.8 18.5 9.8C18.5 6.2 15.6 3.5 12 3.5C8.4 3.5 5.5 6.2 5.5 9.8C5.5 14.8 12 21 12 21Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <circle cx="12" cy="9.8" r="2.3" stroke={color} strokeWidth={2} />
  </svg>
);

export const SfTrashIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M4.5 7H19.5M9.5 4H14.5M6.5 7L7.5 19.5H16.5L17.5 7"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SfXMarkIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 14,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"
      stroke={color}
      strokeWidth={2.4}
      strokeLinecap="round"
    />
  </svg>
);

export const SfCheckCircleIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 44,
  color = '#34C759',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth={2} fill="rgba(52, 199, 89, 0.14)" />
    <path
      d="M8.5 12.2L11 14.7L15.8 9.6"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SfBuildingIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = '#007AFF',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M4 9.5L12 4.5L20 9.5M6 10.5V19M10 10.5V19M14 10.5V19M18 10.5V19M3.5 19.5H20.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SfDropIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = '#0D9488',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M12 3.5C12 3.5 6.5 10.2 6.5 14.5C6.5 17.8 9 20.5 12 20.5C15 20.5 17.5 17.8 17.5 14.5C17.5 10.2 12 3.5 12 3.5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </svg>
);

export const SfBoltIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = '#FF9500',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M13 3L5.5 13.5H12L11 21L18.5 10.5H12L13 3Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </svg>
);

export const SfTruckIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = '#34C759',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="3" y="6.5" width="11.5" height="9.5" rx="1.5" stroke={color} strokeWidth={2} />
    <path d="M14.5 9.5H18.5L21 12.5V16H14.5V9.5Z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    <circle cx="7" cy="17.5" r="2" stroke={color} strokeWidth={2} />
    <circle cx="17.5" cy="17.5" r="2" stroke={color} strokeWidth={2} />
  </svg>
);

export const SfPhoneIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 14,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M6.5 4.5H9.5L11 8.5L9 10C10.1 12.2 11.8 13.9 14 15L15.5 13L19.5 14.5V17.5C19.5 18.6 18.6 19.5 17.5 19.5C10.3 19.1 4.9 13.7 4.5 6.5C4.5 5.4 5.4 4.5 6.5 4.5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </svg>
);

export const SfSearchIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="11" cy="11" r="6.5" stroke={color} strokeWidth={2} />
    <path d="M16 16L20 20" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </svg>
);

export const SfWarningIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M12 4L20.5 19H3.5L12 4Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <path d="M12 10V13.5M12 16.5H12.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </svg>
);

export const SfWavesIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 18,
  color = '#FF9500',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M3.5 9.5C5.5 7.5 7.5 7.5 9.5 9.5C11.5 11.5 13.5 11.5 15.5 9.5C17.5 7.5 19.5 7.5 20.5 8.5M3.5 15.5C5.5 13.5 7.5 13.5 9.5 15.5C11.5 17.5 13.5 17.5 15.5 15.5C17.5 13.5 19.5 13.5 20.5 14.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);

export const SfShieldIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M12 3.5L19 6.5V12C19 16.2 15.9 19.3 12 20.5C8.1 19.3 5 16.2 5 12V6.5L12 3.5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </svg>
);

export const SfClockIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 15,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={2} />
    <path d="M12 7.5V12L15 14" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </svg>
);

export const SfLockIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 15,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" stroke={color} strokeWidth={2} />
    <path d="M8.5 10.5V7.5C8.5 5.6 10.1 4 12 4C13.9 4 15.5 5.6 15.5 7.5V10.5" stroke={color} strokeWidth={2} />
  </svg>
);

export const SfBookmarkIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M6.5 4.5H17.5V20L12 16.5L6.5 20V4.5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  </svg>
);

export const SfDownloadIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M12 4V14.5M12 14.5L8 10.5M12 14.5L16 10.5M5 19.5H19" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const SfPrinterIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M7 8V4.5H17V8M7 15.5H4.5V10.5C4.5 9.4 5.4 8.5 6.5 8.5H17.5C18.6 8.5 19.5 9.4 19.5 10.5V15.5H17" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    <rect x="7" y="13.5" width="10" height="6" rx="1" stroke={color} strokeWidth={2} />
  </svg>
);

export const SfMegaphoneIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = 'currentColor',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M4.5 13V9.5L18.5 5V17.5L4.5 13ZM8.5 14.5L10 19H12.5L11.2 15.2" stroke={color} strokeWidth={2} strokeLinejoin="round" />
  </svg>
);
