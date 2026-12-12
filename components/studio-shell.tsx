import type { ReactNode } from "react";

function Wordmark() {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="relative grid h-10 w-10 shrink-0 place-items-center border border-gold/70"
      >
        <span className="absolute inset-x-1 top-2 h-px bg-gold/80" />
        <span className="absolute inset-x-1 bottom-2 h-px bg-gold/80" />
        <span className="h-1.5 w-1.5 rounded-full bg-gold" />
      </span>
      <div>
        <p className="font-display text-[1.85rem] leading-none tracking-tight text-alabaster">
          Tour<span className="text-gold">Cut</span>
        </p>
        <p className="mt-1 text-[0.68rem] font-medium uppercase tracking-[0.2em] text-mist">
          Hospitality &amp; Property Films
        </p>
      </div>
    </div>
  );
}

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
      <div aria-hidden="true" className="h-px w-full bg-gold/80" />
      <a
        href="#studio"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-gold focus:px-3 focus:py-2 focus:text-ink"
      >
        Skip to studio
      </a>
      <header className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-8">
        <Wordmark />
        <p className="max-w-xs text-sm leading-6 text-ivory/80 lg:text-right">
          Powered by Pivot
          <span className="mt-1 block text-mist">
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
      <div className="min-h-80 animate-pulse border border-gold/20 bg-espresso/80 motion-reduce:animate-none" />
      <div className="min-h-80 animate-pulse border border-gold/20 bg-espresso/50 motion-reduce:animate-none" />
    </div>
  );
}
