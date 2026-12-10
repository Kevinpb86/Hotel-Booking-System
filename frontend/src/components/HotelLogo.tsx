import { useId } from 'react';

interface HotelLogoProps {
  /** 'gradient' renders the indigo-violet signature badge; 'light' renders white crest for dark/photo backdrops. */
  variant?: 'gradient' | 'light';
  className?: string;
}

/**
 * Custom vector crest for Grand Nusantara Hotel featuring a Nusantara winged roofline,
 * twin classical pillars, arched royal doorway portal, and hospitality star emblem.
 */
export default function HotelLogo({
  variant = 'gradient',
  className = 'h-9 w-9',
}: HotelLogoProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `gnh-grad-${uid}`;
  const isLight = variant === 'light';
  const strokeColor = isLight ? `url(#${gradId})` : '#FFFFFF';
  const starColor = isLight ? '#F59E0B' : '#FCD34D';

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Logo Grand Nusantara Hotel"
      className={`rounded-xl shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>

      {/* Rounded Crest Background */}
      <rect
        width="48"
        height="48"
        rx="13"
        fill={isLight ? '#FFFFFF' : `url(#${gradId})`}
      />
      <rect
        x="1.25"
        y="1.25"
        width="45.5"
        height="45.5"
        rx="11.75"
        stroke={isLight ? '#E0E7FF' : '#FFFFFF'}
        strokeOpacity={isLight ? 1 : 0.22}
        strokeWidth="1.2"
      />

      {/* 4-Point Hospitality Star */}
      <path
        d="M24 7.5L25.1 10.4L28 11.5L25.1 12.6L24 15.5L22.9 12.6L20 11.5L22.9 10.4L24 7.5Z"
        fill={starColor}
      />

      {/* Nusantara Winged Roofline */}
      <path
        d="M10.5 24.5C16.2 21.8 20.6 18.8 24 15.8C27.4 18.8 31.8 21.8 37.5 24.5"
        stroke={strokeColor}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Twin Pillars */}
      <path
        d="M14.5 26V37.5M33.5 26V37.5"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Grand Arched Portal */}
      <path
        d="M20 37.5V30C20 27.6 21.8 26 24 26C26.2 26 28 27.6 28 30V37.5"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Portal Lantern Accent */}
      <circle cx="24" cy="31.5" r="1.4" fill={starColor} />

      {/* Ground Terrace Plinth */}
      <path
        d="M11 37.8H37"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
