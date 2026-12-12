"use client";

import { useState } from "react";
import { validateCommission } from "@/lib/commission";
import { DEFAULT_CLOSING_TEXT, MAX_CLOSING_TEXT, MAX_NOTES } from "@/lib/constants";
import type { ListingVideoJob } from "@/lib/types";

type CommissionFormProps = {
  onQueued: (jobs: ListingVideoJob[], notice: string | null) => void;
};

export function CommissionForm({ onQueued }: CommissionFormProps) {
  const [listingUrls, setListingUrls] = useState("");
  const [closingText, setClosingText] = useState(DEFAULT_CLOSING_TEXT);
  const [includeAllRooms, setIncludeAllRooms] = useState(true);
  const [notes, setNotes] = useState("");
  const [details, setDetails] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = {
      listing_type: "airbnb" as const,
      listing_urls: listingUrls,
      closing_text: closingText,
      include_all_rooms: includeAllRooms,
      notes,
    };
    const validated = validateCommission(payload);
    if (!validated.ok) {
      setError(validated.error);
      setDetails(validated.details);
      return;
    }

    setPending(true);
    setError(null);
    setDetails([]);
    try {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as {
        jobs?: ListingVideoJob[];
        notice?: string | null;
        error?: string;
        details?: string[];
      } | null;

      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok || !body?.jobs) {
        setError(body?.error ?? "The studio could not queue this film.");
        setDetails(body?.details ?? []);
        return;
      }

      onQueued(body.jobs, body.notice ?? null);
      setListingUrls("");
      setNotes("");
      setClosingText(validated.value.closing_text);
    } catch {
      setError("The studio could not be reached. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="border border-coral/30 bg-navy/90 p-5 sm:p-7"
    >
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-display text-2xl font-bold text-coral">01</p>
        <p className="label-kicker">Commission</p>
      </div>
      <h1 className="mt-2 font-display font-bold text-4xl leading-[1.05] text-white sm:text-5xl">
        New film commission
      </h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-mist/80">
        Paste one or more Airbnb listings. Pivot cuts the walkthrough, grades
        the stills, and returns a finished reel to this bay.
      </p>

      <fieldset className="mt-8">
        <legend className="label-kicker">Listing type</legend>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed="true"
            className="min-h-24 border border-coral bg-coral/10 px-3 py-3 text-left"
          >
            <span className="label-kicker">Active</span>
            <span className="mt-2 block font-display font-bold text-3xl leading-none text-white">
              Airbnb
            </span>
          </button>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="min-h-24 cursor-not-allowed border border-coral/20 bg-navy-deep/40 px-3 py-3 text-left opacity-70"
          >
            <span className="text-[0.68rem] font-medium uppercase tracking-[0.18em] text-fog">
              Coming soon
            </span>
            <span className="mt-2 block font-display font-bold text-[1.65rem] leading-none text-mist/80">
              Real Estate
              <span className="mt-1 block text-lg text-fog">/ MLS</span>
            </span>
          </button>
        </div>
      </fieldset>

      <label className="mt-6 block">
        <span className="label-kicker">Airbnb listing URLs</span>
        <textarea
          name="listing_urls"
          required
          rows={5}
          value={listingUrls}
          onChange={(event) => setListingUrls(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.currentTarget.form?.requestSubmit();
            }
          }}
          spellCheck={false}
          placeholder={"https://www.airbnb.com/rooms/12345678\nhttps://www.airbnb.co.uk/rooms/87654321"}
          className="mt-2 w-full resize-y border border-coral/30 bg-navy-deep px-3 py-3 text-sm leading-6 text-white outline-none placeholder:text-fog/60"
        />
        <span className="mt-2 block text-xs leading-5 text-fog">
          One URL per line. Each must be https:// on an airbnb.* host.
        </span>
      </label>

      <label className="mt-6 block">
        <span className="flex items-center justify-between gap-3">
          <span className="label-kicker">Closing on-screen text</span>
          <span className="text-xs text-fog">
            {closingText.trim().length}/{MAX_CLOSING_TEXT}
          </span>
        </span>
        <input
          name="closing_text"
          type="text"
          maxLength={MAX_CLOSING_TEXT}
          value={closingText}
          onChange={(event) => setClosingText(event.target.value)}
          className="mt-2 w-full border border-coral/30 bg-navy-deep px-3 py-3 text-sm text-white outline-none"
        />
      </label>

      <div className="mt-6 flex items-start justify-between gap-4 border border-coral/20 bg-navy-deep/40 px-3 py-3">
        <div>
          <p className="text-sm text-white">Include all bedrooms &amp; washrooms</p>
          <p className="mt-1 text-xs leading-5 text-fog">
            {includeAllRooms
              ? "Every bedroom and washroom is in the cut."
              : "The cut stays on the hero spaces."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={includeAllRooms}
          aria-label="Include all bedrooms and washrooms"
          onClick={() => setIncludeAllRooms((value) => !value)}
          className={`relative mt-0.5 h-7 w-12 shrink-0 border ${
            includeAllRooms ? "border-coral bg-coral/20" : "border-fog/40 bg-navy-deep"
          }`}
        >
          <span
            className={`absolute left-0 top-0.5 h-5 w-5 bg-coral transition-transform ${
              includeAllRooms ? "translate-x-6" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      <label className="mt-6 block">
        <span className="flex items-center justify-between gap-3">
          <span className="label-kicker">Creative notes</span>
          <span className="text-xs text-fog">Optional</span>
        </span>
        <textarea
          name="notes"
          rows={3}
          maxLength={MAX_NOTES}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Warm grade, unhurried pacing, no voiceover."
          className="mt-2 w-full resize-y border border-coral/30 bg-navy-deep px-3 py-3 text-sm leading-6 text-white outline-none placeholder:text-fog/60"
        />
      </label>

      {error ? (
        <div role="alert" className="mt-5 border border-danger/40 bg-danger/10 px-3 py-3 text-sm text-mist">
          <p>{error}</p>
          {details.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-danger">
              {details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 inline-flex min-h-12 w-full items-center justify-center bg-coral px-5 text-sm font-semibold uppercase tracking-[0.16em] text-navy-deep transition hover:bg-coral-light disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Queuing…" : "Queue film"}
      </button>
    </form>
  );
}
