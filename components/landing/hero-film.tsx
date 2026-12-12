import { DEFAULT_CLOSING_TEXT } from "@/lib/constants";
import { DuskScene } from "@/components/landing/dusk-scene";

/**
 * Hero "film" in a device frame. Set NEXT_PUBLIC_HERO_FILM_URL to an MP4 of a
 * real TourCut film (for example a ready film from the listing-videos bucket)
 * and it autoplays muted on loop. Until then an illustrated poster is shown.
 */
export function HeroFilm() {
  const filmUrl = process.env.NEXT_PUBLIC_HERO_FILM_URL?.trim();

  return (
    <figure className="mx-auto w-full max-w-5xl">
      <div className="rounded-[1.75rem] bg-navy p-2.5 shadow-[0_40px_80px_-40px_rgba(11,37,64,0.65)] sm:p-3">
        <div className="relative aspect-video overflow-hidden rounded-[1.2rem] bg-navy-deep">
          {filmUrl ? (
            <video
              className="h-full w-full object-cover"
              src={filmUrl}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="Sample TourCut listing film"
            />
          ) : (
            <>
              <DuskScene className="h-full w-full" />
              {/* Player chrome over the poster */}
              <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/70 via-transparent to-transparent" />
              <span className="absolute left-4 top-4 rounded-full bg-navy-deep/70 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-white backdrop-blur sm:left-6 sm:top-6">
                Sample film · 1080p
              </span>
              <span
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-coral shadow-[0_12px_30px_-8px_rgba(255,77,77,0.7)] sm:h-20 sm:w-20"
              >
                <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7 fill-navy-deep sm:h-8 sm:w-8">
                  <path d="M7 4.8v14.4c0 .9 1 1.5 1.8 1l11.2-7.2c.7-.5.7-1.5 0-2L8.8 3.8C8 3.3 7 3.9 7 4.8Z" />
                </svg>
              </span>
              <div className="absolute inset-x-4 bottom-4 sm:inset-x-6 sm:bottom-6">
                <p className="text-center text-sm font-semibold text-white drop-shadow sm:text-xl">
                  {DEFAULT_CLOSING_TEXT}
                </p>
                <div aria-hidden="true" className="relative mt-3 h-1 overflow-hidden rounded-full bg-white/25">
                  <span className="absolute inset-y-0 left-0 w-[62%] rounded-full bg-coral" />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <figcaption className="mt-4 text-center text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-slate">
        Every frame is cut from the listing&apos;s own photos
      </figcaption>
    </figure>
  );
}
