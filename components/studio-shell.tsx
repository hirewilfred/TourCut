import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";

export function StudioShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 min-h-dvh">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 opacity-[0.22] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.55'/></svg>\")",
        }}
      />
      <div aria-hidden="true" className="h-px w-full bg-coral/80" />
      <a
        href="#studio"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-coral focus:px-3 focus:py-2 focus:text-navy-deep"
      >
        Skip to studio
      </a>
      <header className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-8">
        <BrandLogo tagline="Hospitality & Property Films" />
        <p className="max-w-xs text-sm leading-6 text-mist/80 lg:text-right">
          Powered by Pivot
          <span className="mt-1 block text-fog">
            A private cutting room for listing films.
          </span>
        </p>
      </header>
      <main id="studio" className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}

export function StudioFallback() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)] lg:gap-8">
      <div className="min-h-80 animate-pulse border border-coral/20 bg-navy/80 motion-reduce:animate-none" />
      <div className="min-h-80 animate-pulse border border-coral/20 bg-navy/50 motion-reduce:animate-none" />
    </div>
  );
}
