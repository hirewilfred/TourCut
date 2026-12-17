"use client";

import { useState } from "react";
import { ApprovePitch } from "@/components/approve-pitch";
import {
  downloadFilename,
  formatDuration,
  formatStamp,
  jobHeading,
  listingTypeLabel,
  safeHttpUrl,
  shortListingUrl,
} from "@/lib/format";
import type { ApprovalStatus, JobStatus, ListingVideoJob } from "@/lib/types";

const STATUS_LABEL: Record<JobStatus, string> = {
  queued: "Queued",
  processing: "Rendering",
  ready: "Ready",
  failed: "Failed",
  cancelled: "Cancelled",
};

const STATUS_CLASS: Record<JobStatus, string> = {
  queued: "border-coral/40 bg-coral/10 text-coral",
  processing: "border-amber/40 bg-amber/10 text-amber",
  ready: "border-aqua/40 bg-aqua/10 text-aqua",
  failed: "border-danger/40 bg-danger/10 text-danger",
  cancelled: "border-white/20 bg-white/5 text-fog",
};

const APPROVAL_LABEL: Record<ApprovalStatus, string> = {
  pending: "Pending Review",
  approved: "Approved",
  pitch_drafted: "Pitch Drafted",
  sent: "Sent",
};

const APPROVAL_CLASS: Record<ApprovalStatus, string> = {
  pending: "border-coral/40 bg-coral/10 text-coral",
  approved: "border-aqua/40 bg-aqua/10 text-aqua",
  pitch_drafted: "border-amber/40 bg-amber/10 text-amber",
  sent: "border-coral-light/40 bg-coral-light/10 text-coral-light",
};

