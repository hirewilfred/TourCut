import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand-logo";
import { SiteFooter } from "@/components/landing/site-footer";

export function LegalShell({
  kicker,
  title,
  updated,
  children,
}: {
  kicker: string;
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-sand text-navy [color-scheme:light]">
      <header className="border-b border-sand-deep/80 bg-sand/90 px-4 py-5 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 text-navy" aria-label="TourCut home">
            <LogoMark className="h-8 w-8" />
            <span aria-hidden="true" className="text-xl font-bold tracking-tight">
              Tour<span className="text-coral-ink">cut</span>
            </span>
          </Link>
          <Link
            href="/account"
            className="inline-flex min-h-10 items-center rounded-lg border border-navy/15 bg-white px-4 text-sm font-semibold text-navy transition hover:border-navy/40"
          >
            Account
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-slate">{kicker}</p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-navy sm:text-5xl">{title}</h1>
        {updated ? <p className="mt-3 text-sm text-slate">Last updated {updated}</p> : null}
        <div className="mt-10 grid gap-8 text-base leading-7 text-slate">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-bold tracking-tight text-navy">{title}</h2>
      {children}
    </section>
  );
}
