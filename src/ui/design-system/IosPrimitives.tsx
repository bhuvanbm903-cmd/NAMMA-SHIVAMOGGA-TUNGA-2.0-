import React, { useRef, useState } from 'react';
import type { TicketStatus, UrgencyTier } from '@/domain/models/types';
import {
  SfBuildingIcon,
  SfChevronLeft,
  SfCivicHubIcon,
  SfHomeIcon,
  SfPinIcon,
  SfPlusCircleIcon,
  SfProfileIcon,
  SfTrackIcon,
} from './SfIcons';

export type HapticKind = 'selection' | 'impact' | 'success' | 'warning';

export function triggerHaptic(kind: HapticKind): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const patterns: Record<HapticKind, number | number[]> = {
        selection: 8,
        impact: 16,
        success: [12, 30, 18],
        warning: [22, 40, 22],
      };
      navigator.vibrate(patterns[kind]);
    }
  } catch {
    // Web Vibration unsupported in desktop browser; fail silently
  }
}

export const SquircleCard: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  onClick?: () => void;
  className?: string;
  testId?: string;
}> = ({ children, style, onClick, className, testId }) => (
  <div
    data-testid={testId}
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={
      onClick
        ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClick();
            }
          }
        : undefined
    }
    className={className}
    style={{
      background: 'var(--bg-card)',
      borderRadius: '18px',
      padding: '14px 16px',
      boxShadow: 'var(--card-shadow)',
      border: '0.5px solid var(--hairline)',
      cursor: onClick ? 'pointer' : 'default',
      transition: 'transform 0.25s var(--spring-ease)',
      ...style,
    }}
  >
    {children}
  </div>
);

export const InsetGroupedList: React.FC<{
  header?: string;
  footer?: string;
  children: React.ReactNode;
}> = ({ header, footer, children }) => (
  <div style={{ marginBottom: 18 }}>
    {header && (
      <div
        className="ios-caption"
        style={{
          color: 'var(--label-secondary)',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          padding: '0 16px 6px',
        }}
      >
        {header}
      </div>
    )}
    <div
      style={{
        background: 'var(--bg-card)',
        borderRadius: 16,
        overflow: 'hidden',
        border: '0.5px solid var(--hairline)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {children}
    </div>
    {footer && (
      <div
        className="ios-footnote"
        style={{
          color: 'var(--label-secondary)',
          padding: '6px 16px 0',
        }}
      >
        {footer}
      </div>
    )}
  </div>
);

export const InsetRow: React.FC<{
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
  showSeparator?: boolean;
}> = ({ leading, title, subtitle, trailing, onClick, showSeparator = true }) => (
  <div
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    style={{
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '12px 16px',
      cursor: onClick ? 'pointer' : 'default',
    }}
  >
    {leading && <div style={{ flexShrink: 0 }}>{leading}</div>}
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="ios-body" style={{ fontWeight: 500 }}>
        {title}
      </div>
      {subtitle && (
        <div
          className="ios-caption"
          style={{ color: 'var(--label-secondary)', marginTop: 2 }}
        >
          {subtitle}
        </div>
      )}
    </div>
    {trailing && <div style={{ flexShrink: 0 }}>{trailing}</div>}
    {showSeparator && (
      <div
        style={{
          position: 'absolute',
          left: 16,
          right: 0,
          bottom: 0,
          height: '0.5px',
          background: 'var(--separator)',
        }}
      />
    )}
  </div>
);

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
}) {
  return (
    <div
      role="tablist"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        gap: 2,
        padding: 3,
        borderRadius: 11,
        background: 'var(--bg-pill)',
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              triggerHaptic('selection');
              onChange(opt.value);
            }}
            className="ios-caption"
            style={{
              border: 'none',
              borderRadius: 9,
              padding: '7px 8px',
              fontWeight: active ? 600 : 500,
              background: active ? 'var(--bg-card)' : 'transparent',
              color: active ? 'var(--label-primary)' : 'var(--label-secondary)',
              boxShadow: active ? '0 1px 4px rgba(0,0,0,0.12)' : 'none',
              cursor: 'pointer',
              transition: 'all 0.28s var(--spring-ease)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export const IOSSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={() => {
      triggerHaptic('selection');
      onChange(!checked);
    }}
    style={{
      width: 50,
      height: 30,
      borderRadius: 999,
      border: 'none',
      padding: 2,
      background: checked ? 'var(--ios-green)' : 'var(--bg-pill)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: checked ? 'flex-end' : 'flex-start',
      cursor: 'pointer',
      transition: 'background 0.25s var(--spring-ease)',
    }}
  >
    <span
      style={{
        width: 26,
        height: 26,
        borderRadius: '50%',
        background: '#FFFFFF',
        boxShadow: '0 2px 6px rgba(0,0,0,0.22)',
      }}
    />
  </button>
);

