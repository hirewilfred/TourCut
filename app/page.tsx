import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand-logo";
import { HostAuthForm } from "@/components/host/host-auth-form";
import { HeroFilm } from "@/components/landing/hero-film";
import { Highlight, Kicker } from "@/components/landing/highlight";
import { PlatformMarquee } from "@/components/landing/platform-marquee";
import { MobileCtaBar, SiteHeader } from "@/components/landing/site-header";
import { DEFAULT_CLOSING_TEXT, DEFAULT_OFFER_PRICE } from "@/lib/constants";
import { SHOWCASE, type Still } from "@/lib/showcase";

export const metadata: Metadata = {
  title: "TourCut — Cinematic listing films for Airbnb, VRBO and MLS listings",
  description:
    "Paste your Airbnb, VRBO or MLS link and get a cinematic walkthrough film cut from your listing photos, in 16:9 and 9:16 for TikTok and Reels. No videographer, no shoot day, no blocked nights. Your first film is free.",
};

const btnPrimary =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-coral px-7 text-base font-bold text-navy-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(11,37,64,0.2),0_16px_30px_-14px_rgba(255,77,77,0.95)] transition hover:bg-coral-light";

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-sand pb-20 text-navy [color-scheme:light] md:pb-0">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <PlatformMarquee />
        <StatStrip />
        <WhatYouGet />
        <Stays />
        <HowItWorks />
        <Compare />
        <WhyVideo />
        <AddOns />
        <Pricing />
        <Faq />
        <GetStarted />
      </main>
      <SiteFooter />
      <MobileCtaBar />
    </div>
  );
}

/** A still from the showcase film, filling its (relative) parent. */
function Photo({ still, sizes, className = "" }: { still: Still; sizes: string; className?: string }) {
  return <Image src={still.src} alt={still.alt} fill sizes={sizes} className={`object-cover ${className}`} />;
}

/* ───────────────────────── Hero ───────────────────────── */

function Hero() {
  return (
    <section className="px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:px-8">
      <div className="mx-auto max-w-4xl text-center">
        <p className="text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-slate">
          For Airbnb &amp; VRBO hosts and real estate agents
        </p>
        <h1 className="mt-5 text-[2.6rem] font-bold leading-[1.05] tracking-tight text-navy sm:text-6xl lg:text-7xl">
          Your listing photos,
          <br />
          <Highlight>cut into a film</Highlight> that books.
        </h1>
        <p className="mx-auto mt-7 max-w-2xl text-base leading-7 text-slate sm:text-lg sm:leading-8">
          Paste your Airbnb, VRBO or MLS link. TourCut turns the photos you already have into a cinematic
          walkthrough film for your listing, your socials and your direct-booking site.{" "}
          <strong className="font-semibold text-navy">
            No videographer. No shoot day. No blocked nights.
          </strong>
        </p>
        <div className="mt-9 flex flex-col items-center gap-4">
          <a href="#get-started" className={btnPrimary}>
            Get my free film <span aria-hidden="true">→</span>
          </a>
          <p className="text-xs text-slate">
            First film free · Watermarked preview · No card needed
          </p>
        </div>
      </div>
      <div className="mt-14">
        <HeroFilm />
      </div>
    </section>
  );
}

/* ───────────────────────── Stats ───────────────────────── */