export function JobCard({
  job,
  onJobUpdated,
}: {
  job: ListingVideoJob;
  onJobUpdated: (job: ListingVideoJob) => void;
}) {
  const heading = jobHeading(job);
  const listingUrl = safeHttpUrl(job.listing_url);
  const videoUrl = safeHttpUrl(job.video_url);
  const poster = safeHttpUrl(job.thumbnail_url);
  const duration = formatDuration(job.duration_seconds);
  const isPhotos = job.tier === "photos";
  const enhanced = job.enhanced_photos
    .map((url) => safeHttpUrl(url))
    .filter((url): url is string => Boolean(url));
  const zipUrl = safeHttpUrl(job.download_url);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  async function onDownload() {
    if (!videoUrl) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const response = await fetch(videoUrl);
      if (!response.ok) throw new Error("download failed");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = downloadFilename(job);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setDownloadError("The file could not be saved from the browser.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <article className="border border-coral/25 bg-navy-deep/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 border px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] ${STATUS_CLASS[job.status]}`}
          >
            {job.status === "processing" ? (
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber motion-reduce:hidden" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
              </span>
            ) : null}
            {STATUS_LABEL[job.status]}
          </span>
          {job.status === "ready" ? (
            <span
              className={`inline-flex items-center border px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] ${APPROVAL_CLASS[job.approval_status]}`}
            >
              {APPROVAL_LABEL[job.approval_status]}
            </span>
          ) : null}
        </div>
        <p className="text-[0.68rem] uppercase tracking-[0.16em] text-fog">
          {listingTypeLabel(job)}
          {` · ${
            job.tier === "preview"
              ? "Free preview"
              : isPhotos
                ? "Enhanced photos"
                : job.tier === "vertical"
                  ? "Vertical cut add-on"
                  : job.tier === "music"
                    ? "Music add-on"
                    : "Full film"
          }`}
          {job.photo_paths.length ? ` · ${job.photo_paths.length} photos` : ""}
          {duration ? ` · ${duration}` : ""}
        </p>
      </div>

      <div className="mt-4">
        {heading.eyebrow ? (
          <p className="label-kicker">{heading.eyebrow}</p>
        ) : null}
        <h3 className="font-display font-bold text-3xl leading-tight text-white">
          {heading.title}
        </h3>
        <p className="mt-1 text-sm text-mist/85">
          {job.location?.trim() || "Location pending"}
        </p>
      </div>

      {listingUrl ? (
        <a
          href={listingUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block max-w-full truncate text-sm text-coral underline decoration-coral/40 underline-offset-4"
        >
          {shortListingUrl(listingUrl)}
        </a>
      ) : null}

      {!isPhotos && job.status === "ready" && videoUrl ? (
        <div className="mt-4">
          <div className="border border-coral/40 bg-black p-1">
            <video
              controls
              playsInline
              preload="metadata"
              poster={poster ?? undefined}
              src={videoUrl}
              className="aspect-video w-full bg-black"
            >
              <a href={videoUrl}>Play the reel</a>
            </video>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void onDownload()}
              disabled={downloading}
              className="inline-flex min-h-11 items-center justify-center border border-coral bg-coral px-4 text-xs font-semibold uppercase tracking-[0.16em] text-navy-deep hover:bg-coral-light disabled:opacity-60"
            >
              {downloading ? "Saving…" : "Download MP4"}
            </button>
            {downloadError ? (
              <a
                href={videoUrl}
                className="text-sm text-coral underline decoration-coral/40 underline-offset-4"
              >
                Open MP4
              </a>
            ) : null}
          </div>
          {downloadError ? (
            <p className="mt-2 text-xs text-danger">{downloadError}</p>
          ) : null}
        </div>
      ) : null}

      {isPhotos && job.status === "ready" ? (
        <div className="mt-4">
          {enhanced.length ? (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {enhanced.map((url, index) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="block border border-coral/30 bg-black p-0.5 hover:border-coral"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Enhanced photo ${index + 1}`}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border border-coral/20 px-3 py-3 text-sm text-mist/80">
              These photos are marked ready, and no files have been attached
              yet.
            </p>
          )}
          {zipUrl ? (
            <a
              href={zipUrl}
              className="mt-3 inline-flex min-h-11 items-center justify-center border border-coral bg-coral px-4 text-xs font-semibold uppercase tracking-[0.16em] text-navy-deep hover:bg-coral-light"
            >
              Download all (ZIP)
            </a>
          ) : null}
          <p className="mt-2 text-xs text-fog">
            Tap a photo to open the full-size file.
          </p>
        </div>
      ) : null}

      {!isPhotos && job.status === "ready" && !videoUrl ? (
        <p className="mt-4 border border-coral/20 px-3 py-3 text-sm text-mist/80">
          This reel is marked ready, and the MP4 has not been attached yet.
        </p>
      ) : null}

      {!isPhotos && job.status === "ready" ? (
        <ApprovePitch job={job} onUpdated={onJobUpdated} />
      ) : null}

      {!isPhotos ? (
        <figure className="mt-5 border-l border-coral/50 pl-3">
          <blockquote className="font-display font-bold text-xl font-semibold leading-snug text-mist">
            “{job.closing_text}”
          </blockquote>
          <figcaption className="mt-3">
            <span className="inline-flex border border-coral/30 px-2.5 py-1 text-[0.68rem] uppercase tracking-[0.14em] text-coral">
              {job.include_all_rooms
                ? "All bedrooms & washrooms"
                : "Featured rooms only"}
            </span>
          </figcaption>
        </figure>
      ) : null}

      {job.notes ? (
        <p className="mt-4 text-sm leading-6 text-mist/75">
          <span className="label-kicker mr-2">Notes</span>
          {job.notes}
        </p>
      ) : null}

      {job.status === "failed" ? (
        <p
          role="status"
          className="mt-4 border border-danger/40 bg-danger/10 px-3 py-3 text-sm text-mist"
        >
          {job.error_message ??
            "The render failed without a detail from the worker."}
        </p>
      ) : null}

      <dl className="mt-5 grid grid-cols-1 gap-1 text-xs text-fog sm:grid-cols-2">
        <div>
          <dt className="uppercase tracking-[0.14em]">Commissioned</dt>
          <dd className="mt-0.5 text-mist/80">
            <time dateTime={job.created_at}>
              {formatStamp(job.created_at) ?? "—"}
            </time>
          </dd>
        </div>
        <div>
          <dt className="uppercase tracking-[0.14em]">Updated</dt>
          <dd className="mt-0.5 text-mist/80">
            <time dateTime={job.updated_at}>
              {formatStamp(job.updated_at) ?? "—"}
            </time>
          </dd>
        </div>
        {job.completed_at ? (
          <div className="sm:col-span-2">
            <dt className="uppercase tracking-[0.14em]">Finished</dt>
            <dd className="mt-0.5 text-mist/80">
              <time dateTime={job.completed_at}>
                {formatStamp(job.completed_at)}
              </time>
            </dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}
