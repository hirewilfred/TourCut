"use client";

import { useEffect, useMemo, useState } from "react";
import { photoCountError, validateCommission } from "@/lib/commission";
import {
  DEFAULT_CLOSING_TEXT,
  MAX_CLOSING_TEXT,
  MAX_ENHANCE_PHOTOS,
  MAX_FULL_PHOTOS,
  MAX_NOTES,
  MAX_PHOTO_BYTES,
  MIN_FULL_PHOTOS,
  PREVIEW_PHOTOS,
} from "@/lib/constants";
import { createSupabase } from "@/lib/supabase";
import type { FilmTier, ListingVideoJob } from "@/lib/types";

type CommissionFormProps = {
  onQueued: (jobs: ListingVideoJob[], notice: string | null) => void;
};

type Picked = { file: File; url: string };

const TIERS: { id: FilmTier; title: string; detail: string }[] = [
  {
    id: "preview",
    title: "Free preview",
    detail: `${PREVIEW_PHOTOS} photos · watermarked`,
  },
  {
    id: "full",
    title: "Full film",
    detail: `${MIN_FULL_PHOTOS}–${MAX_FULL_PHOTOS} photos · no watermark`,
  },
  {
    id: "photos",
    title: "Enhance photos",
    detail: `1–${MAX_ENHANCE_PHOTOS} photos · no film`,
  },
];

