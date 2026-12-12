/**
 * TourCut logo — house outline with a coral play button, a coral swoosh orbit,
 * and camera-viewfinder corner brackets. Matches brand/tourcut-brand-guide.png.
 *
 * The house and brackets use `currentColor`, so the mark follows the text color:
 * white on navy (reversed), navy on light backgrounds.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Viewfinder brackets */}
      <g stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 14V7h7" />
        <path d="M52 7h7v7" />
        <path d="M59 49v7h-7" />
      </g>
      {/* House: roof, chimney, walls */}
      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 30 32 12l21 18" />
        <path d="M43 17.5V12.5h3.6v9.2" />
        <path d="M18.5 27v16M45.5 27v13" />
      </g>
      {/* Play button */}
      <path
        d="M26 24.6v13.6c0 1.4 1.5 2.2 2.7 1.5l10.6-6.8c1.1-.7 1.1-2.3 0-3l-10.6-6.8c-1.2-.7-2.7.1-2.7 1.5Z"
        fill="#FF4D4D"
      />
      {/* Swoosh orbit */}
      <path
        d="M7 41.5C1 51.5 23 57.5 44 46.5 52.5 42 58 35 60 27.5 55.5 35 47.5 41.5 37 45.2 24.5 49.6 12.6 49 9.6 44 9 43 7.8 40.4 7 41.5Z"
        fill="#FF4D4D"
      />
    </svg>
  );
}

/** Full lockup: mark + "Tourcut" wordmark ("Tour" follows text color, "cut" in coral). */
export function BrandLogo({
  tagline,
  className,
}: {
  tagline?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-3 text-white ${className ?? ""}`}>
      <LogoMark className="h-11 w-11 shrink-0" />
      <div>
        <p className="text-[1.9rem] font-bold leading-none tracking-tight">
          <span className="sr-only">TourCut</span>
          <span aria-hidden="true">
            Tour<span className="text-coral">cut</span>
          </span>
        </p>
        {tagline ? (
          <p className="mt-1.5 text-[0.68rem] font-medium uppercase tracking-[0.2em] text-fog">
            {tagline}
          </p>
        ) : null}
      </div>
    </div>
  );
}
