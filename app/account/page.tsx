import type { Metadata } from "next";
import Link from "next/link";
import { HostApp } from "@/components/host/host-app";
import { BrandLogo } from "@/components/brand-logo";
import { DarkLegalFooter } from "@/components/landing/site-footer";

export const metadata: Metadata = {
  title: "Your films — TourCut",
  description: "Your TourCut account: order a listing film and watch your films.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <div className="relative z-10 min-h-dvh">
      <div aria-hidden="true" className="h-px w-full bg-coral/80" />
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-6 sm:px-6">
        <Link href="/" aria-label="TourCut home">
          <BrandLogo tagline="Hospitality & Property Films" />
        </Link>
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 pb-20 sm:px-6">
        <HostApp />
      </main>
      <DarkLegalFooter />
    </div>
  );
}
