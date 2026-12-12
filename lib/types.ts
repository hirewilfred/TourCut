export const LISTING_TYPES = ["airbnb", "real_estate"] as const;
export const JOB_STATUSES = ["queued", "processing", "ready", "failed"] as const;

export type ListingType = (typeof LISTING_TYPES)[number];
export type JobStatus = (typeof JOB_STATUSES)[number];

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
};

export type Commission = {
  listing_type: ListingType;
  listing_urls: string[];
  closing_text: string;
  include_all_rooms: boolean;
  notes: string | null;
};

export type CommissionResult =
  | { ok: true; value: Commission }
  | { ok: false; error: string; details: string[] };

export type QueueFilter = "all" | "ready" | "active" | "failed";
