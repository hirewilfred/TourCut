import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";

export function PreviewShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 min-h-dvh">
      <div aria-hidden="true" className="h-px w-full bg-coral/80" />
      <header className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:flex-row lg:items-end lg:justify-between">
        <BrandLogo tagline="Hospitality & Property Films" />
        <p className="max-w-xs text-sm leading-6 text-mist/80 lg:text-right">
          Preview only
          <span className="mt-1 block text-fog">A walkthrough film for this listing.</span>
        </p>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 sm:px-6">{children}</main>
    </div>
  );
}

export function PreviewUnavailable() {
  return (
    <div className="border border-coral/25 bg-navy/80 px-6 py-14 text-center sm:px-10">
      <p className="label-kicker">Preview</p>
      <h1 className="mt-3 font-display font-bold text-4xl leading-tight text-white sm:text-5xl">
        This preview is unavailable.
      </h1>
      <p className="mx-auto mt-4 max-w-sm text-sm leading-6 text-mist/80">
        The link may be incomplete, or the film is not ready to share.
      </p>
    </div>
  );
}
