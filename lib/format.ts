import type { ListingVideoJob } from "@/lib/types";

export function airbnbListingId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const match =
      parsed.pathname.match(/\/rooms\/(\d+)/) ??
      parsed.pathname.match(/\/luxury\/listing\/(\d+)/) ??
      parsed.pathname.match(/\/h\/(\d+)/) ??
      parsed.pathname.match(/(\d{5,})/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function jobHeading(job: ListingVideoJob): {
  eyebrow: string | null;
  title: string;
} {
  const title = job.listing_title?.trim();
  if (title) return { eyebrow: null, title };
  const id = airbnbListingId(job.listing_url);
  if (id) return { eyebrow: "Listing ID", title: id };
  return { eyebrow: null, title: "Untitled listing" };
}

export function formatStamp(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatDuration(seconds: number | null): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  const remainder = total % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

export function safeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function shortListingUrl(value: string): string {
  try {
    const url = new URL(value);
    const path = `${url.hostname}${url.pathname}`.replace(/\/$/, "");
    return path.length > 72 ? `${path.slice(0, 69)}…` : path;
  } catch {
    return value;
  }
}

export function downloadFilename(job: ListingVideoJob): string {
  const id = airbnbListingId(job.listing_url) ?? job.id.slice(0, 8);
  return `tourcut-${id}.mp4`;
}

export function listingTypeLabel(job: ListingVideoJob): string {
  return job.listing_type === "real_estate" ? "Real Estate" : "Airbnb";
}
