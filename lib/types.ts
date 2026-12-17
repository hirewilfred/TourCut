export const LISTING_TYPES = ["airbnb", "real_estate"] as const;
export const JOB_STATUSES = [
  "queued",
  "processing",
  "ready",
  "failed",
  "cancelled",
] as const;
// "photos" = enhance the listing photos only, no film.
export const FILM_TIERS = ["preview", "full", "photos"] as const;
export type FilmTier = (typeof FILM_TIERS)[number];
// Add-ons for a ready 1080p film: a 9:16 vertical cut and a music track (worker-made jobs).
export type JobTier = FilmTier | "vertical" | "music";

export const APPROVAL_STATUSES = [
  "pending",
  "approved",
  "pitch_drafted",
  "sent",
] as const;

export type ListingType = (typeof LISTING_TYPES)[number];
export type JobStatus = (typeof JOB_STATUSES)[number];
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export type ListingVideoJob = {
  id: string;
  listing_url: string;
  listing_type: ListingType;
  status: JobStatus;
  listing_title: string | null;
  location: string | null;
  closing_text: string;
  include_all_rooms: boolean;
  notes: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  approval_status: ApprovalStatus;
  approved_at: string | null;
  preview_slug: string | null;
  host_name: string | null;
  host_email: string | null;
  host_source: string | null;
  offer_price: string;
  pitch_notes: string | null;
  pitch_drafted_at: string | null;
  photo_paths: string[];
  tier: JobTier;
  enhanced_photos: string[];
  download_url: string | null;
};

export type Commission = {
  listing_type: ListingType;
  listing_urls: string[];
  closing_text: string;
  include_all_rooms: boolean;
  notes: string | null;
  tier: FilmTier;
  photo_paths: string[];
};

export type CommissionResult =
  | { ok: true; value: Commission }
  | { ok: false; error: string; details: string[] };

export type QueueFilter = "all" | "ready" | "active" | "failed";
