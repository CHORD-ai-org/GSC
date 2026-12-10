import React from 'react';

interface IllustrationProps {
  isDark: boolean;
  className?: string;
}

export const MicroscopeIllustration: React.FC<IllustrationProps> = ({
  isDark,
  className = '',
}) => {
  const stroke = isDark ? '#7ED6B2' : '#059669';
  const muted = isDark ? 'rgba(126, 214, 178, 0.38)' : 'rgba(5, 150, 105, 0.35)';
  const wash = isDark ? 'rgba(126, 214, 178, 0.08)' : 'rgba(5, 150, 105, 0.07)';

  return (
    <svg
      viewBox="0 0 240 180"
      fill="none"
      className={`select-none ${className}`}
      aria-hidden="true"
    >
      {/* Left Circular Specimen Dish 01 */}
      <g transform="translate(26, 48)">
        <circle cx="24" cy="24" r="21" stroke={muted} strokeWidth="1" />
        <circle cx="24" cy="24" r="16.5" fill={wash} stroke={stroke} strokeWidth="1.2" />
        <path
          d="M19 20.5c2.2-3 6.5-3.2 8.8-.8 1.9 2 4.3 3.2 2.4 6.5-1.5 2.7-5.5 3.9-8.8 2.4-2.8-1.3-4.6-5.2-2.4-8.1Z"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.1"
        />
        <circle cx="23.5" cy="23.5" r="2.2" stroke={stroke} strokeWidth="1" />
        <text
          x="24"
          y="56"
          textAnchor="middle"
          fill={muted}
          fontSize="7"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="600"
        >
          01
        </text>
      </g>

      {/* Main Technical Microscope */}
      <g transform="translate(68, 12)">
        {/* Eyepiece & Optical Tube (tilted) */}
        <g transform="rotate(24 72 48)">
          <rect
            x="58"
            y="8"
            width="24"
            height="10"
            rx="1.5"
            fill={wash}
            stroke={stroke}
            strokeWidth="1.3"
          />
          <rect
            x="61"
            y="18"
            width="18"
            height="6"
            fill={wash}
            stroke={stroke}
            strokeWidth="1.2"
          />
          <rect
            x="56"
            y="24"
            width="28"
            height="54"
            rx="2"
            fill={wash}
            stroke={stroke}
            strokeWidth="1.35"
          />
          <line x1="60" y1="30" x2="60" y2="70" stroke={muted} strokeWidth="1" />
          <text
            x="70"
            y="54"
            textAnchor="middle"
            fill={muted}
            fontSize="7.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            40×
          </text>
          {/* Turret & Objective Lenses */}
          <path
            d="M54 78h32l-4 9H58l-4-9Z"
            fill={wash}
            stroke={stroke}
            strokeWidth="1.3"
          />
          <rect
            x="57"
            y="87"
            width="8"
            height="13"
            rx="1"
            fill={wash}
            stroke={stroke}
            strokeWidth="1.2"
          />
          <rect
            x="68"
            y="87"
            width="9"
            height="16"
            rx="1"
            fill={wash}
            stroke={stroke}
            strokeWidth="1.2"
          />
        </g>

        {/* Curved Arm / Spine */}
        <path
          d="M84 52c26 4 42 26 42 54 0 18-10 34-24 41"
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M81 60c20 4 33 22 33 46 0 14-7 27-18 33"
          stroke={stroke}
          strokeWidth="1.2"
          strokeLinecap="round"
        />

        {/* Focus Adjustment Dial Wheel */}
        <circle cx="94" cy="92" r="14" fill={wash} stroke={stroke} strokeWidth="1.35" />
        <circle cx="94" cy="92" r="9" stroke={stroke} strokeWidth="1.1" />
        <circle cx="94" cy="92" r="3" stroke={stroke} strokeWidth="1.2" />
        <line x1="94" y1="78" x2="94" y2="83" stroke={stroke} strokeWidth="1.1" />
        <line x1="94" y1="101" x2="94" y2="106" stroke={stroke} strokeWidth="1.1" />
        <line x1="80" y1="92" x2="85" y2="92" stroke={stroke} strokeWidth="1.1" />
        <line x1="103" y1="92" x2="108" y2="92" stroke={stroke} strokeWidth="1.1" />

        {/* Fine Knob */}
        <circle cx="116" cy="112" r="6" fill={wash} stroke={stroke} strokeWidth="1.2" />
        <line x1="113" y1="112" x2="119" y2="112" stroke={stroke} strokeWidth="1" />

        {/* Mechanical Specimen Stage */}
        <rect
          x="20"
          y="108"
          width="66"
          height="7"
          rx="1.5"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.35"
        />
        <rect
          x="26"
          y="115"
          width="50"
          height="5"
          rx="1"
          stroke={stroke}
          strokeWidth="1.15"
        />
        <line x1="34" y1="105" x2="46" y2="105" stroke={stroke} strokeWidth="1.2" />
        <line x1="58" y1="105" x2="72" y2="105" stroke={stroke} strokeWidth="1.2" />

        {/* Sub-stage Condenser & Mirror */}
        <rect
          x="42"
          y="120"
          width="18"
          height="8"
          rx="1"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.15"
        />
        <ellipse
          cx="51"
          cy="137"
          rx="11"
          ry="4.5"
          transform="rotate(-14 51 137)"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.2"
        />

        {/* Machined Heavy Base */}
        <path
          d="M28 148h88l4 10H24l4-10Z"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <rect
          x="20"
          y="158"
          width="104"
          height="6"
          rx="1.5"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.35"
        />
        <circle cx="34" cy="153" r="1.4" fill={stroke} />
        <circle cx="110" cy="153" r="1.4" fill={stroke} />
      </g>

      {/* Delicate Sparkle Crosshairs */}
      <g stroke={stroke} strokeWidth="1.2" strokeLinecap="round">
        <path d="M84 30v8M80 34h8" />
        <path d="M208 112v6M205 115h6" />
      </g>
      <g stroke={muted} strokeWidth="1" strokeLinecap="round">
        <path d="M196 58v10M191 63h10" />
      </g>
    </svg>
  );
};