export const StatusBadge: React.FC<{
  status: TicketStatus;
  label: string;
}> = ({ status, label }) => {
  const palette: Record<TicketStatus, { bg: string; fg: string }> = {
    SUBMITTED: { bg: 'rgba(142, 142, 147, 0.16)', fg: '#8E8E93' },
    ROUTED: { bg: 'rgba(88, 86, 214, 0.14)', fg: '#5856D6' },
    ASSIGNED: { bg: 'rgba(0, 122, 255, 0.14)', fg: '#007AFF' },
    IN_PROGRESS: { bg: 'rgba(255, 149, 0, 0.16)', fg: '#FF9500' },
    PROOF_SUBMITTED: { bg: 'rgba(13, 148, 136, 0.16)', fg: '#0D9488' },
    CITIZEN_VERIFIED: { bg: 'rgba(52, 199, 89, 0.16)', fg: '#34C759' },
    REOPENED: { bg: 'rgba(255, 59, 48, 0.16)', fg: '#FF3B30' },
    ESCALATED: { bg: 'rgba(255, 59, 48, 0.20)', fg: '#FF3B30' },
  };
  const { bg, fg } = palette[status];
  return (
    <span
      className="ios-footnote"
      style={{
        background: bg,
        color: fg,
        padding: '4px 9px',
        borderRadius: 999,
        fontWeight: 600,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
      }}
    >
      {label}
    </span>
  );
};

export const UrgencyPill: React.FC<{ tier: UrgencyTier; label: string }> = ({
  tier,
  label,
}) => {
  const colors: Record<UrgencyTier, string> = {
    P0: '#FF3B30',
    P1: '#FF9500',
    P2: '#007AFF',
    P3: '#0D9488',
  };
  return (
    <span
      className="ios-footnote"
      style={{
        background: colors[tier],
        color: '#FFFFFF',
        padding: '3px 8px',
        borderRadius: 999,
        fontWeight: 700,
      }}
    >
      {label}
    </span>
  );
};

export const ShimmerLoader: React.FC<{ height?: number; width?: string }> = ({
  height = 72,
  width = '100%',
}) => <div className="ios-shimmer" style={{ height, width }} />;

/**
 * Collapsible iOS Large Title Navigation Bar Scaffold.
 */
export const LargeTitleScaffold: React.FC<{
  title: string;
  subtitlePill?: React.ReactNode;
  trailingAction?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitlePill, trailingAction, children }) => {
  const [collapsed, setCollapsed] = useState(false);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    setCollapsed(top > 34);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
        position: 'relative',
      }}
    >
      {/* Inline Translucent Nav Header */}
      <div
        style={{
          height: 44,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 16px',
          position: 'relative',
          background: collapsed ? 'var(--bg-chrome)' : 'transparent',
          backdropFilter: collapsed ? 'blur(24px)' : 'none',
          WebkitBackdropFilter: collapsed ? 'blur(24px)' : 'none',
          borderBottom: collapsed ? '1px solid var(--hairline)' : '1px solid transparent',
          transition: 'all 0.25s var(--spring-ease)',
          flexShrink: 0,
          zIndex: 20,
        }}
      >
        <div
          className="ios-headline"
          style={{
            opacity: collapsed ? 1 : 0,
            transform: collapsed ? 'translateY(0)' : 'translateY(6px)',
            transition: 'all 0.25s var(--spring-ease)',
            textAlign: 'center',
          }}
        >
          {title}
        </div>
        {trailingAction && (
          <div style={{ position: 'absolute', right: 16 }}>{trailingAction}</div>
        )}
      </div>

      {/* Scrollable Body */}
      <div
        onScroll={handleScroll}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '0 16px 104px',
        }}
      >
        <div style={{ marginBottom: 14 }}>
          <h1 className="ios-large-title">{title}</h1>
          {subtitlePill && <div style={{ marginTop: 6 }}>{subtitlePill}</div>}
        </div>
        {children}
      </div>
    </div>
  );
};

