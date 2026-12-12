import { DEFAULT_CLOSING_TEXT } from "@/lib/constants";
import { createSupabase } from "@/lib/supabase";
import type { Commission, ListingType, ListingVideoJob, JobStatus } from "@/lib/types";
import { JOB_STATUSES } from "@/lib/types";

const JOB_COLUMNS =
  "id, listing_url, listing_type, status, listing_title, location, closing_text, include_all_rooms, notes, video_url, thumbnail_url, duration_seconds, error_message, created_at, updated_at, completed_at";

function isStatus(value: unknown): value is JobStatus {
  return typeof value === "string" && (JOB_STATUSES as readonly string[]).includes(value);
}

function asListingType(value: unknown): ListingType {
  return value === "real_estate" ? "real_estate" : "airbnb";
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

export function toJob(row: Record<string, unknown>): ListingVideoJob {
  const duration =
    row.duration_seconds == null || row.duration_seconds === ""
      ? null
      : Number(row.duration_seconds);

  return {
    id: String(row.id),
    listing_url: String(row.listing_url ?? ""),
    listing_type: asListingType(row.listing_type),
    status: isStatus(row.status) ? row.status : "queued",
    listing_title: asText(row.listing_title),
    location: asText(row.location),
    closing_text:
      typeof row.closing_text === "string" && row.closing_text.trim()
        ? row.closing_text
        : DEFAULT_CLOSING_TEXT,
    include_all_rooms: row.include_all_rooms !== false,
    notes: asText(row.notes),
    video_url: asText(row.video_url),
    thumbnail_url: asText(row.thumbnail_url),
    duration_seconds:
      duration == null || Number.isNaN(duration) ? null : duration,
    error_message: asText(row.error_message),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
    completed_at: asText(row.completed_at),
  };
}

function asJobs(data: unknown): ListingVideoJob[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((row): row is Record<string, unknown> => !!row && typeof row === "object")
    .map((row) => toJob(row));
}

export async function listJobs(): Promise<
  { ok: true; jobs: ListingVideoJob[] } | { ok: false; message: string }
> {
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("listing_video_jobs")
    .select(JOB_COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    console.error("listing_video_jobs select failed", error.message);
    return { ok: false, message: "The studio could not read the queue." };
  }

  return { ok: true, jobs: asJobs(data) };
}

export async function insertQueuedJobs(
  commission: Commission,
): Promise<
  { ok: true; jobs: ListingVideoJob[] } | { ok: false; message: string }
> {
  const supabase = createSupabase();
  const rows = commission.listing_urls.map((listingUrl) => ({
    listing_url: listingUrl,
    listing_type: commission.listing_type,
    status: "queued" as const,
    closing_text: commission.closing_text,
    include_all_rooms: commission.include_all_rooms,
    notes: commission.notes,
  }));

  const { data, error } = await supabase
    .from("listing_video_jobs")
    .insert(rows)
    .select(JOB_COLUMNS);

  if (error) {
    console.error("listing_video_jobs insert failed", error.message);
    return { ok: false, message: "The studio could not queue this film." };
  }

  const jobs = asJobs(data);
  if (jobs.length === 0) {
    return { ok: false, message: "The studio could not queue this film." };
  }

  return { ok: true, jobs };
}

export type WebhookNotice = {
  notice: string | null;
};

type WebhookPayload = {
  job_id: string;
  listing_url: string;
  listing_type: ListingType;
  closing_text: string;
  include_all_rooms: boolean;
  notes: string | null;
};

function webhookConfig():
  | { ok: true; url: string; secret: string }
  | { ok: false; notice: string } {
  const url = process.env.PIVOT_WEBHOOK_URL?.trim() ?? "";
  const secret = process.env.PIVOT_WEBHOOK_SECRET?.trim() ?? "";
  if (!url && !secret) {
    return {
      ok: false,
      notice:
        "Films are queued. Pivot was not notified because the webhook is not configured.",
    };
  }
  if (!url || !secret) {
    return {
      ok: false,
      notice:
        "Films are queued. Pivot was not notified because the webhook URL or secret is missing.",
    };
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("unsupported protocol");
    }
  } catch {
    return {
      ok: false,
      notice:
        "Films are queued. Pivot was not notified because the webhook URL is invalid.",
    };
  }
  return { ok: true, url, secret };
}

async function postWebhook(
  url: string,
  secret: string,
  payload: WebhookPayload,
): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("Pivot webhook rejected a job", response.status);
      return false;
    }
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error("Pivot webhook request failed", message);
    return false;
  }
}

export async function notifyPivot(jobs: ListingVideoJob[]): Promise<WebhookNotice> {
  const config = webhookConfig();
  if (!config.ok) return { notice: config.notice };

  const results = await Promise.all(
    jobs.map((job) =>
      postWebhook(config.url, config.secret, {
        job_id: job.id,
        listing_url: job.listing_url,
        listing_type: job.listing_type,
        closing_text: job.closing_text,
        include_all_rooms: job.include_all_rooms,
        notes: job.notes,
      }),
    ),
  );

  const failed = results.filter((ok) => !ok).length;
  if (failed === 0) return { notice: null };
  if (failed === results.length) {
    return {
      notice:
        "Films are queued. The Pivot webhook did not accept the handoff, so rendering may wait until it is sent again.",
    };
  }
  return {
    notice: `${results.length} films are queued. ${failed} Pivot webhook handoff${failed === 1 ? "" : "s"} did not go through.`,
  };
}
