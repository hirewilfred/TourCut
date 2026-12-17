import { isAirbnbHost } from "@/lib/commission";
import { MAX_URL_LENGTH } from "@/lib/constants";

/** Where a host's listing lives. The film is always made from photos; the link is a reference. */
export const LISTING_SOURCES = ["airbnb", "vrbo", "mls"] as const;
export type ListingSource = (typeof LISTING_SOURCES)[number];

export const SOURCE_INFO: Record<
  ListingSource,
  { label: string; noun: string; field: string; placeholder: string; example: string; canImport: string }
> = {
  airbnb: {
    label: "Airbnb",
    noun: "Airbnb",
    field: "Your Airbnb listing link",
    placeholder: "https://www.airbnb.com/rooms/12345678",
    example: "airbnb.com/rooms/12345678",
    canImport: "We'll grab the photos straight from your listing.",
  },
  vrbo: {
    label: "VRBO",
    noun: "VRBO",
    field: "Your VRBO listing link",
    placeholder: "https://www.vrbo.com/1234567",
    example: "vrbo.com/1234567",
    canImport: "VRBO often blocks photo import. If it does, add your photos below.",
  },
  mls: {
    label: "MLS listing",
    noun: "MLS",
    field: "Your MLS listing link (realtor.ca, realtor.com or your brokerage page)",
    placeholder: "https://www.realtor.ca/real-estate/12345678/…",
    example: "realtor.ca/real-estate/12345678",
    canImport: "Some MLS sites block photo import. If yours does, add your photos below.",
  },
};

export function isListingSource(value: unknown): value is ListingSource {
  return typeof value === "string" && (LISTING_SOURCES as readonly string[]).includes(value);
}

const VRBO_HOST = /^(?:[a-z0-9-]+\.)*(?:vrbo|homeaway|abritel|fewo-direkt|stayz|bookabach)\.[a-z.]{2,10}$/i;

/** Sites we try to read photos from for MLS listings (server fetches only go to these). */
const MLS_IMPORT_HOST =
  /^(?:[a-z0-9-]+\.)*(?:realtor\.ca|realtor\.com|zillow\.com|redfin\.com|redfin\.ca|remax\.ca|remax\.com|royallepage\.ca|point2homes\.com|housesigma\.com|zoocasa\.com|compass\.com|century21\.ca|sothebysrealty\.ca|sothebysrealty\.com|coldwellbanker\.com|kw\.com|homes\.com|trulia\.com)$/i;

export function sourceForHost(hostname: string): ListingSource | null {
  if (isAirbnbHost(hostname)) return "airbnb";
  if (VRBO_HOST.test(hostname)) return "vrbo";
  return null;
}

/** Normalised https URL for the source, or null. */
export function listingUrlFor(raw: string, source: ListingSource): URL | null {
  const value = raw.trim();
  if (!value || value.length > MAX_URL_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  url.protocol = "https:";
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || /^\d+(\.\d+)+$/.test(host)) return null;
  if (source === "airbnb" && !isAirbnbHost(host)) return null;
  if (source === "vrbo" && !VRBO_HOST.test(host)) return null;
  if (source === "mls" && (isAirbnbHost(host) || VRBO_HOST.test(host))) return null;
  return url;
}

/** Whether the server may fetch this listing page to import photos. */
export function canFetchListing(url: URL, source: ListingSource): boolean {
  if (source === "airbnb") return isAirbnbHost(url.hostname);
  if (source === "vrbo") return VRBO_HOST.test(url.hostname);
  return MLS_IMPORT_HOST.test(url.hostname);
}

export function invalidListingMessage(source: ListingSource): string {
  return `Paste the full link to your ${SOURCE_INFO[source].noun} listing, like ${SOURCE_INFO[source].example}.`;
}