export type AppTabId =
  | 'home'
  | 'report'
  | 'track'
  | 'civicHub'
  | 'profile'
  | 'queue'
  | 'map'
  | 'admin';

export const GlassTabBar: React.FC<{
  activeTab: AppTabId;
  onSelect: (tab: AppTabId) => void;
  labels: Partial<Record<AppTabId, string>>;
  visibleTabs?: AppTabId[];
  openComplaintsCount?: number;
}> = ({
  activeTab,
  onSelect,
  labels,
  visibleTabs = ['home', 'report', 'track', 'civicHub', 'profile'],
  openComplaintsCount = 0,
}) => {
  const iconMap: Record<AppTabId, (active: boolean) => React.ReactNode> = {
    home: (a) => <SfHomeIcon active={a} color={a ? '#007AFF' : 'var(--label-secondary)'} />,
    report: (a) => <SfPlusCircleIcon active={a} color={a ? '#007AFF' : 'var(--label-secondary)'} />,
    track: (a) => <SfTrackIcon active={a} color={a ? '#007AFF' : 'var(--label-secondary)'} />,
    civicHub: (a) => <SfCivicHubIcon active={a} color={a ? '#007AFF' : 'var(--label-secondary)'} />,
    profile: (a) => <SfProfileIcon active={a} color={a ? '#007AFF' : 'var(--label-secondary)'} />,
    queue: (a) => <SfTrackIcon active={a} color={a ? '#007AFF' : 'var(--label-secondary)'} />,
    map: (a) => <SfPinIcon size={22} color={a ? '#007AFF' : 'var(--label-secondary)'} />,
    admin: (a) => <SfBuildingIcon size={22} color={a ? '#007AFF' : 'var(--label-secondary)'} />,
  };
  const tabs = visibleTabs.map((id) => ({ id, icon: iconMap[id] }));

  return (
    <nav
      aria-label="Primary Tab Bar"
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: 12,
        height: 64,
        borderRadius: 26,
        background: 'var(--bg-chrome)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        border: '0.5px solid var(--hairline)',
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.14)',
        display: 'grid',
        gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
        alignItems: 'center',
        padding: '0 6px',
        zIndex: 40,
      }}
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            data-testid={`tab-${tab.id}`}
            onClick={() => {
              triggerHaptic('selection');
              onSelect(tab.id);
            }}
            style={{
              border: 'none',
              background: 'transparent',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              padding: '6px 2px',
              cursor: 'pointer',
              position: 'relative',
              color: active ? '#007AFF' : 'var(--label-secondary)',
            }}
          >
            {tab.icon(active)}
            {(tab.id === 'track' || tab.id === 'queue') && openComplaintsCount > 0 && (
              <span
                data-testid="track-tab-badge"
                style={{
                  position: 'absolute',
                  top: 3,
                  right: 16,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 999,
                  background: '#FF3B30',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 4px',
                }}
              >
                {openComplaintsCount}
              </span>
            )}
            <span
              style={{
                fontSize: 10,
                fontWeight: active ? 600 : 500,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '100%',
              }}
            >
              {labels[tab.id] ?? tab.id}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

/**
 * iOS Sheet Presentation (.medium() and .large() detents) with 36x5pt drag capsule.
 */
