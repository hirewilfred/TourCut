"use client";

import { useEffect, useRef, useState } from "react";
import { SHOWCASE } from "@/lib/showcase";

/**
 * Hero: a real TourCut film in a device frame. Autoplays muted on loop
 * (browsers only allow muted autoplay); a button turns the sound on.
 * Respects prefers-reduced-motion by not autoplaying.
 */
export function HeroFilm() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) {
      video.play().catch(() => setPlaying(false));
    }
  }, []);

  function toggleSound() {
    const video = videoRef.current;
    if (!video) return;
    const next = !muted;
    video.muted = next;
    setMuted(next);
    if (!next && video.paused) {
      video.currentTime = 0;
      video.play().catch(() => undefined);
    }
  }

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => undefined);
    else video.pause();
  }

  return (
    <figure className="mx-auto w-full max-w-5xl">
      <div className="rounded-[1.75rem] bg-navy p-2.5 shadow-[0_40px_80px_-40px_rgba(11,37,64,0.65)] sm:p-3">
        <div className="relative aspect-video overflow-hidden rounded-[1.2rem] bg-navy-deep">
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            src={SHOWCASE.film}
            poster={SHOWCASE.poster}
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={`TourCut film of the ${SHOWCASE.title} in ${SHOWCASE.location}`}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-navy-deep/70 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-white backdrop-blur sm:left-5 sm:top-5">
            Real TourCut film
          </span>
          <div className="absolute bottom-3 right-3 flex gap-2 sm:bottom-5 sm:right-5">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? "Pause film" : "Play film"}
              className="grid h-10 w-10 place-items-center rounded-full bg-navy-deep/70 text-white backdrop-blur transition hover:bg-navy-deep"
            >
              {playing ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M7 4.8v14.4c0 .9 1 1.5 1.8 1l11.2-7.2c.7-.5.7-1.5 0-2L8.8 3.8C8 3.3 7 3.9 7 4.8Z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={!muted}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-coral px-4 text-xs font-bold text-navy-deep shadow-[0_10px_24px_-10px_rgba(255,77,77,0.9)] transition hover:bg-coral-light"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                {muted ? <path d="m22 9-6 6M16 9l6 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />}
              </svg>
              {muted ? "Sound on" : "Mute"}
            </button>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 flex flex-col items-center gap-1 text-center sm:flex-row sm:justify-center sm:gap-3">
        <span className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-slate">
          {SHOWCASE.title} · {SHOWCASE.location}
        </span>
        <a
          href={SHOWCASE.listingUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-coral-ink underline underline-offset-4"
        >
          See the listing on Airbnb ↗
        </a>
      </figcaption>
    </figure>
  );
}
