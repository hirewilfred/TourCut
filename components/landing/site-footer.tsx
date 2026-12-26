import Link from "next/link";
import { LogoMark } from "@/components/brand-logo";
import { SUPPORT_EMAIL } from "@/lib/constants";

const PRODUCT_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#what-you-get", label: "What you get" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#compare", label: "Compare" },
  { href: "/brand", label: "Brand guide" },
];

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/contact", label: "Contact" },
  { href: "/account", label: "Account" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-sand-deep bg-sand px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xs">
          <Link href="/" className="flex items-center gap-2 text-navy" aria-label="TourCut home">
            <LogoMark className="h-8 w-8" />
            <span aria-hidden="true" className="text-xl font-bold tracking-tight">
              Tour<span className="text-coral-ink">cut</span>
            </span>
          </Link>
          <p className="mt-3 text-sm leading-6 text-slate">
            Cinematic listing films for Airbnb and VRBO hosts and real estate agents, cut from the photos you already have.
          </p>
          <p className="mt-3 text-sm text-slate">
            <a href={`mailto:${SUPPORT_EMAIL}`} className="break-all font-semibold text-navy underline underline-offset-4">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>
        <div className="grid gap-8 sm:grid-cols-2">
          <nav aria-label="Product" className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm text-slate">
            {PRODUCT_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="inline-flex min-h-10 items-center hover:text-navy">
                {item.label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Legal" className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm text-slate">
            {LEGAL_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="inline-flex min-h-10 items-center hover:text-navy">
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-6xl border-t border-sand-deep pt-6 text-xs text-slate">
        © TourCut. Airbnb is a trademark of Airbnb, Inc. Vrbo is a trademark of Expedia, Inc. MLS® and REALTOR® are
        trademarks controlled by The Canadian Real Estate Association (CREA) and the National Association of REALTORS®.
        TourCut is not affiliated with or endorsed by any of them. Photos of sample stays are illustrative.
      </p>
    </footer>
  );
}

/** Compact legal links for dark account and preview surfaces. */
export function DarkLegalFooter() {
  return (
    <footer className="relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-5 gap-y-2 px-4 pb-10 text-xs text-fog sm:px-6">
      <Link href="/privacy" className="hover:text-white">
        Privacy
      </Link>
      <Link href="/terms" className="hover:text-white">
        Terms
      </Link>
      <Link href="/contact" className="hover:text-white">
        Contact
      </Link>
      <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-white">
        {SUPPORT_EMAIL}
      </a>
    </footer>
  );
}