export function CommissionForm({ onQueued }: CommissionFormProps) {
  const [listingUrl, setListingUrl] = useState("");
  const [tier, setTier] = useState<FilmTier>("preview");
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [closingText, setClosingText] = useState(DEFAULT_CLOSING_TEXT);
  const [includeAllRooms, setIncludeAllRooms] = useState(true);
  const [notes, setNotes] = useState("");
  const [details, setDetails] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);

  const maxPhotos =
    tier === "preview"
      ? PREVIEW_PHOTOS
      : tier === "photos"
        ? MAX_ENHANCE_PHOTOS
        : MAX_FULL_PHOTOS;
  const isFilm = tier !== "photos";
  const countError = useMemo(
    () => photoCountError(tier, photos.length),
    [tier, photos.length],
  );

  useEffect(
    () => () => photos.forEach((p) => URL.revokeObjectURL(p.url)),
    [photos],
  );

  function addFiles(list: FileList | null) {
    if (!list) return;
    const problems: string[] = [];
    const next = [...photos];
    for (const file of Array.from(list)) {
      if (next.length >= maxPhotos) {
        problems.push(
          `Only ${maxPhotos} photos fit this film; extra photos were skipped.`,
        );
        break;
      }
      if (file.type !== "image/jpeg" && file.type !== "image/png") {
        problems.push(
          `${file.name}: use JPG or PNG (export iPhone HEIC photos as JPG first).`,
        );
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        problems.push(`${file.name}: must be under 10 MB.`);
        continue;
      }
      next.push({ file, url: URL.createObjectURL(file) });
    }
    setPhotos(next);
    setDetails(problems);
    setError(problems.length ? "Some photos were not added." : null);
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      URL.revokeObjectURL(current[index].url);
      return current.filter((_, i) => i !== index);
    });
  }

  function switchTier(next: FilmTier) {
    setTier(next);
    if (next === "preview" && photos.length > PREVIEW_PHOTOS) {
      photos.slice(PREVIEW_PHOTOS).forEach((p) => URL.revokeObjectURL(p.url));
      setPhotos(photos.slice(0, PREVIEW_PHOTOS));
    }
  }

  async function uploadPhotos(): Promise<string[]> {
    const response = await fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        files: photos.map((p) => ({ type: p.file.type, size: p.file.size })),
      }),
    });
    if (response.status === 401) {
      window.location.reload();
      throw new Error("locked");
    }
    const body = (await response.json().catch(() => null)) as {
      bucket?: string;
      uploads?: { path: string; token: string }[];
      error?: string;
    } | null;
    if (!response.ok || !body?.uploads || !body.bucket) {
      throw new Error(
        body?.error ?? "The studio could not prepare the photo upload.",
      );
    }
    const storage = createSupabase().storage.from(body.bucket);
    for (const [i, upload] of body.uploads.entries()) {
      setStage(`Uploading photo ${i + 1} of ${photos.length}…`);
      const { error: uploadError } = await storage.uploadToSignedUrl(
        upload.path,
        upload.token,
        photos[i].file,
        {
          contentType: photos[i].file.type,
        },
      );
      if (uploadError)
        throw new Error(`Photo ${i + 1} did not upload. Try again.`);
    }
    return body.uploads.map((u) => u.path);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const base = {
      listing_type: "airbnb" as const,
      listing_urls: listingUrl,
      closing_text: closingText,
      include_all_rooms: includeAllRooms,
      notes,
      tier,
    };
    if (countError) {
      setError(countError);
      setDetails([]);
      return;
    }
    // Validate everything except the photo paths before uploading anything.
    const placeholder = Array.from(
      { length: photos.length },
      (_, i) =>
        `uploads/00000000-0000-0000-0000-000000000000/${String(i).padStart(2, "0")}.jpg`,
    );
    const validated = validateCommission({ ...base, photo_paths: placeholder });
    if (!validated.ok) {
      setError(validated.error);
      setDetails(validated.details);
      return;
    }

    setError(null);
    setDetails([]);
    try {
      setStage("Preparing upload…");
      const photoPaths = await uploadPhotos();
      setStage("Queuing film…");
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...base, photo_paths: photoPaths }),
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
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      setPhotos([]);
      setListingUrl("");
      setNotes("");
      setClosingText(validated.value.closing_text);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      if (message !== "locked")
        setError(message || "The studio could not be reached. Try again.");
    } finally {
      setStage(null);
    }
  }

  const pending = stage !== null;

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
        Add the listing and its photos. Choose a film, and the render worker
        plans the shots and animates each photo with Kling. Choose Enhance
        photos to get retouched stills back instead.
      </p>

      <label className="mt-8 block">
        <span className="label-kicker">Airbnb listing URL</span>
        <input
          name="listing_url"
          type="url"
          required
          value={listingUrl}
          onChange={(event) => setListingUrl(event.target.value)}
          spellCheck={false}
          placeholder="https://www.airbnb.ca/rooms/12345678"
          className="mt-2 w-full border border-coral/30 bg-navy-deep px-3 py-3 text-sm text-white outline-none placeholder:text-fog/60"
        />
      </label>

      <fieldset className="mt-6">
        <legend className="label-kicker">Film</legend>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {TIERS.map((option) => {
            const selected = tier === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() => switchTier(option.id)}
                className={`min-h-20 border px-3 py-3 text-left ${
                  selected
                    ? "border-coral bg-coral/10"
                    : "border-coral/20 bg-navy-deep/40 hover:border-coral/50"
                }`}
              >
                <span className="block font-display text-lg font-bold text-white">
                  {option.title}
                </span>
                <span className="mt-1 block text-xs text-fog">
                  {option.detail}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <span className="label-kicker">Listing photos</span>
          <span className="text-xs text-fog">
            {photos.length}/{maxPhotos}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((photo, index) => (
            <div
              key={photo.url}
              className="group relative aspect-[4/3] overflow-hidden border border-coral/20"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
              <img
                src={photo.url}
                alt={`Photo ${index + 1}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removePhoto(index)}
                aria-label={`Remove photo ${index + 1}`}
                className="absolute right-1 top-1 grid h-7 w-7 place-items-center bg-navy-deep/80 text-sm text-white hover:bg-coral hover:text-navy-deep"
              >
                ×
              </button>
            </div>
          ))}
          {photos.length < maxPhotos ? (
            <label className="grid aspect-[4/3] cursor-pointer place-items-center border border-dashed border-coral/50 bg-navy-deep/40 text-center text-xs text-mist hover:border-coral">
              <span>
                <span className="block text-2xl text-coral">+</span>
                Add photos
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png"
                multiple
                className="sr-only"
                onChange={(event) => {
                  addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
            </label>
          ) : null}
        </div>
        <p className="mt-2 text-xs leading-5 text-fog">
          {isFilm
            ? "JPG or PNG, under 10 MB each. Include an exterior and your best view; the planner orders the shots."
            : "JPG or PNG, under 10 MB each. Each photo comes back colour-corrected, brightened and sharpened, with nothing added or removed. You get each file plus a ZIP."}
        </p>
      </div>

      {isFilm ? (
        <>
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
              <p className="text-sm text-white">
                Include all bedrooms &amp; washrooms
              </p>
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
                includeAllRooms
                  ? "border-coral bg-coral/20"
                  : "border-fog/40 bg-navy-deep"
              }`}
            >
              <span
                className={`absolute left-0 top-0.5 h-5 w-5 bg-coral transition-transform ${
                  includeAllRooms ? "translate-x-6" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>
        </>
      ) : null}

      <label className="mt-6 block">
        <span className="flex items-center justify-between gap-3">
          <span className="label-kicker">Creative notes</span>
          <span className="text-xs text-fog">
            {isFilm
              ? "Optional, sent to the shot planner"
              : "Optional, sent to the photo retoucher"}
          </span>
        </span>
        <textarea
          name="notes"
          rows={3}
          maxLength={MAX_NOTES}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder={
            isFilm
              ? "Warm grade, unhurried pacing. Finish on the dock at dusk."
              : "Bright and airy. Keep the warm wood tones true to life."
          }
          className="mt-2 w-full resize-y border border-coral/30 bg-navy-deep px-3 py-3 text-sm leading-6 text-white outline-none placeholder:text-fog/60"
        />
      </label>

      {error ? (
        <div
          role="alert"
          className="mt-5 border border-danger/40 bg-danger/10 px-3 py-3 text-sm text-mist"
        >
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
        {stage ??
          (tier === "preview"
            ? "Render free preview"
            : tier === "photos"
              ? "Enhance photos"
              : "Render full film")}
      </button>
      {countError && photos.length > 0 ? (
        <p className="mt-2 text-xs text-fog">{countError}</p>
      ) : null}
    </form>
  );
}
