/**
 * Illustrated golden-hour lakeside cabin, in brand colours. Used as the hero
 * film poster until a real film URL is set (NEXT_PUBLIC_HERO_FILM_URL).
 * Purely decorative: no real property or photo is depicted.
 */
export function DuskScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="ds-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B2540" />
          <stop offset="0.45" stopColor="#3B3552" />
          <stop offset="0.72" stopColor="#C8584F" />
          <stop offset="0.86" stopColor="#F59A6B" />
          <stop offset="1" stopColor="#F7C98B" />
        </linearGradient>
        <linearGradient id="ds-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E9906C" />
          <stop offset="0.35" stopColor="#7A4A5A" />
          <stop offset="1" stopColor="#0B2540" />
        </linearGradient>
        <radialGradient id="ds-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE3B0" />
          <stop offset="0.35" stopColor="#FFB27A" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FF4D4D" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ds-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD58A" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFB547" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ds-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE6A8" />
          <stop offset="1" stopColor="#F5A84D" />
        </linearGradient>
      </defs>

      {/* Sky, sun, stars */}
      <rect width="1600" height="560" fill="url(#ds-sky)" />
      <circle cx="1080" cy="520" r="260" fill="url(#ds-sun)" />
      <circle cx="1080" cy="530" r="62" fill="#FFE3B0" opacity="0.95" />
      <g fill="#F5EDE1" opacity="0.7">
        <circle cx="160" cy="80" r="2" />
        <circle cx="410" cy="140" r="1.6" />
        <circle cx="690" cy="60" r="1.8" />
        <circle cx="1320" cy="110" r="2" />
        <circle cx="1500" cy="70" r="1.4" />
        <circle cx="900" cy="150" r="1.4" />
      </g>

      {/* Far hills */}
      <path d="M0 470 Q220 380 430 440 T860 420 T1260 450 T1600 410 V560 H0Z" fill="#2B2F4A" opacity="0.85" />
      <path d="M0 520 Q260 460 520 505 T1040 495 T1600 485 V560 H0Z" fill="#1B2A44" />

      {/* Lake with sun reflection */}
      <rect y="556" width="1600" height="344" fill="url(#ds-lake)" />
      <g fill="#FFE3B0" opacity="0.55">
        <rect x="1030" y="580" width="100" height="4" rx="2" />
        <rect x="1045" y="606" width="70" height="3" rx="1.5" />
        <rect x="1010" y="634" width="140" height="3" rx="1.5" />
        <rect x="1052" y="664" width="56" height="3" rx="1.5" />
        <rect x="1030" y="700" width="96" height="2.5" rx="1.25" />
      </g>

      {/* Pines, left */}
      <g fill="#0B2540">
        <path d="M70 600 L120 330 L170 600Z" />
        <path d="M150 610 L215 260 L280 610Z" />
        <path d="M250 600 L295 380 L340 600Z" />
        <path d="M0 610 L40 400 L80 610Z" />
      </g>

      {/* Cabin glow on the grass */}
      <ellipse cx="640" cy="600" rx="360" ry="90" fill="url(#ds-glow)" opacity="0.55" />

      {/* Cabin: A-frame */}
      <g>
        <path d="M430 610 L640 300 L850 610Z" fill="#0E2238" />
        <path d="M470 610 L640 352 L810 610Z" fill="#162F4C" />
        {/* glass wall */}
        <path d="M520 610 L640 420 L760 610Z" fill="url(#ds-window)" />
        <g stroke="#0E2238" strokeWidth="6">
          <path d="M640 420 V610" />
          <path d="M580 515 H700" />
          <path d="M560 560 H720" />
        </g>
        {/* lamp + sofa silhouettes inside */}
        <path d="M582 610 v-26 h116 v26" fill="#B5662E" opacity="0.55" />
        <circle cx="610" cy="548" r="9" fill="#FFF1C9" />
        {/* chimney */}
        <rect x="744" y="390" width="26" height="70" fill="#0E2238" />
      </g>

      {/* Deck + string lights */}
      <rect x="380" y="606" width="560" height="18" rx="3" fill="#5B3A2A" />
      <rect x="380" y="624" width="560" height="10" fill="#3D271D" />
      <path d="M392 560 Q520 600 640 572 T900 566" stroke="#2A1D18" strokeWidth="2" fill="none" />
      <g fill="#FFD58A">
        <circle cx="430" cy="575" r="5" />
        <circle cx="480" cy="586" r="5" />
        <circle cx="530" cy="590" r="5" />
        <circle cx="760" cy="572" r="5" />
        <circle cx="810" cy="568" r="5" />
        <circle cx="860" cy="566" r="5" />
      </g>

      {/* Firepit on the deck */}
      <ellipse cx="900" cy="602" rx="34" ry="9" fill="#3D271D" />
      <path d="M890 600 q8 -30 12 -38 q6 14 14 38Z" fill="#FF8A3D" />
      <path d="M897 600 q4 -16 6 -20 q4 8 8 20Z" fill="#FFE3B0" />

      {/* Pines, right */}
      <g fill="#0B2540">
        <path d="M1380 620 L1440 300 L1500 620Z" />
        <path d="M1470 630 L1530 360 L1590 630Z" />
        <path d="M1300 620 L1340 430 L1380 620Z" />
      </g>

      {/* Foreground shoreline */}
      <path d="M0 760 Q300 720 640 750 T1600 740 V900 H0Z" fill="#0B2540" opacity="0.65" />
    </svg>
  );
}