export const CompassIllustration: React.FC<IllustrationProps> = ({
  isDark,
  className = '',
}) => {
  const stroke = isDark ? '#7CC0FF' : '#0285FF';
  const muted = isDark ? 'rgba(124, 192, 255, 0.42)' : 'rgba(2, 133, 255, 0.34)';
  const wash = isDark ? 'rgba(124, 192, 255, 0.1)' : 'rgba(2, 133, 255, 0.08)';

  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      className={`select-none ${className}`}
      aria-hidden="true"
    >
      {/* Dashed Route Curve from START */}
      <circle cx="14" cy="100" r="2.2" stroke={stroke} strokeWidth="1.2" />
      <text
        x="14"
        y="92"
        textAnchor="middle"
        fill={muted}
        fontSize="6"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="600"
      >
        START
      </text>
      <path
        d="M18 100c18 1 24-12 40-12 10 0 16 7 26 7"
        stroke={muted}
        strokeWidth="1.15"
        strokeDasharray="3 3"
      />

      {/* Pocket Compass */}
      <g transform="translate(110, 62)">
        {/* Top Crown & Suspension Ring */}
        <rect
          x="-5"
          y="-42"
          width="10"
          height="6"
          rx="1.5"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.25"
        />
        <circle cx="0" cy="-47" r="5" stroke={stroke} strokeWidth="1.25" />

        {/* Outer Bezel */}
        <circle cx="0" cy="0" r="35" fill={wash} stroke={stroke} strokeWidth="1.4" />
        <circle cx="0" cy="0" r="30.5" stroke={stroke} strokeWidth="1" />
        <circle
          cx="0"
          cy="0"
          r="25"
          stroke={muted}
          strokeWidth="1"
          strokeDasharray="1.5 3"
        />

        {/* Cardinal Labels */}
        <text
          x="0"
          y="-18.5"
          textAnchor="middle"
          fill={stroke}
          fontSize="7"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="700"
        >
          N
        </text>
        <text
          x="0"
          y="23"
          textAnchor="middle"
          fill={muted}
          fontSize="6.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="700"
        >
          S
        </text>
        <text
          x="20"
          y="2.5"
          textAnchor="middle"
          fill={muted}
          fontSize="6.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="700"
        >
          E
        </text>
        <text
          x="-20"
          y="2.5"
          textAnchor="middle"
          fill={muted}
          fontSize="6.5"
          fontFamily="JetBrains Mono, monospace"
          fontWeight="700"
        >
          W
        </text>

        {/* Compass Needle (Tilted NE-SW) */}
        <g transform="rotate(-34)">
          <path d="M0-18 4.2 0H-4.2L0-18Z" fill={stroke} fillOpacity="0.85" />
          <path
            d="M0 18 4.2 0H-4.2L0 18Z"
            fill={wash}
            stroke={stroke}
            strokeWidth="1.15"
          />
          <circle cx="0" cy="0" r="2.6" fill={wash} stroke={stroke} strokeWidth="1.2" />
        </g>
      </g>

      {/* Delicate Sparkles */}
      <g stroke={stroke} strokeWidth="1.1" strokeLinecap="round">
        <path d="M158 22v6M155 25h6" />
        <path d="M161 95v5M158.5 97.5h5" />
      </g>
      <g stroke={muted} strokeWidth="1" strokeLinecap="round">
        <path d="M58 28v6M55 31h6" />
      </g>
    </svg>
  );
};

