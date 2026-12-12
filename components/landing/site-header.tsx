import Link from "next/link";
import { LogoMark } from "@/components/brand-logo";

const NAV = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#what-you-get", label: "What you get" },
  { href: "#compare", label: "Compare" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-sand-deep/80 bg-sand/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 text-navy" aria-label="TourCut home">
          <LogoMark className="h-8 w-8" />
          <span aria-hidden="true" className="text-xl font-bold tracking-tight">
            Tour<span className="text-coral-ink">cut</span>
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-medium text-slate lg:flex">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="transition hover:text-navy">
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-4">
          <Link href="/studio" className="hidden text-sm font-medium text-slate transition hover:text-navy sm:inline">
            Studio
          </Link>
          <a
            href="#get-started"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-coral px-4 text-sm font-bold text-navy-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(11,37,64,0.2),0_10px_22px_-12px_rgba(255,77,77,0.9)] transition hover:bg-coral-light"
          >
            Get my free film <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </header>
  );
}

/** Bottom bar on phones, like Reel-E's sticky "Free to try" bar. */
export function MobileCtaBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand-deep bg-cream/95 px-4 py-3 backdrop-blur-md md:hidden">
      <div className="flex items-center justify-between gap-3">
        <div className="leading-tight">
          <p className="text-sm font-bold text-navy">First film free</p>
          <p className="text-xs text-slate">No card needed</p>
        </div>
        <a
          href="#get-started"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-coral px-4 text-sm font-bold text-navy-deep"
        >
          Get my free film <span aria-hidden="true">→</span>
        </a>
      </div>
    </div>
  );
}