export const IOSSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  detent?: 'medium' | 'large';
  children: React.ReactNode;
}> = ({ open, onClose, title, detent = 'medium', children }) => {
  const dragStartY = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

  if (!open) return null;

  const maxHeight = detent === 'large' ? '88%' : '56%';

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.42)',
        zIndex: 60,
        display: 'flex',
        alignItems: 'flex-end',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => {
          dragStartY.current = e.clientY;
        }}
        onPointerMove={(e) => {
          if (dragStartY.current === null) return;
          const dy = Math.max(0, e.clientY - dragStartY.current);
          setDragOffset(dy);
        }}
        onPointerUp={() => {
          if (dragOffset > 90) onClose();
          dragStartY.current = null;
          setDragOffset(0);
        }}
        style={{
          width: '100%',
          maxHeight,
          background: 'var(--bg-grouped)',
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          padding: '10px 16px 24px',
          boxShadow: '0 -12px 40px rgba(0,0,0,0.28)',
          display: 'flex',
          flexDirection: 'column',
          transform: `translateY(${dragOffset}px)`,
          transition: dragOffset === 0 ? 'transform 0.35s var(--spring-ease)' : 'none',
        }}
      >
        {/* 36x5pt Drag Handle Capsule */}
        <div
          style={{
            width: 36,
            height: 5,
            borderRadius: 999,
            background: 'var(--label-tertiary)',
            margin: '0 auto 10px',
            flexShrink: 0,
          }}
        />
        {title && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
              flexShrink: 0,
            }}
          >
            <h3 className="ios-headline">{title}</h3>
            <button
              type="button"
              onClick={onClose}
              style={{
                border: 'none',
                background: 'var(--bg-pill)',
                color: 'var(--label-primary)',
                borderRadius: 999,
                width: 28,
                height: 28,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ✕
            </button>
          </div>
        )}
        <div style={{ overflowY: 'auto', flex: 1 }}>{children}</div>
      </div>
    </div>
  );
};

/**
 * Full Edge-Swipe Back Navigation Wrapper for iOS detail views.
 */
export const SwipeBackView: React.FC<{
  title: string;
  backLabel: string;
  onBack: () => void;
  children: React.ReactNode;
}> = ({ title, backLabel, onBack, children }) => {
  const startX = useRef<number | null>(null);
  const [swipeX, setSwipeX] = useState(0);

  return (
    <div
      data-testid="swipe-back-view"
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (e.clientX - rect.left <= 38) {
          startX.current = e.clientX;
        }
      }}
      onPointerMove={(e) => {
        if (startX.current === null) return;
        const dx = Math.max(0, e.clientX - startX.current);
        setSwipeX(dx);
      }}
      onPointerUp={() => {
        if (swipeX > 85) {
          triggerHaptic('selection');
          onBack();
        }
        startX.current = null;
        setSwipeX(0);
      }}
      style={{
        position: 'absolute',
        inset: 0,
        background: 'var(--bg-grouped)',
        zIndex: 50,
        display: 'flex',
        flexDirection: 'column',
        transform: `translateX(${swipeX}px)`,
        transition: swipeX === 0 ? 'transform 0.35s var(--spring-ease)' : 'none',
      }}
    >
      <header
        style={{
          height: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          background: 'var(--bg-chrome)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          borderBottom: '1px solid var(--hairline)',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          data-testid="swipe-back-button"
          onClick={() => {
            triggerHaptic('selection');
            onBack();
          }}
          style={{
            border: 'none',
            background: 'transparent',
            color: '#007AFF',
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            fontSize: 16,
            fontWeight: 500,
            cursor: 'pointer',
            padding: '4px 6px',
          }}
        >
          <SfChevronLeft size={20} color="#007AFF" />
          <span>{backLabel}</span>
        </button>
        <div
          className="ios-headline"
          style={{
            maxWidth: '58%',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {title}
        </div>
        <div style={{ width: 64 }} />
      </header>
      <div style={{ flex: 1, overflowY: 'auto', padding: '14px 16px 104px' }}>
        {children}
      </div>
    </div>
  );
};
