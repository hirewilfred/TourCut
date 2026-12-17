import type { ReactNode } from "react";

/** Simple typographic marks (our own lettering, not the platforms' logos). */
const SOURCES: { name: string; mark: ReactNode }[] = [
  { name: "Airbnb", mark: <span className="lowercase tracking-tight">airbnb</span> },
  { name: "VRBO", mark: <span className="uppercase italic tracking-[0.02em]">Vrbo</span> },
  { name: "MLS", mark: <span className="uppercase tracking-[0.12em]">MLS<sup className="text-[0.45em]">®</sup> listings</span> },
  { name: "Realtor.ca", mark: <span>realtor.ca</span> },
  { name: "Realtor.com", mark: <span>realtor.com</span> },
  { name: "Direct booking sites", mark: <span>Your booking site</span> },
];

const DESTINATIONS = ["TikTok", "Instagram Reels", "YouTube Shorts", "Facebook", "Your listing page", "Email to past guests"];

function Separator() {
  // The brand's frame corners, as in the logo.
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="mx-8 h-4 w-4 shrink-0 text-coral sm:mx-12">
      <path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Row({ children, reverse = false, duration }: { children: ReactNode; reverse?: boolean; duration: string }) {
  return (
    <div className="marquee relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
      <div
        className={`marquee-track ${reverse ? "marquee-reverse" : ""}`}
        style={{ "--marquee-duration": duration } as React.CSSProperties}
      >
        {/* Two copies so the loop is seamless; the second is hidden from screen readers. */}
        <div className="flex items-center">{children}</div>
        <div className="flex items-center" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}

/** "Works with" band under the hero: where listings come from, and where the films go. */
export function PlatformMarquee() {
  return (
    <section aria-labelledby="platforms-heading" className="relative overflow-hidden bg-navy py-12 text-white sm:py-14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_40%_80%_at_50%_0%,rgba(255,77,77,0.16),transparent_70%)]"
      />
      <h2 id="platforms-heading" className="relative text-center text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-fog">
        Made from listings on
      </h2>
      <p className="sr-only">
        Airbnb, VRBO, MLS listings, realtor.ca, realtor.com and your own booking site. Films are made for TikTok,
        Instagram Reels, YouTube Shorts, Facebook, your listing page and email.
      </p>
      <div className="relative mt-7 grid gap-6" aria-hidden="true">
        <Row duration="42s">
          {SOURCES.map((s) => (
            <span key={s.name} className="flex items-center">
              <span className="whitespace-nowrap text-3xl font-bold text-white/90 sm:text-4xl">{s.mark}</span>
              <Separator />
            </span>
          ))}
        </Row>
        <Row reverse duration="56s">
          {DESTINATIONS.map((d) => (
            <span key={d} className="flex items-center">
              <span className="whitespace-nowrap text-lg font-semibold text-fog sm:text-xl">
                <span className="text-aqua">▸</span> {d}
              </span>
              <span className="mx-8 h-1 w-1 rounded-full bg-white/25 sm:mx-10" />
            </span>
          ))}
        </Row>
      </div>
      <p className="relative mt-7 text-center text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-fog">
        and cut for every feed
      </p>
    </section>
  );
}
