"use client";

import { useId, useState } from "react";
import { validateApprove } from "@/lib/approve";
import {
  DEFAULT_OFFER_PRICE,
  MAX_HOST_EMAIL,
  MAX_HOST_NAME,
  MAX_OFFER_PRICE,
  MAX_PITCH_NOTES,
} from "@/lib/constants";
import type { ListingVideoJob } from "@/lib/types";

type ApprovePitchProps = {
  job: ListingVideoJob;
  onUpdated: (job: ListingVideoJob) => void;
};

const inputClass =
  "mt-2 w-full border border-coral/30 bg-navy-deep px-3 py-3 text-sm text-white outline-none placeholder:text-fog/60";

export function ApprovePitch({ job, onUpdated }: ApprovePitchProps) {
  const fieldId = useId();
  const [hostName, setHostName] = useState(job.host_name ?? "");
  const [hostEmail, setHostEmail] = useState(job.host_email ?? "");
  const [offerPrice, setOfferPrice] = useState(job.offer_price || DEFAULT_OFFER_PRICE);
  const [pitchNotes, setPitchNotes] = useState(job.pitch_notes ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(job.approval_status === "pending");

  const slug = job.preview_slug;
  const previewPath = slug ? `/preview/${encodeURIComponent(slug)}` : null;
  const redraft = job.approval_status !== "pending";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = {
      host_name: hostName,
      host_email: hostEmail,
      offer_price: offerPrice,
      pitch_notes: pitchNotes,
    };
    const validated = validateApprove(payload);
    if (!validated.ok) {
      setError(validated.error);
      setMessage(null);
      return;
    }

    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`/api/jobs/${job.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as {
        job?: ListingVideoJob;
        previewUrl?: string;
        notice?: string;
        error?: string;
      } | null;

      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok || !body?.job) {
        setError(body?.error ?? "The studio could not save this approval.");
        return;
      }

      onUpdated(body.job);
      setHostName(body.job.host_name ?? "");
      setHostEmail(body.job.host_email ?? "");
      setOfferPrice(body.job.offer_price || DEFAULT_OFFER_PRICE);
      setPitchNotes(body.job.pitch_notes ?? "");
      setCopied(false);
      setMessage(body.notice ?? "Approved. The preview link is ready for the host.");
    } catch {
      setError("The studio could not be reached. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function copyPreviewLink() {
    if (!previewPath) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${previewPath}`);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError("The link could not be copied. Open the preview and copy the address.");
    }
  }

  return (
    <section className="mt-5 border border-coral/25 bg-navy-deep/40" aria-label="Approve and pitch">
      {previewPath ? (
        <div className="flex flex-col gap-3 border-b border-coral/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 truncate text-xs text-fog">{previewPath}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copyPreviewLink()}
              className="inline-flex min-h-11 items-center justify-center border border-coral/50 px-3 text-xs font-semibold uppercase tracking-[0.14em] text-coral hover:border-coral hover:bg-coral/10"
            >
              {copied ? "Copied" : "Copy Preview Link"}
            </button>
            <a
              href={previewPath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center justify-center border border-coral bg-coral px-3 text-xs font-semibold uppercase tracking-[0.14em] text-navy-deep hover:bg-coral-light"
            >
              Open Preview
            </a>
          </div>
        </div>
      ) : null}
      {copyError ? (
        <p role="status" className="border-b border-coral/20 px-4 py-3 text-xs text-danger">
          {copyError}
        </p>
      ) : null}

      <details
        className="group"
        open={expanded}
        onToggle={(event) => setExpanded(event.currentTarget.open)}
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-coral [&::-webkit-details-marker]:hidden">
          Approve &amp; Pitch
          <span aria-hidden="true" className="text-fog group-open:rotate-45">
            +
          </span>
        </summary>
        <form onSubmit={onSubmit} className="space-y-4 border-t border-coral/20 px-4 py-4">
          <label className="block" htmlFor={`${fieldId}-host-name`}>
            <span className="label-kicker">Host / Owner Name</span>
            <input
              id={`${fieldId}-host-name`}
              name="host_name"
              type="text"
              autoComplete="name"
              maxLength={MAX_HOST_NAME}
              value={hostName}
              onChange={(event) => setHostName(event.target.value)}
              className={inputClass}
              placeholder="Alex Rivera"
            />
          </label>

          <label className="block" htmlFor={`${fieldId}-host-email`}>
            <span className="label-kicker">Host Email</span>
            <input
              id={`${fieldId}-host-email`}
              name="host_email"
              type="email"
              autoComplete="email"
              inputMode="email"
              maxLength={MAX_HOST_EMAIL}
              value={hostEmail}
              onChange={(event) => setHostEmail(event.target.value)}
              spellCheck={false}
              className={inputClass}
              placeholder="Optional"
            />
            <span className="mt-2 block text-xs leading-5 text-fog">
              If left blank, Pivot will search for a public business email or prepare an Airbnb message.
            </span>
          </label>

          <label className="block" htmlFor={`${fieldId}-offer-price`}>
            <span className="label-kicker">Offer Price</span>
            <input
              id={`${fieldId}-offer-price`}
              name="offer_price"
              type="text"
              maxLength={MAX_OFFER_PRICE}
              value={offerPrice}
              onChange={(event) => setOfferPrice(event.target.value)}
              className={inputClass}
              placeholder={DEFAULT_OFFER_PRICE}
            />
          </label>

          <label className="block" htmlFor={`${fieldId}-pitch-notes`}>
            <span className="flex items-center justify-between gap-3">
              <span className="label-kicker">Pitch Notes</span>
              <span className="text-xs text-fog">Optional</span>
            </span>
            <textarea
              id={`${fieldId}-pitch-notes`}
              name="pitch_notes"
              rows={3}
              maxLength={MAX_PITCH_NOTES}
              value={pitchNotes}
              onChange={(event) => setPitchNotes(event.target.value)}
              className={`${inputClass} resize-y leading-6`}
              placeholder="Mention the lake path and the new cedar sauna."
            />
          </label>

          {error ? (
            <p role="alert" className="border border-danger/40 bg-danger/10 px-3 py-3 text-sm text-mist">
              {error}
            </p>
          ) : null}
          {message ? (
            <p role="status" className="border border-coral/30 bg-coral/10 px-3 py-3 text-sm leading-6 text-mist">
              {message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-12 w-full items-center justify-center bg-coral px-5 text-sm font-semibold uppercase tracking-[0.16em] text-navy-deep transition hover:bg-coral-light disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Saving…" : redraft ? "Re-draft Pitch" : "Approve & Draft Pitch"}
          </button>
        </form>
      </details>
    </section>
  );
}
