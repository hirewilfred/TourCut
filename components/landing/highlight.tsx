import type { ReactNode } from "react";

/**
 * Headline emphasis: deeper coral text with the brand's coral swoosh underneath.
 * (Reel-E uses italic serif + swash; TourCut uses its own swoosh graphic element.)
 */
export function Highlight({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block whitespace-nowrap text-coral-ink">
      {children}
      <svg
        aria-hidden="true"
        viewBox="0 0 300 24"
        preserveAspectRatio="none"
        className="absolute -bottom-[0.18em] left-[-2%] h-[0.32em] w-[104%]"
      >
        <path
          d="M3 17.5C62 7.5 178 3 297 9.5c-102-1-206 3.6-286 13.2-6.4.8-11-3.5-8-5.2Z"
          fill="#FF4D4D"
        />
      </svg>
    </span>
  );
}

/** Small uppercase kicker above section headings, flanked by a coral rule. */
export function Kicker({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center justify-center gap-3 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-slate">
      <span aria-hidden="true" className="h-px w-6 bg-coral" />
      {children}
      <span aria-hidden="true" className="h-px w-6 bg-coral" />
    </p>
  );
}
