import React, { useState } from 'react';

export const BeforeAfterSlider: React.FC<{
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
}> = ({
  beforeSrc,
  afterSrc,
  beforeLabel = 'BEFORE',
  afterLabel = 'AFTER',
}) => {
  const [splitPct, setSplitPct] = useState(50);

  return (
    <div style={{ width: '100%' }}>
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 205,
          borderRadius: 16,
          overflow: 'hidden',
          border: '0.5px solid var(--hairline)',
          userSelect: 'none',
          background: '#0f172a',
        }}
      >
        <img
          src={afterSrc}
          alt={afterLabel}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
        <img
          src={beforeSrc}
          alt={beforeLabel}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
          }}
        />

        {/* Vertical Divider Handle */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${splitPct}%`,
            width: 2,
            background: '#FFFFFF',
            boxShadow: '0 0 8px rgba(0,0,0,0.45)',
            transform: 'translateX(-1px)',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: 30,
              height: 30,
              borderRadius: '50%',
              background: '#FFFFFF',
              color: '#000',
              fontSize: 12,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 10px rgba(0,0,0,0.35)',
            }}
          >
            ⇄
          </div>
        </div>
      </div>

      <input
        type="range"
        min={5}
        max={95}
        value={splitPct}
        aria-label="Before and After comparison slider"
        onChange={(e) => setSplitPct(Number(e.target.value))}
        style={{
          width: '100%',
          marginTop: 8,
          accentColor: '#0D9488',
          cursor: 'ew-resize',
        }}
      />
    </div>
  );
};
