import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/brand-logo";
import { SiteFooter } from "@/components/landing/site-footer";

export const metadata: Metadata = {
  title: "Brand guide — TourCut",
  description: "TourCut logo, colours, typography and imagery style.",
};

const COLORS = [
  { name: "Navy", hex: "#0B2540", use: "Primary surfaces and headlines", text: "text-white" },
  { name: "Coral", hex: "#FF4D4D", use: "Calls to action and the swoosh", text: "text-navy-deep" },
  { name: "Aqua", hex: "#00C2B8", use: "Success and progress", text: "text-navy-deep" },
  { name: "Sand", hex: "#F5EDE1", use: "Light page background", text: "text-navy" },
  { name: "Mist", hex: "#E6E8EB", use: "Secondary text on navy", text: "text-navy" },
  { name: "White", hex: "#FFFFFF", use: "Cards and type on navy", text: "text-navy" },
];

const WEIGHTS = [
  { w: "font-bold", label: "Bold 700 · headlines" },
  { w: "font-semibold", label: "SemiBold 600 · buttons and labels" },
  { w: "font-medium", label: "Medium 500 · navigation" },
  { w: "font-normal", label: "Regular 400 · body copy" },
];

export default function BrandPage() {
  return (
    <div className="min-h-dvh bg-sand text-navy [color-scheme:light]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="TourCut home">
          <LogoMark className="h-8 w-8" />
          <span aria-hidden="true" className="text-xl font-bold tracking-tight">
            Tour<span className="text-coral-ink">cut</span>
          </span>
        </Link>
        <a
          href="/brand/tourcut-brand-guide.webp"
          download="tourcut-brand-guide.webp"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy px-4 text-sm font-semibold text-white transition hover:bg-navy/90"
        >
          Download guide <span aria-hidden="true">↓</span>
        </a>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-slate">Brand guide</p>
        <h1 className="mt-3 text-5xl font-bold tracking-tight sm:text-6xl">TourCut, at a glance.</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate">
          A camera frame around a home with a play button: the property, filmed. Warm coral against deep navy, set in
          Montserrat.
        </p>

        <div className="mt-10 overflow-hidden rounded-3xl border border-sand-deep bg-white shadow-[0_40px_80px_-50px_rgba(11,37,64,0.6)]">
          <Image
            src="/brand/tourcut-brand-guide.webp"
            alt="TourCut brand guide: logo, logo variations, brand colours, Montserrat typography, app icons, graphic elements, imagery style and merchandise"
            width={1536}
            height={1024}
            sizes="(min-width: 1152px) 1152px, 100vw"
            className="h-auto w-full"
            priority
          />
        </div>

        <section aria-labelledby="colours" className="mt-20">
          <h2 id="colours" className="text-2xl font-bold">Colours</h2>
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {COLORS.map((c) => (
              <li key={c.name} className="overflow-hidden rounded-2xl border border-sand-deep bg-cream">
                <div className={`flex h-28 items-end p-3 text-xs font-semibold ${c.text}`} style={{ background: c.hex }}>
                  {c.hex}
                </div>
                <div className="p-3">
                  <p className="font-bold">{c.name}</p>
                  <p className="mt-1 text-xs leading-5 text-slate">{c.use}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="type" className="mt-20 grid gap-10 lg:grid-cols-2">
          <div>
            <h2 id="type" className="text-2xl font-bold">Typography</h2>
            <p className="mt-6 text-6xl font-bold tracking-tight">Montserrat</p>
            <p className="mt-3 text-2xl">Aa Bb Cc Dd Ee Ff Gg 0123456789</p>
            <ul className="mt-6 grid gap-2 text-lg">
              {WEIGHTS.map((x) => (
                <li key={x.label} className={x.w}>
                  {x.label}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold">Voice</h2>
            <ul className="mt-6 grid gap-4 text-base leading-7 text-slate">
              <li><strong className="text-navy">Warm, not salesy.</strong> Write like a host showing a friend around.</li>
              <li><strong className="text-navy">Plain and specific.</strong> “1080p master MP4”, not “stunning HD content”.</li>
              <li><strong className="text-navy">Calm confidence.</strong> Short sentences. No exclamation marks.</li>
              <li><strong className="text-navy">Signature line.</strong> “Your next getaway starts here.”</li>
            </ul>
          </div>
        </section>

        <section aria-labelledby="imagery" className="mt-20">
          <h2 id="imagery" className="text-2xl font-bold">Imagery style</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate">
            Golden hour and blue hour, real light, lived-in warmth. Wide establishing shots, then the cozy details.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {["dusk-cabin", "lakeside-deck", "bedroom-view", "coffee"].map((n) => (
              <div key={n} className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                <Image src={`/stays/${n}.webp`} alt="" fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" />
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