function StatStrip() {
  const stats = [
    { value: "1 link", label: "all we need from you" },
    { value: "0", label: "shoot days or blocked nights" },
    { value: "1080p", label: "master film, yours to post" },
    { value: "$0", label: "for your first film" },
  ];
  return (
    <section aria-label="TourCut at a glance" className="border-y border-sand-deep bg-cream px-4 py-12 sm:px-6 lg:px-8">
      <dl className="mx-auto grid max-w-5xl grid-cols-2 gap-y-10 md:grid-cols-4 md:divide-x md:divide-sand-deep">
        {stats.map((stat) => (
          <div key={stat.label} className="px-4 text-center">
            <dt className="sr-only">{stat.label}</dt>
            <dd>
              <span className="block text-4xl font-bold tracking-tight text-navy sm:text-5xl">{stat.value}</span>
              <span className="mt-2 block text-sm text-slate">{stat.label}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ───────────────────────── Section heading ───────────────────────── */

function SectionHeading({
  kicker,
  children,
  sub,
}: {
  kicker: string;
  children: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <Kicker>{kicker}</Kicker>
      <h2 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-navy sm:text-5xl">{children}</h2>
      {sub ? <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-slate">{sub}</p> : null}
    </div>
  );
}

/* ───────────────────────── What you get ───────────────────────── */

function WhatYouGet() {
  return (
    <section id="what-you-get" className="scroll-mt-20 px-4 py-24 sm:px-6 lg:px-8">
      <SectionHeading
        kicker="What you get"
        sub="Everything a listing film needs, made from the photos already on your listing."
      >
        One link in.
        <br />
        <Highlight>A finished film</Highlight> out.
      </SectionHeading>

      <div className="mx-auto mt-16 grid max-w-6xl gap-6 md:grid-cols-2">
        <FeatureCard
          label="Listing film"
          title="A cinematic walkthrough of your place"
          body="Your photos are graded and sequenced into a slow, warm walkthrough that feels like the stay itself, from arrival to the last room."
          visual={<FilmFormatsVisual />}
        />
        <FeatureCard
          label="Every room"
          title="Bedrooms and washrooms included"
          body="Guests want to know where they'll sleep and shower. Your film covers every bedroom and washroom in your photos, not just the hero shot."
          visual={<RoomsVisual />}
        />
        <FeatureCard
          label="Your closing line"
          title="End on your words"
          body="Finish the film with your own on-screen line, like your property name or a reason to book now."
          visual={<ClosingLineVisual />}
        />
        <FeatureCard
          label="Preview page"
          title="A private preview link"
          body="Watch your watermarked film on its own page before you decide. License the full master when you love it."
          visual={<PreviewVisual />}
        />
      </div>
    </section>
  );
}

function FeatureCard({
  label,
  title,
  body,
  visual,
}: {
  label: string;
  title: string;
  body: string;
  visual: ReactNode;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-sand-deep bg-cream">
      <div className="relative aspect-[16/10] overflow-hidden bg-navy">{visual}</div>
      <div className="p-7">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-coral-ink">{label}</p>
        <h3 className="mt-2 text-xl font-bold tracking-tight text-navy">{title}</h3>
        <p className="mt-2 text-sm leading-6 text-slate">{body}</p>
      </div>
    </article>
  );
}

function FilmFormatsVisual() {
  return (
    <div className="absolute inset-0 grid place-items-center p-6">
      <div className="flex items-end gap-4">
        <div className="relative aspect-video w-44 overflow-hidden rounded-xl ring-2 ring-white/15 sm:w-56">
          <Photo still={SHOWCASE.stills.aerialDusk} sizes="224px" />
        </div>
        <div className="relative aspect-[9/16] w-16 overflow-hidden rounded-xl ring-2 ring-white/15 sm:w-20">
          <Photo still={SHOWCASE.stills.greatRoom} sizes="80px" />
        </div>
      </div>
      <span className="absolute bottom-4 left-4 rounded-full bg-white/10 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-white">
        Post it anywhere
      </span>
    </div>
  );
}

function RoomsVisual() {
  const rooms = ["Living room", "Kitchen", "Primary bedroom", "Bedroom 2", "Washroom"];
  return (
    <div className="absolute inset-0">
      <Photo still={SHOWCASE.stills.primaryBedroom} sizes="(min-width: 768px) 50vw, 100vw" />
      <div aria-hidden="true" className="absolute inset-0 bg-navy-deep/70" />
    <div className="absolute inset-0 flex flex-col justify-center gap-2 px-6 py-4 sm:px-8">
      {rooms.map((room, i) => (
        <div key={room} className="flex items-center gap-3 rounded-xl bg-navy-deep/60 px-4 py-2 backdrop-blur-sm">
          <span
            aria-hidden="true"
            className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-aqua text-[0.65rem] font-bold text-navy-deep"
          >
            ✓
          </span>
          <span className="text-sm font-medium text-white">{room}</span>
          <span className="ml-auto text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-fog">
            Shot {String(i + 1).padStart(2, "0")}
          </span>
        </div>
      ))}
    </div>
    </div>
  );
}

function ClosingLineVisual() {
  return (
    <div className="absolute inset-0">
      <Photo still={SHOWCASE.stills.duskExterior} sizes="(min-width: 768px) 50vw, 100vw" />
      <div className="absolute inset-0 grid place-items-center bg-navy-deep/45 p-6 text-center">
        <div>
          <p className="text-2xl font-bold text-white drop-shadow sm:text-3xl">{DEFAULT_CLOSING_TEXT}</p>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-sand/90">
            Your line · your property
          </p>
        </div>
      </div>
    </div>
  );
}

function PreviewVisual() {
  return (
    <div className="absolute inset-0 grid place-items-center p-6">
      <div className="w-full max-w-sm overflow-hidden rounded-xl bg-cream shadow-2xl">
        <div className="flex items-center gap-1.5 border-b border-sand-deep px-3 py-2">
          <span className="h-2 w-2 rounded-full bg-coral" />
          <span className="h-2 w-2 rounded-full bg-sand-deep" />
          <span className="h-2 w-2 rounded-full bg-sand-deep" />
          <span className="ml-2 truncate rounded bg-sand px-2 py-0.5 text-[0.6rem] text-slate">
            tourcut…/preview/your-listing
          </span>
        </div>
        <div className="relative aspect-video">
          <Photo still={SHOWCASE.stills.hotTub} sizes="384px" />
          <span className="absolute right-2 top-2 flex items-center gap-1 rounded bg-navy-deep/60 px-1.5 py-0.5 text-[0.55rem] font-semibold text-white/90">
            <LogoMark className="h-3 w-3" /> PREVIEW
          </span>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5">
          <span className="text-[0.7rem] font-semibold text-navy">Your listing film</span>
          <span className="rounded-md bg-coral px-2 py-1 text-[0.6rem] font-bold text-navy-deep">License master</span>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── How it works ───────────────────────── */

function HowItWorks() {
  const steps = [
    {
      title: "Create your free account",
      body: "Add your Airbnb, VRBO or MLS link and 3 to 12 of your best photos. The ones already on your listing are perfect.",
    },
    {
      title: "We cut your film",
      body: "Your photos are graded, paced and cut into a walkthrough with your closing line at the end.",
    },
    {
      title: "Preview, then post",
      body: "Watch the watermarked preview in your account. License the 1080p master and post it to Instagram, TikTok, YouTube or your own site.",
    },
  ];
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-cream px-4 py-24 sm:px-6 lg:px-8">
      <SectionHeading kicker="How it works">
        Photos in.
        <br />
        <Highlight>Bookings out.</Highlight>
      </SectionHeading>

      <div className="mx-auto mt-14 max-w-4xl rounded-[1.75rem] bg-navy p-2.5 shadow-[0_40px_80px_-40px_rgba(11,37,64,0.55)] sm:p-3">
        <div className="rounded-[1.2rem] bg-white p-5 sm:p-8">
          <p className="text-center text-sm font-semibold text-navy">Paste your Airbnb listing</p>
          <div className="mx-auto mt-3 flex max-w-xl items-center gap-2 rounded-xl border border-dashed border-coral/60 bg-sand/60 px-4 py-3">
            <span aria-hidden="true" className="text-coral-ink">🔗</span>
            <span className="truncate text-sm text-slate">https://www.airbnb.com/rooms/12345678</span>
            <span className="ml-auto shrink-0 rounded-md bg-coral px-2.5 py-1 text-xs font-bold text-navy-deep">
              Fetch
            </span>
          </div>
          <div className="mt-6 grid grid-cols-4 gap-2">
            {LISTING_PHOTOS.map((still) => (
              <div key={still.src} className="relative aspect-[4/3] overflow-hidden rounded-lg">
                <Photo still={still} sizes="(min-width: 768px) 200px, 25vw" />
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-slate">
            {LISTING_PHOTOS.length} listing photos found · ready to cut
          </p>
        </div>
      </div>

      <ol className="mx-auto mt-16 grid max-w-5xl gap-10 md:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title} className="text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border-2 border-coral text-lg font-bold text-coral-ink">
              {i + 1}
            </span>
            <h3 className="mt-4 text-lg font-bold text-navy">{step.title}</h3>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-12 text-center">
        <a href="#get-started" className={btnPrimary}>
          Get my free film <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}

// Stills from the French River film stand in for a listing's photo set.
const LISTING_PHOTOS: Still[] = [
  SHOWCASE.stills.aerialDusk,
  SHOWCASE.stills.greatRoom,
  SHOWCASE.stills.primaryBedroom,
  SHOWCASE.stills.loftBedroom,
  SHOWCASE.stills.washroom,
  SHOWCASE.stills.coffee,
  SHOWCASE.stills.hotTub,
  SHOWCASE.stills.duskExterior,
];

/* ───────────────────────── Compare ───────────────────────── */

function Compare() {
  const rows: { label: string; shoot: ReactNode; tourcut: ReactNode }[] = [
    { label: "What you provide", shoot: "Access to the property", tourcut: "Your listing link" },
    { label: "Blocked nights for filming", shoot: "Usually, to stage and shoot", tourcut: "None" },
    { label: "Scheduling", shoot: "Book around guests and weather", tourcut: "Not needed" },
    { label: "Try before you pay", shoot: <Cross />, tourcut: <Check /> },
    { label: "New photos, new film", shoot: "Another visit", tourcut: "Re-cut from new photos" },
    { label: "Cost", shoot: "Shoot fee, plus travel", tourcut: `First film free, then ${DEFAULT_OFFER_PRICE}` },
  ];
  return (
    <section id="compare" className="scroll-mt-20 px-4 py-24 sm:px-6 lg:px-8">
      <SectionHeading kicker="Compare">
        Skip the shoot.
        <br />
        <Highlight>Keep the bookings.</Highlight>
      </SectionHeading>

      <div className="relative mx-auto mt-14 max-w-4xl overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-xs sm:text-sm">
          <caption className="sr-only">Hiring a videographer compared with TourCut</caption>
          <thead>
            <tr>
              <th scope="col" className="w-[32%] p-2.5 text-left sm:p-4" />
              <th scope="col" className="p-2.5 text-center text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-slate sm:p-4 sm:text-[0.68rem] sm:tracking-[0.2em]">
                Videographer shoot
              </th>
              <th
                scope="col"
                className="rounded-t-2xl border-x border-t border-sand-deep bg-white p-2.5 text-center text-base font-bold text-navy sm:p-4 sm:text-lg"
              >
                Tour<span className="text-coral-ink">cut</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const last = i === rows.length - 1;
              return (
                <tr key={row.label}>
                  <th scope="row" className="border-t border-sand-deep p-2.5 text-left font-medium text-navy sm:p-4">
                    {row.label}
                  </th>
                  <td className="border-t border-sand-deep p-2.5 text-center text-slate sm:p-4">{row.shoot}</td>
                  <td
                    className={`border-x border-t border-sand-deep bg-white p-2.5 text-center font-semibold text-navy sm:p-4 ${
                      last ? "rounded-b-2xl border-b" : ""
                    }`}
                  >
                    {row.tourcut}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Check() {
  return (
    <span className="inline-grid h-6 w-6 place-items-center rounded-full bg-aqua/20 text-aqua-ink">
      <span aria-hidden="true">✓</span>
      <span className="sr-only">Yes</span>
    </span>
  );
}

function Cross() {
  return (
    <span className="inline-grid h-6 w-6 place-items-center rounded-full bg-sand-deep text-slate">
      <span aria-hidden="true">✕</span>
      <span className="sr-only">No</span>
    </span>
  );
}

/* ───────────────────────── Why video ───────────────────────── */

function WhyVideo() {
  const reasons = [
    {
      title: "Stand out on socials",
      body: "Short video is how travellers scroll now. A film gives you something worth posting to Instagram, TikTok and YouTube.",
    },
    {
      title: "Drive direct bookings",
      body: "Put the film on your own booking site or link-in-bio so guests can find you outside the platform.",
    },
    {
      title: "Show the whole stay",
      body: "A walkthrough connects the rooms in a way a photo grid can't, so guests know exactly what they're booking.",
    },
  ];
  return (
    <section className="relative overflow-hidden bg-navy px-4 py-24 text-white sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_80%_0%,rgba(255,77,77,0.22),transparent_60%),radial-gradient(ellipse_50%_40%_at_0%_100%,rgba(0,194,184,0.14),transparent_60%)]"
      />
      <div className="relative mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="flex items-center justify-center gap-3 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-mist">
            <span aria-hidden="true" className="h-px w-6 bg-coral" />
            Why a listing film
            <span aria-hidden="true" className="h-px w-6 bg-coral" />
          </p>
          <h2 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            Photos get looked at.
            <br />
            <span className="text-coral">Films get shared.</span>
          </h2>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {reasons.map((reason) => (
            <div key={reason.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-7">
              <h3 className="text-lg font-bold">{reason.title}</h3>
              <p className="mt-2 text-sm leading-6 text-mist">{reason.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Every kind of stay ───────────────────────── */

type Stay = { src: string; alt: string; label: string; kind: string };
const STAYS: Stay[] = [
  { src: "/stays/dusk-cabin.webp", alt: "Black A-frame cabin among pines at blue hour, windows glowing", label: "A-frame cabin", kind: "Short-term rental" },
  { src: "/stays/lakeside-deck.webp", alt: "Lakeside deck with a stone fire pit and navy sofas at sunset", label: "Lakeside cottage", kind: "Airbnb · VRBO" },
  { src: "/stays/condo-city.webp", alt: "Condo living room with floor-to-ceiling windows and a city skyline at dusk", label: "City condo", kind: "MLS listing" },
  { src: "/stays/bedroom-view.webp", alt: "Bright bedroom with white linens opening to a lake view at sunrise", label: "Primary suite", kind: "Every bedroom" },
  { src: "/stays/kitchen.webp", alt: "Modern farmhouse kitchen with a marble island and brass pendants", label: "Chef's kitchen", kind: "For sale" },
  { src: "/stays/chalet.webp", alt: "Chalet great room with stone fireplace and snowy peaks through tall windows", label: "Mountain chalet", kind: "Ski season" },
  { src: "/stays/beach-house.webp", alt: "Beach house porch with white Adirondack chairs and an ocean view", label: "Beach house", kind: "Summer stay" },
  { src: "/stays/coffee.webp", alt: "Coffee pouring into a ceramic mug on an oak table by a window", label: "The cozy details", kind: "Close-ups" },
];

function StayTile({ stay, className = "", sizes }: { stay: Stay; className?: string; sizes: string }) {
  return (
    <figure className={`group relative overflow-hidden rounded-3xl bg-navy ${className}`}>
      <Image
        src={stay.src}
        alt={stay.alt}
        fill
        sizes={sizes}
        className="object-cover transition duration-[1.4s] ease-out group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-deep/80 via-navy-deep/5 to-transparent" />
      <span className="absolute left-4 top-4 rounded-full bg-navy-deep/45 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-md">
        {stay.kind}
      </span>
      <figcaption className="absolute inset-x-0 bottom-0 p-4 text-base font-bold text-white sm:p-5 sm:text-lg">
        {stay.label}
      </figcaption>
    </figure>
  );
}

function Stays() {
  return (
    <section id="stays" className="scroll-mt-20 bg-cream px-4 py-24 sm:px-6 lg:px-8">
      <SectionHeading
        kicker="Every kind of stay"
        sub="Cabins, cottages, condos and chalets: if it photographs well, it films beautifully. Vacation rentals and homes for sale alike."
      >
        From cottage
        <br />
        <Highlight>to condo.</Highlight>
      </SectionHeading>
      <div className="mx-auto mt-14 grid max-w-6xl auto-rows-[180px] grid-cols-2 gap-3 sm:auto-rows-[220px] sm:gap-4 lg:grid-cols-4">
        <StayTile stay={STAYS[0]} className="col-span-2 row-span-2" sizes="(min-width: 1024px) 50vw, 100vw" />
        <StayTile stay={STAYS[1]} className="col-span-2" sizes="(min-width: 1024px) 50vw, 100vw" />
        <StayTile stay={STAYS[2]} sizes="(min-width: 1024px) 25vw, 50vw" />
        <StayTile stay={STAYS[3]} sizes="(min-width: 1024px) 25vw, 50vw" />
        <StayTile stay={STAYS[4]} sizes="(min-width: 1024px) 25vw, 50vw" />
        <StayTile stay={STAYS[5]} className="lg:col-span-2" sizes="(min-width: 1024px) 50vw, 50vw" />
        <StayTile stay={STAYS[6]} sizes="(min-width: 1024px) 25vw, 50vw" />
        <StayTile stay={STAYS[7]} className="col-span-2 lg:col-span-4 lg:row-span-1" sizes="100vw" />
      </div>
      <p className="mx-auto mt-6 max-w-6xl text-center text-xs text-slate">
        Sample stays shown are illustrative. Your film is cut from your own listing photos.
      </p>
    </section>
  );
}

/* ───────────────────────── Add-ons ───────────────────────── */

function AddOns() {
  return (
    <section id="add-ons" className="scroll-mt-20 overflow-hidden px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className="lg:[&>p]:justify-start">
            <Kicker>Add-ons</Kicker>
          </div>
          <h2 className="mt-5 text-center text-4xl font-bold leading-[1.1] tracking-tight text-navy sm:text-5xl lg:text-left">
            One film.
            <br />
            <Highlight>Every feed.</Highlight>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-center text-base leading-7 text-slate lg:mx-0 lg:text-left">
            Your 1080p film is the master. Add a vertical cut for phones and an original score, made from the same
            shots, with no new shoot and no wait for a new film.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <AddOnCard
              price="$79"
              title="Vertical cut"
              tag="TikTok · Reels · Shorts"
              body="Every shot reframed to 1080x1920 with a slow, deliberate pan, plus a vertical closing card."
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                  <rect x="6" y="2" width="12" height="20" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M10 18h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              }
            />
            <AddOnCard
              price="$29"
              title="Original music"
              tag="Composed for your film"
              body="A warm, upscale instrumental composed for your film and added to both the 16:9 and vertical versions."
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                  <path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                  <circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
                  <circle cx="17" cy="16" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              }
            />
          </div>
          <p className="mt-5 text-center text-xs text-slate lg:text-left">Prices in CAD, per listing film. Add them from your account once your film is ready.</p>
        </div>

        <div className="relative mx-auto flex w-full max-w-md items-center justify-center py-6">
          <div aria-hidden="true" className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,77,77,0.25),transparent_65%)] blur-2xl" />
          <div className="relative aspect-video w-[78%] -rotate-3 overflow-hidden rounded-2xl shadow-[0_30px_60px_-30px_rgba(11,37,64,0.8)] ring-4 ring-white">
            <Image src="/stays/lakeside-deck.webp" alt="" fill sizes="340px" className="object-cover" />
            <span className="absolute left-3 top-3 rounded-full bg-navy-deep/70 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.16em] text-white">
              16:9 master
            </span>
          </div>
          <div className="relative -ml-[30%] mt-24 w-[46%] rotate-2 rounded-[2.2rem] border-[7px] border-navy bg-navy p-0.5 shadow-[0_40px_80px_-30px_rgba(11,37,64,0.9)]">
            <div className="absolute left-1/2 top-1.5 z-10 h-4 w-16 -translate-x-1/2 rounded-full bg-navy" aria-hidden="true" />
            <div className="relative aspect-[9/16] overflow-hidden rounded-[1.8rem]">
              <Image src="/stays/bath-tall.webp" alt="Vertical cut on a phone: a soaking tub beside a window at golden hour" fill sizes="200px" className="object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10">
                <p className="text-[0.7rem] font-bold leading-tight text-white">Your next getaway starts here.</p>
                <p className="mt-1 flex items-center gap-1 text-[0.55rem] text-white/80">
                  <span aria-hidden="true">♪</span> Original score · TourCut
                </p>
              </div>
              <span className="absolute right-2 top-7 rounded-full bg-coral px-2 py-0.5 text-[0.55rem] font-bold text-navy-deep">9:16</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function AddOnCard({ price, title, tag, body, icon }: { price: string; title: string; tag: string; body: string; icon: ReactNode }) {
  return (
    <article className="rounded-3xl border border-sand-deep bg-cream p-6 transition hover:-translate-y-0.5 hover:shadow-[0_24px_48px_-28px_rgba(11,37,64,0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="flex items-center justify-between">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy text-coral">{icon}</span>
        <span className="text-2xl font-bold tracking-tight text-navy">
          {price}
          <span className="ml-1 text-xs font-semibold text-slate">CAD</span>
        </span>
      </div>
      <h3 className="mt-4 text-lg font-bold text-navy">{title}</h3>
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-coral-ink">{tag}</p>
      <p className="mt-2 text-sm leading-6 text-slate">{body}</p>
    </article>
  );
}

/* ───────────────────────── Pricing ───────────────────────── */

function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 px-4 py-24 sm:px-6 lg:px-8">
      <SectionHeading kicker="Pricing" sub="See your film before you spend a dollar.">
        Simple, <Highlight>per listing</Highlight>.
      </SectionHeading>

      <div className="mx-auto mt-14 grid max-w-4xl gap-6 md:grid-cols-2">
        <PriceCard
          name="Free preview"
          price="$0"
          per="first film"
          points={[
            "One listing film from your Airbnb, VRBO or MLS link",
            "Watermarked preview on a private page",
            "Every bedroom and washroom included",
            "No card needed",
          ]}
          cta="Get my free film"
        />
        <PriceCard
          featured
          name="Full film"
          price={DEFAULT_OFFER_PRICE}
          per="per listing"
          points={[
            "Unwatermarked 1080p master MP4",
            "Your own closing line on screen",
            "Post it on socials, YouTube and your booking site",
            "Add a TikTok / Reels cut or music any time",
          ]}
          cta="Start with a free preview"
        />
      </div>
      <p className="mx-auto mt-8 max-w-xl text-center text-sm text-slate">
        Managing five or more listings, or co-hosting for owners?{" "}
        <a href="#get-started" className="font-semibold text-coral-ink underline underline-offset-4">
          Send us one link
        </a>{" "}
        and ask about portfolio pricing.
      </p>
    </section>
  );
}

function PriceCard({
  name,
  price,
  per,
  points,
  cta,
  featured = false,
}: {
  name: string;
  price: string;
  per: string;
  points: string[];
  cta: string;
  featured?: boolean;
}) {
  return (
    <article
      className={`relative flex flex-col rounded-3xl p-8 ${
        featured ? "bg-navy text-white shadow-[0_40px_80px_-40px_rgba(11,37,64,0.7)]" : "border border-sand-deep bg-cream text-navy"
      }`}
    >
      {featured ? (
        <span className="absolute -top-3 left-8 rounded-full bg-coral px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-navy-deep">
          Full master
        </span>
      ) : null}
      <h3 className={`text-sm font-semibold uppercase tracking-[0.18em] ${featured ? "text-mist" : "text-slate"}`}>
        {name}
      </h3>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="text-5xl font-bold tracking-tight">{price}</span>
        <span className={`text-sm ${featured ? "text-mist" : "text-slate"}`}>{per}</span>
      </p>
      <ul className="mt-6 grid gap-3 text-sm">
        {points.map((point) => (
          <li key={point} className="flex gap-3">
            <span
              aria-hidden="true"
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[0.65rem] font-bold ${
                featured ? "bg-coral text-navy-deep" : "bg-aqua/20 text-aqua-ink"
              }`}
            >
              ✓
            </span>
            <span className={featured ? "text-white" : "text-navy"}>{point}</span>
          </li>
        ))}
      </ul>
      <a
        href="#get-started"
        className={`mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold transition ${
          featured
            ? "bg-coral text-navy-deep hover:bg-coral-light"
            : "border border-navy/15 bg-white text-navy hover:border-navy/40"
        }`}
      >
        {cta} <span aria-hidden="true">→</span>
      </a>
    </article>
  );
}

/* ───────────────────────── FAQ ───────────────────────── */

const FAQS: { q: string; a: string }[] = [
  {
    q: "What do I need to send you?",
    a: "A free account, the link to your Airbnb, VRBO or MLS listing and 3 to 12 photos of your place. For Airbnb we can grab the photos from your listing for you. We never change the property itself.",
  },
  {
    q: "Does anyone need to visit my property?",
    a: "No. There's no shoot, so you never block nights, move guests or clean up for a camera crew.",
  },
  {
    q: "Which rooms end up in the film?",
    a: "Your film covers every bedroom and washroom in your listing photos, along with the living spaces and outdoor areas. Better photos make a better film.",
  },
  {
    q: "What's the difference between the preview and the full film?",
    a: `The free preview is a watermarked 720p cut with no sound, and it plays on a private page. The full film (${DEFAULT_OFFER_PRICE}) is the unwatermarked 1080p master MP4 that you can post anywhere.`,
  },
  {
    q: "Where can I use my film?",
    a: "Anywhere you market your stay: Instagram, TikTok, YouTube, Facebook, your direct-booking website or an email to past guests.",
  },
  {
    q: "I host on VRBO or sell homes. Can TourCut help?",
    a: "Yes. Pick VRBO or MLS when you request your film and paste your listing link. Some of those sites block automatic photo import, so you may need to add your photos yourself. It takes about a minute.",
  },
  {
    q: "Can I get a vertical version for TikTok and Reels?",
    a: "Yes. Once your 1080p film is ready, add the vertical cut and we reframe every shot to 1080x1920 with a slow pan, so nothing important falls off the edge of a phone screen. You can also add an original music track to both versions.",
  },
  {
    q: "I manage several properties. Is there a better rate?",
    a: "Yes. If you host or co-host five or more listings, request a free film for one of them and ask about portfolio pricing.",
  },
];

function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 bg-cream px-4 py-24 sm:px-6 lg:px-8">
      <SectionHeading kicker="FAQ">
        Common <Highlight>questions</Highlight>
      </SectionHeading>
      <div className="mx-auto mt-12 max-w-3xl divide-y divide-sand-deep border-y border-sand-deep">
        {FAQS.map((item) => (
          <details key={item.q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left text-base font-semibold text-navy [&::-webkit-details-marker]:hidden">
              {item.q}
              <span
                aria-hidden="true"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-sand-deep text-coral-ink transition group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── Get started (form) ───────────────────────── */

function GetStarted() {
  return (
    <section id="get-started" className="relative scroll-mt-16 overflow-hidden bg-navy-deep px-4 py-24 sm:px-6 lg:px-8">
      <Image src={SHOWCASE.stills.aerialDusk.src} alt="" fill sizes="100vw" className="object-cover opacity-60" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-navy-deep/80 via-navy-deep/60 to-navy-deep/90" />
      <div className="relative mx-auto max-w-3xl text-center text-white">
        <h2 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
          Ready to be the listing
          <br />
          <span className="text-coral">with a film?</span>
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-base leading-7 text-mist">
          Create a free account, add your Airbnb, VRBO or MLS link and a few photos, and we&apos;ll cut your first film free: a watermarked preview in your account.
        </p>
        <div className="mx-auto mt-10 max-w-2xl rounded-3xl border border-white/10 bg-navy/70 p-6 backdrop-blur-md sm:p-8">
          <HostAuthForm tone="dark" withListing />
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Footer ───────────────────────── */

function SiteFooter() {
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
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm text-slate">
          <a href="#how-it-works" className="hover:text-navy">How it works</a>
          <a href="#pricing" className="hover:text-navy">Pricing</a>
          <a href="#what-you-get" className="hover:text-navy">What you get</a>
          <a href="#faq" className="hover:text-navy">FAQ</a>
          <a href="#compare" className="hover:text-navy">Compare</a>
          <Link href="/brand" className="hover:text-navy">Brand guide</Link>
        </nav>
      </div>
      <p className="mx-auto mt-10 max-w-6xl border-t border-sand-deep pt-6 text-xs text-slate">
        © TourCut. Airbnb is a trademark of Airbnb, Inc. Vrbo is a trademark of Expedia, Inc. MLS® and REALTOR® are
        trademarks controlled by The Canadian Real Estate Association (CREA) and the National Association of REALTORS®.
        TourCut is not affiliated with or endorsed by any of them. Photos of sample stays are illustrative.
      </p>
    </footer>
  );
}
