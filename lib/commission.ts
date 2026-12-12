import {
  DEFAULT_CLOSING_TEXT,
  MAX_CLOSING_TEXT,
  MAX_LISTINGS_PER_COMMISSION,
  MAX_NOTES,
  MAX_URL_LENGTH,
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

  return {
    ok: true,
    value: {
      listing_type: listingTypeInput,
      listing_urls: listingUrls,
      closing_text: closingText,
      include_all_rooms: includeAllRooms,
      notes,
    },
  };
}
