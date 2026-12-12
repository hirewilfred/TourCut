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
  processing: "In progress",
  ready: "Ready",
  failed: "Failed",
};

const STATUS_CLASS: Record<JobStatus, string> = {
  queued: "border-gold/40 bg-gold/10 text-gold",
  processing: "border-amber/40 bg-amber/10 text-amber",
  ready: "border-sage/40 bg-sage/10 text-sage",
  failed: "border-rust/40 bg-rust/10 text-rust",
};

const APPROVAL_LABEL: Record<ApprovalStatus, string> = {
  pending: "Pending Review",
  approved: "Approved",
  pitch_drafted: "Pitch Drafted",
  sent: "Sent",
};

const APPROVAL_CLASS: Record<ApprovalStatus, string> = {
  pending: "border-gold/40 bg-gold/10 text-gold",
  approved: "border-sage/40 bg-sage/10 text-sage",
  pitch_drafted: "border-amber/40 bg-amber/10 text-amber",
  sent: "border-gold-bright/40 bg-gold-bright/10 text-gold-bright",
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
    <article className="border border-gold/25 bg-ink/50 p-4 sm:p-5">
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
        <p className="text-[0.68rem] uppercase tracking-[0.16em] text-mist">
          {listingTypeLabel(job)}
          {duration ? ` · ${duration}` : ""}
        </p>
      </div>

      <div className="mt-4">
        {heading.eyebrow ? (
          <p className="label-kicker">{heading.eyebrow}</p>
        ) : null}
        <h3 className="font-display text-3xl leading-tight text-alabaster">
          {heading.title}
        </h3>
        <p className="mt-1 text-sm text-ivory/85">
          {job.location?.trim() || "Location pending"}
        </p>
      </div>

      {listingUrl ? (
        <a
          href={listingUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block max-w-full truncate text-sm text-gold underline decoration-gold/40 underline-offset-4"
        >
          {shortListingUrl(listingUrl)}
        </a>
      ) : null}

      {job.status === "ready" && videoUrl ? (
        <div className="mt-4">
          <div className="border border-gold/40 bg-black p-1">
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
              className="inline-flex min-h-11 items-center justify-center border border-gold bg-gold px-4 text-xs font-semibold uppercase tracking-[0.16em] text-ink hover:bg-gold-bright disabled:opacity-60"
            >
              {downloading ? "Saving…" : "Download MP4"}
            </button>
            {downloadError ? (
              <a
                href={videoUrl}
                className="text-sm text-gold underline decoration-gold/40 underline-offset-4"
              >
                Open MP4
              </a>
            ) : null}
          </div>
          {downloadError ? (
            <p className="mt-2 text-xs text-rust">{downloadError}</p>
          ) : null}
        </div>
      ) : null}

      {job.status === "ready" && !videoUrl ? (
        <p className="mt-4 border border-gold/20 px-3 py-3 text-sm text-ivory/80">
          This reel is marked ready, and the MP4 has not been attached yet.
        </p>
      ) : null}

      {job.status === "ready" ? (
        <ApprovePitch job={job} onUpdated={onJobUpdated} />
      ) : null}

      <figure className="mt-5 border-l border-gold/50 pl-3">
        <blockquote className="font-display text-xl italic leading-snug text-ivory">
          “{job.closing_text}”
        </blockquote>
        <figcaption className="mt-3">
          <span className="inline-flex border border-gold/30 px-2.5 py-1 text-[0.68rem] uppercase tracking-[0.14em] text-gold">
            {job.include_all_rooms
              ? "All bedrooms & washrooms"
              : "Featured rooms only"}
          </span>
        </figcaption>
      </figure>

      {job.notes ? (
        <p className="mt-4 text-sm leading-6 text-ivory/75">
          <span className="label-kicker mr-2">Notes</span>
          {job.notes}
        </p>
      ) : null}

      {job.status === "failed" ? (
        <p role="status" className="mt-4 border border-rust/40 bg-rust/10 px-3 py-3 text-sm text-ivory">
          {job.error_message ?? "The render failed without a detail from Pivot."}
        </p>
      ) : null}

      <dl className="mt-5 grid grid-cols-1 gap-1 text-xs text-mist sm:grid-cols-2">
        <div>
          <dt className="uppercase tracking-[0.14em]">Commissioned</dt>
          <dd className="mt-0.5 text-ivory/80">
            <time dateTime={job.created_at}>{formatStamp(job.created_at) ?? "—"}</time>
          </dd>
        </div>
        <div>
          <dt className="uppercase tracking-[0.14em]">Updated</dt>
          <dd className="mt-0.5 text-ivory/80">
            <time dateTime={job.updated_at}>{formatStamp(job.updated_at) ?? "—"}</time>
          </dd>
        </div>
        {job.completed_at ? (
          <div className="sm:col-span-2">
            <dt className="uppercase tracking-[0.14em]">Finished</dt>
            <dd className="mt-0.5 text-ivory/80">
              <time dateTime={job.completed_at}>{formatStamp(job.completed_at)}</time>
            </dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}
