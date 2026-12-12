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

export function PreviewShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 min-h-dvh">
      <div aria-hidden="true" className="h-px w-full bg-gold/80" />
      <header className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:flex-row lg:items-end lg:justify-between">
        <Wordmark />
        <p className="max-w-xs text-sm leading-6 text-ivory/80 lg:text-right">
          Preview only
          <span className="mt-1 block text-mist">A walkthrough film for this listing.</span>
        </p>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 sm:px-6">{children}</main>
    </div>
  );
}

export function PreviewUnavailable() {
  return (
    <div className="border border-gold/25 bg-espresso/80 px-6 py-14 text-center sm:px-10">
      <p className="label-kicker">Preview</p>
      <h1 className="mt-3 font-display text-4xl leading-tight text-alabaster sm:text-5xl">
        This preview is unavailable.
      </h1>
      <p className="mx-auto mt-4 max-w-sm text-sm leading-6 text-ivory/80">
        The link may be incomplete, or the film is not ready to share.
      </p>
    </div>
  );
}
