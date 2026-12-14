import React from 'react';
import type { GeoPoint, GrievanceTicket, WardRegistry } from '@/domain/models/types';
import { SHIVAMOGGA_BOUNDS } from '@/domain/services/geo';

function projectPoint(point: GeoPoint): { x: number; y: number } {
  const xPct =
    (point.lng - SHIVAMOGGA_BOUNDS.minLng) /
    (SHIVAMOGGA_BOUNDS.maxLng - SHIVAMOGGA_BOUNDS.minLng);
  const yPct =
    1 -
    (point.lat - SHIVAMOGGA_BOUNDS.minLat) /
      (SHIVAMOGGA_BOUNDS.maxLat - SHIVAMOGGA_BOUNDS.minLat);

  return {
    x: Math.max(18, Math.min(382, xPct * 400)),
    y: Math.max(18, Math.min(242, yPct * 260)),
  };
}

function unprojectPoint(x: number, y: number, width: number, height: number): GeoPoint {
  const xNorm = Math.max(0, Math.min(1, x / width));
  const yNorm = Math.max(0, Math.min(1, y / height));
  return {
    lat: +(
      SHIVAMOGGA_BOUNDS.maxLat -
      yNorm * (SHIVAMOGGA_BOUNDS.maxLat - SHIVAMOGGA_BOUNDS.minLat)
    ).toFixed(5),
    lng: +(
      SHIVAMOGGA_BOUNDS.minLng +
      xNorm * (SHIVAMOGGA_BOUNDS.maxLng - SHIVAMOGGA_BOUNDS.minLng)
    ).toFixed(5),
  };
}

export const ShivamoggaVectorMap: React.FC<{
  wards: WardRegistry[];
  tickets?: GrievanceTicket[];
  selectedPin?: GeoPoint;
  onSelectPin?: (point: GeoPoint) => void;
  onSelectTicket?: (ticket: GrievanceTicket) => void;
  showHeatmap?: boolean;
  height?: number;
}> = ({
  wards,
  tickets = [],
  selectedPin,
  onSelectPin,
  onSelectTicket,
  showHeatmap = false,
  height = 240,
}) => {
  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onSelectPin) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = unprojectPoint(
      e.clientX - rect.left,
      e.clientY - rect.top,
      rect.width,
      rect.height,
    );
    onSelectPin(pt);
  };

  const selectedProjected = selectedPin ? projectPoint(selectedPin) : null;

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 18,
        overflow: 'hidden',
        border: '0.5px solid var(--hairline)',
        background: 'var(--bg-card)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <svg
        viewBox="0 0 400 260"
        onClick={handleSvgClick}
        style={{
          width: '100%',
          height,
          display: 'block',
          cursor: onSelectPin ? 'crosshair' : 'default',
          background: 'linear-gradient(180deg, #e6f2ef 0%, #edf4fa 100%)',
        }}
      >
        {/* Subtle City Grid */}
        <defs>
          <pattern id="smg-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="rgba(13, 148, 136, 0.08)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="400" height="260" fill="url(#smg-grid)" />

        {/* Tunga River Flowing SW (Urgadur/Mandli) -> NE (Kote/Seegehatti) */}
        <path
          d="M 105 258 Q 145 210 185 186 T 275 148 T 392 125"
          fill="none"
          stroke="#0EA5E9"
          strokeWidth="14"
          strokeLinecap="round"
          opacity="0.35"
        />
        <path
          d="M 105 258 Q 145 210 185 186 T 275 148 T 392 125"
          fill="none"
          stroke="#0D9488"
          strokeWidth="6"
          strokeLinecap="round"
          opacity="0.7"
        />
        <text x="152" y="218" fontSize="9" fontWeight="700" fill="#0369A1">
          Tunga River
        </text>

        {/* Major Arterial Corridors: B.H. Road, Savalanga Rd, 100 Ft Rd */}
        <path
          d="M 22 92 Q 140 120 225 130 T 385 162"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M 22 92 Q 140 120 225 130 T 385 162"
          fill="none"
          stroke="#94A3B8"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <path
          d="M 185 20 L 185 140 L 160 245"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4.5"
        />
        <path
          d="M 75 78 L 235 90"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="4"
        />

        {/* Key Landmarks */}
        <text x="192" y="122" fontSize="8" fontWeight="700" fill="#334155">
          Gopi Circle
        </text>
        <text x="234" y="138" fontSize="7.5" fontWeight="600" fill="#475569">
          Gandhi Bazaar
        </text>
        <text x="115" y="72" fontSize="7.5" fontWeight="600" fill="#475569">
          Vinoba Nagar
        </text>
        <text x="242" y="106" fontSize="7.5" fontWeight="600" fill="#475569">
          Vidyanagar
        </text>

        {/* 35 Ward Centroid Dots */}
        {wards.map((w) => {
          const p = projectPoint(w.centroid);
          return (
            <g key={w.wardId}>
              {showHeatmap && w.pendingCount >= 8 && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={10 + w.pendingCount * 1.1}
                  fill="#FF3B30"
                  opacity={0.2}
                />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={2.5}
                fill="#0D9488"
                opacity={0.45}
              />
            </g>
          );
        })}

        {/* Ticket Markers */}
        {tickets.map((ticket) => {
          const p = projectPoint(ticket.geoPoint);
          const color =
            ticket.urgencyTier === 'P0'
              ? '#FF3B30'
              : ticket.status === 'PROOF_SUBMITTED'
                ? '#0D9488'
                : ticket.status === 'CITIZEN_VERIFIED'
                  ? '#34C759'
                  : '#007AFF';
          return (
            <g
              key={ticket.ticketId}
              onClick={(e) => {
                if (onSelectTicket) {
                  e.stopPropagation();
                  onSelectTicket(ticket);
                }
              }}
              style={{ cursor: onSelectTicket ? 'pointer' : 'default' }}
            >
              <circle cx={p.x} cy={p.y} r={9} fill={color} opacity={0.22} />
              <circle
                cx={p.x}
                cy={p.y}
                r={5.2}
                fill={color}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </g>
          );
        })}

        {/* User Selected Pin */}
        {selectedProjected && (
          <g>
            <circle
              cx={selectedProjected.x}
              cy={selectedProjected.y}
              r={16}
              fill="#007AFF"
              opacity={0.2}
            />
            <circle
              cx={selectedProjected.x}
              cy={selectedProjected.y}
              r={6.5}
              fill="#007AFF"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
          </g>
        )}
      </svg>
      <div
        className="ios-footnote"
        style={{
          position: 'absolute',
          bottom: 8,
          left: 10,
          background: 'rgba(15, 23, 42, 0.72)',
          color: '#FFFFFF',
          padding: '3px 8px',
          borderRadius: 999,
          backdropFilter: 'blur(8px)',
        }}
      >
        Shivamogga 35-Ward Geofence • 13.85°N–14.00°N
      </div>
    </div>
  );
};