export const HandoffTrayIllustration: React.FC<IllustrationProps> = ({
  isDark,
  className = '',
}) => {
  const stroke = isDark ? '#7FA4CC' : '#0284C7';
  const muted = isDark ? 'rgba(127, 164, 204, 0.42)' : 'rgba(2, 132, 199, 0.35)';
  const wash = isDark ? 'rgba(127, 164, 204, 0.09)' : 'rgba(2, 132, 199, 0.07)';

  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      className={`select-none ${className}`}
      aria-hidden="true"
    >
      {/* Curved Dashed Handoff Trajectory */}
      <path
        d="M52 50c12-26 42-28 58-12"
        stroke={muted}
        strokeWidth="1.15"
        strokeDasharray="3.5 3"
      />

      {/* Left Isometric Inbox Tray + Stacked Documents */}
      <g transform="translate(14, 52)">
        {/* Tray Base */}
        <path
          d="M6 26h54l-6 22H12L6 26Z"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M12 26 18 14h30l6 12"
          stroke={stroke}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect
          x="24"
          y="34"
          width="18"
          height="4"
          rx="1.5"
          stroke={stroke}
          strokeWidth="1.15"
        />
        {/* Tilted Cards/Packets */}
        <rect
          x="14"
          y="6"
          width="22"
          height="14"
          rx="1.5"
          transform="rotate(-12 14 6)"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.2"
        />
        <rect
          x="33"
          y="4"
          width="19"
          height="12"
          rx="1.5"
          transform="rotate(9 33 4)"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.15"
        />
      </g>

      {/* Right Structured Layout Canvas / Window */}
      <g transform="translate(88, 18)">
        <rect
          x="0"
          y="0"
          width="74"
          height="68"
          rx="4"
          fill={wash}
          stroke={stroke}
          strokeWidth="1.35"
        />
        {/* Top Window Chrome */}
        <line x1="0" y1="12" x2="74" y2="12" stroke={stroke} strokeWidth="1.1" />
        <circle cx="8" cy="6" r="1.3" fill={stroke} />
        <circle cx="14" cy="6" r="1.3" fill={stroke} />
        <circle cx="20" cy="6" r="1.3" fill={stroke} />

        {/* Left Sidebar Outline inside Window */}
        <line x1="20" y1="12" x2="20" y2="68" stroke={muted} strokeWidth="1" />
        <line x1="5" y1="20" x2="15" y2="20" stroke={muted} strokeWidth="1.2" />
        <line x1="5" y1="26" x2="14" y2="26" stroke={muted} strokeWidth="1.2" />
        <line x1="5" y1="32" x2="15" y2="32" stroke={muted} strokeWidth="1.2" />

        {/* Main Dashed Card Slot + Text Lines */}
        <rect
          x="26"
          y="20"
          width="40"
          height="24"
          rx="2.5"
          stroke={stroke}
          strokeWidth="1.15"
          strokeDasharray="2.5 2.5"
        />
        <line x1="26" y1="52" x2="54" y2="52" stroke={muted} strokeWidth="1.2" />
        <line x1="26" y1="58" x2="64" y2="58" stroke={muted} strokeWidth="1.2" />
      </g>

      {/* Delicate Sparkles */}
      <g stroke={stroke} strokeWidth="1.1" strokeLinecap="round">
        <path d="M18 32v6M15 35h6" />
        <path d="M167 92v5M164.5 94.5h5" />
      </g>
    </svg>
  );
};
