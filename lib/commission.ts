import {
  DEFAULT_CLOSING_TEXT,
  MAX_CLOSING_TEXT,
  MAX_LISTINGS_PER_COMMISSION,
  MAX_NOTES,
  MAX_ENHANCE_PHOTOS,
  MAX_FULL_PHOTOS,
  MAX_URL_LENGTH,
  MIN_FULL_PHOTOS,
  PHOTO_PATH_PATTERN,
  PREVIEW_PHOTOS,
} from "@/lib/constants";
import type { CommissionResult, ListingType } from "@/lib/types";
import { LISTING_TYPES } from "@/lib/types";

const AIRBNB_HOST =
  /^(?:[a-z0-9-]+\.)*airbnb\.(?:com(?:\.[a-z]{2})?|co\.[a-z]{2}|[a-z]{2})$/i;

export function isAirbnbHost(hostname: string): boolean {
  return AIRBNB_HOST.test(hostname.toLowerCase().replace(/\.$/, ""));
}

function httpsUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    return url;
  } catch {
    return null;
  }
}

function isListingType(value: unknown): value is ListingType {
  return (
    typeof value === "string" &&
    (LISTING_TYPES as readonly string[]).includes(value)
  );
}

function listingLines(value: unknown): string[] | null {
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return value.flatMap((item) =>
      item
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    );
  }
  return null;
}

/** Photo rules per tier; returns a message when the count is wrong. */
export function photoCountError(
  tier: "preview" | "full" | "photos",
  count: number,
): string | null {
  if (tier === "photos" && (count < 1 || count > MAX_ENHANCE_PHOTOS)) {
    return `Photo enhancing takes 1 to ${MAX_ENHANCE_PHOTOS} photos.`;
  }
  if (tier === "preview" && count !== PREVIEW_PHOTOS) {
    return `A free preview uses exactly ${PREVIEW_PHOTOS} photos.`;
  }
  if (tier === "full" && (count < MIN_FULL_PHOTOS || count > MAX_FULL_PHOTOS)) {
    return `A full film uses ${MIN_FULL_PHOTOS} to ${MAX_FULL_PHOTOS} photos.`;
  }
  return null;
}

function fail(error: string, details: string[] = []): CommissionResult {
  return { ok: false, error, details };
}

export function validateCommission(body: unknown): CommissionResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return fail("Send the commission as JSON.");
  }

  const record = body as Record<string, unknown>;
  const listingTypeInput = record.listing_type ?? "airbnb";
  if (!isListingType(listingTypeInput)) {
    return fail('Listing type must be "airbnb" or "real_estate".');
  }

  const lines = listingLines(record.listing_urls ?? record.urls);
  if (!lines) {
    return fail("Add listing URLs as text, one URL per line.", [
      "Paste one https URL per line.",
    ]);
  }
  if (lines.length === 0) {
    return fail("Add at least one listing URL.", [
      "Paste one https URL per line.",
    ]);
  }
  if (lines.length > MAX_LISTINGS_PER_COMMISSION) {
    return fail(
      `Commission up to ${MAX_LISTINGS_PER_COMMISSION} listings at a time.`,
    );
  }

  const details: string[] = [];
  const seen = new Set<string>();
  const listingUrls: string[] = [];

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (line.length > MAX_URL_LENGTH) {
      details.push(`Line ${lineNumber}: that URL is too long.`);
      return;
    }
    if (seen.has(line)) return;
    const url = httpsUrl(line);
    if (!url) {
      details.push(`Line ${lineNumber}: enter a full https:// URL.`);
      return;
    }
    if (listingTypeInput === "airbnb" && !isAirbnbHost(url.hostname)) {
      details.push(
        `Line ${lineNumber}: Airbnb commissions use an https:// URL on an airbnb.* host.`,
      );
      return;
    }
    if (listingTypeInput === "real_estate" && !url.hostname.includes(".")) {
      details.push(`Line ${lineNumber}: enter a public https:// listing URL.`);
      return;
    }
    seen.add(line);
    listingUrls.push(line);
  });

  if (details.length > 0 || listingUrls.length === 0) {
    return fail("Fix the listing URLs before queuing.", details);
  }

  let closingText = DEFAULT_CLOSING_TEXT;
  if (record.closing_text !== undefined && record.closing_text !== null) {
    if (typeof record.closing_text !== "string") {
      return fail("Closing text must be a string.");
    }
    const trimmed = record.closing_text.trim();
    if (trimmed.length > MAX_CLOSING_TEXT) {
      return fail(
        `Closing text must be ${MAX_CLOSING_TEXT} characters or fewer.`,
      );
    }
    closingText = trimmed || DEFAULT_CLOSING_TEXT;
  }

  let includeAllRooms = true;
  if (record.include_all_rooms !== undefined) {
    if (typeof record.include_all_rooms !== "boolean") {
      return fail("Include all rooms must be true or false.");
    }
    includeAllRooms = record.include_all_rooms;
  }

  let notes: string | null = null;
  if (record.notes !== undefined && record.notes !== null) {
    if (typeof record.notes !== "string") {
      return fail("Creative notes must be text.");
    }
    const trimmed = record.notes.trim();
    if (trimmed.length > MAX_NOTES) {
      return fail(`Creative notes must be ${MAX_NOTES} characters or fewer.`);
    }
    notes = trimmed || null;
  }

  const tier =
    record.tier === "preview"
      ? "preview"
      : record.tier === "photos"
        ? "photos"
        : "full";
  let photoPaths: string[] = [];
  if (record.photo_paths !== undefined) {
    if (
      !Array.isArray(record.photo_paths) ||
      !record.photo_paths.every(
        (p) => typeof p === "string" && PHOTO_PATH_PATTERN.test(p),
      )
    ) {
      return fail("The uploaded photos could not be read. Upload them again.");
    }
    photoPaths = Array.from(new Set(record.photo_paths as string[]));
  }
  const photoError = photoCountError(tier, photoPaths.length);
  if (photoError) return fail(photoError);
  if (listingUrls.length !== 1) {
    return fail("Commission one listing at a time, with its photos.");
  }

  return {
    ok: true,
    value: {
      listing_type: listingTypeInput,
      listing_urls: listingUrls,
      closing_text: closingText,
      include_all_rooms: includeAllRooms,
      notes,
      tier,
      photo_paths: photoPaths,
    },
  };
}
