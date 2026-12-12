import { resolveOfferPrice, type ApproveFields } from "@/lib/approve";
import { DEFAULT_CLOSING_TEXT, DEFAULT_OFFER_PRICE } from "@/lib/constants";
import { previewUrlFor } from "@/lib/http";
import { createPreviewSlug, retryPreviewSlug } from "@/lib/slug";
import { createSupabase } from "@/lib/supabase";
import type {
  ApprovalStatus,
  Commission,
  ListingType,
  ListingVideoJob,
  JobStatus,
} from "@/lib/types";
import { APPROVAL_STATUSES, JOB_STATUSES } from "@/lib/types";

const JOB_COLUMNS =
  "id, listing_url, listing_type, status, listing_title, location, closing_text, include_all_rooms, notes, video_url, thumbnail_url, duration_seconds, error_message, created_at, updated_at, completed_at, approval_status, approved_at, preview_slug, host_name, host_email, host_source, offer_price, pitch_notes, pitch_drafted_at";

const PREVIEW_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isStatus(value: unknown): value is JobStatus {
  return typeof value === "string" && (JOB_STATUSES as readonly string[]).includes(value);
}

function asApprovalStatus(value: unknown): ApprovalStatus {
  return typeof value === "string" &&
    (APPROVAL_STATUSES as readonly string[]).includes(value)
    ? (value as ApprovalStatus)
    : "pending";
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
    approval_status: asApprovalStatus(row.approval_status),
    approved_at: asText(row.approved_at),
    preview_slug: asText(row.preview_slug),
    host_name: asText(row.host_name),
    host_email: asText(row.host_email),
    host_source: asText(row.host_source),
    offer_price:
      typeof row.offer_price === "string" && row.offer_price.trim()
        ? row.offer_price.trim()
        : DEFAULT_OFFER_PRICE,
    pitch_notes: asText(row.pitch_notes),
    pitch_drafted_at: asText(row.pitch_drafted_at),
  };
}

function asJobs(data: unknown): ListingVideoJob[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((row): row is Record<string, unknown> => !!row && typeof row === "object")
    .map((row) => toJob(row));
}

function asJob(data: unknown): ListingVideoJob | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  return toJob(data as Record<string, unknown>);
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

export async function getJob(
  id: string,
): Promise<
  { ok: true; job: ListingVideoJob | null } | { ok: false; message: string }
> {
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("listing_video_jobs")
    .select(JOB_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("listing_video_jobs select failed", error.message);
    return { ok: false, message: "The studio could not read this film." };
  }

  return { ok: true, job: asJob(data) };
}

export async function getReadyJobBySlug(
  slug: string,
): Promise<
  { ok: true; job: ListingVideoJob | null } | { ok: false; message: string }
> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized || normalized.length > 80 || !PREVIEW_SLUG.test(normalized)) {
    return { ok: true, job: null };
  }

  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("listing_video_jobs")
    .select(JOB_COLUMNS)
    .eq("preview_slug", normalized)
    .eq("status", "ready")
    .maybeSingle();

  if (error) {
    console.error("listing_video_jobs preview select failed", error.message);
    return { ok: false, message: "The preview could not be loaded." };
  }

  return { ok: true, job: asJob(data) };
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

type WebhookConfig =
  | { ok: true; url: string; secret: string }
  | { ok: false; reason: "unconfigured" | "incomplete" | "invalid" };

type RenderWebhookPayload = {
  event_type: "render";
  job_id: string;
  listing_url: string;
  listing_type: ListingType;
  closing_text: string;
  include_all_rooms: boolean;
  notes: string | null;
};

type ApprovalWebhookPayload = {
  event_type: "approve_and_pitch";
  job_id: string;
  listing_url: string;
  listing_type: ListingType;
  listing_title: string | null;
  location: string | null;
  host_name: string | null;
  host_email: string | null;
  offer_price: string;
  pitch_notes: string | null;
  preview_url: string;
};

type FreeFilmWebhookPayload = {
  event_type: "free_film_request";
  listing_url: string;
  email: string;
  name: string | null;
  source: "landing";
  requested_at: string;
};

export type WebhookNotice = {
  notice: string | null;
};

function webhookConfig(): WebhookConfig {
  const url = process.env.PIVOT_WEBHOOK_URL?.trim() ?? "";
  const secret = process.env.PIVOT_WEBHOOK_SECRET?.trim() ?? "";
  if (!url && !secret) return { ok: false, reason: "unconfigured" };
  if (!url || !secret) return { ok: false, reason: "incomplete" };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, reason: "invalid" };
    }
  } catch {
    return { ok: false, reason: "invalid" };
  }
  return { ok: true, url, secret };
}

function renderNotice(reason: Exclude<WebhookConfig, { ok: true }>["reason"]): string {
  if (reason === "unconfigured") {
    return "Films are queued. Pivot was not notified because the webhook is not configured.";
  }
  if (reason === "incomplete") {
    return "Films are queued. Pivot was not notified because the webhook URL or secret is missing.";
  }
  return "Films are queued. Pivot was not notified because the webhook URL is invalid.";
}

function approvalNotice(
  reason: Exclude<WebhookConfig, { ok: true }>["reason"] | "rejected",
): string {
  if (reason === "unconfigured") {
    return "The approval is saved. Pivot was not notified because the webhook is not configured.";
  }
  if (reason === "incomplete") {
    return "The approval is saved. Pivot was not notified because the webhook URL or secret is missing.";
  }
  if (reason === "invalid") {
    return "The approval is saved. Pivot was not notified because the webhook URL is invalid.";
  }
  return "The approval is saved. The Pivot webhook did not accept the pitch handoff.";
}

async function postWebhook(
  url: string,
  secret: string,
  payload: RenderWebhookPayload | ApprovalWebhookPayload | FreeFilmWebhookPayload,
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
  if (!config.ok) return { notice: renderNotice(config.reason) };

  const results = await Promise.all(
    jobs.map((job) =>
      postWebhook(config.url, config.secret, {
        event_type: "render",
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

function hostUpdate(existing: ListingVideoJob, input: ApproveFields): {
  host_name: string | null;
  host_email: string | null;
  host_source: string | null;
  pitch_notes: string | null;
} {
  const host_name =
    input.host_name === undefined ? existing.host_name : input.host_name;
  const pitch_notes =
    input.pitch_notes === undefined ? existing.pitch_notes : input.pitch_notes;

  let host_email = existing.host_email;
  let host_source = existing.host_source;
  if (input.host_email !== undefined) {
    const previous = (existing.host_email ?? "").trim().toLowerCase();
    const incoming = (input.host_email ?? "").trim().toLowerCase();
    if (incoming !== previous) {
      host_email = input.host_email;
      if (input.host_email) host_source = "manual";
    }
  }

  return { host_name, host_email, host_source, pitch_notes };
}

type WriteApprovalResult =
  | { ok: true; job: ListingVideoJob }
  | { ok: false; reason: "conflict" | "missing" | "error"; message: string };

async function writeApproval(
  id: string,
  existing: ListingVideoJob,
  input: ApproveFields,
  previewSlug: string,
): Promise<WriteApprovalResult> {
  const now = new Date().toISOString();
  const host = hostUpdate(existing, input);
  const supabase = createSupabase();
  const { data, error } = await supabase
    .from("listing_video_jobs")
    .update({
      approval_status: "approved",
      approved_at: now,
      preview_slug: previewSlug,
      host_name: host.host_name,
      host_email: host.host_email,
      host_source: host.host_source,
      offer_price: resolveOfferPrice(input.offer_price),
      pitch_notes: host.pitch_notes,
      updated_at: now,
    })
    .eq("id", id)
    .eq("status", "ready")
    .select(JOB_COLUMNS)
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        reason: "conflict",
        message: "That preview link is already in use.",
      };
    }
    console.error("listing_video_jobs approval update failed", error.message);
    return {
      ok: false,
      reason: "error",
      message: "The studio could not save this approval.",
    };
  }

  const job = asJob(data);
  if (!job) {
    return {
      ok: false,
      reason: "missing",
      message: "Approve a film after it is ready.",
    };
  }
  return { ok: true, job };
}

export type ApproveResult =
  | {
      ok: true;
      job: ListingVideoJob;
      previewUrl: string;
      webhookDispatched: boolean;
      notice: string | null;
    }
  | { ok: false; status: number; message: string };

async function notifyApproval(
  job: ListingVideoJob,
  previewUrl: string,
): Promise<{ webhookDispatched: boolean; notice: string | null }> {
  const config = webhookConfig();
  if (!config.ok) {
    return { webhookDispatched: false, notice: approvalNotice(config.reason) };
  }

  const accepted = await postWebhook(config.url, config.secret, {
    event_type: "approve_and_pitch",
    job_id: job.id,
    listing_url: job.listing_url,
    listing_type: job.listing_type,
    listing_title: job.listing_title,
    location: job.location,
    host_name: job.host_name,
    host_email: job.host_email,
    offer_price: job.offer_price,
    pitch_notes: job.pitch_notes,
    preview_url: previewUrl,
  });

  if (!accepted) {
    return { webhookDispatched: false, notice: approvalNotice("rejected") };
  }
  return { webhookDispatched: true, notice: null };
}

export async function approveAndPitch(
  id: string,
  input: ApproveFields,
  origin: string,
): Promise<ApproveResult> {
  const loaded = await getJob(id);
  if (!loaded.ok) return { ok: false, status: 500, message: loaded.message };
  if (!loaded.job) {
    return { ok: false, status: 404, message: "That film is not in the queue." };
  }
  if (loaded.job.status !== "ready") {
    return { ok: false, status: 409, message: "Approve a film after it is ready." };
  }

  const assigningNewSlug = !loaded.job.preview_slug;
  let previewSlug = loaded.job.preview_slug ?? createPreviewSlug(loaded.job.listing_title);
  let written = await writeApproval(id, loaded.job, input, previewSlug);

  for (let attempt = 0; !written.ok && written.reason === "conflict" && assigningNewSlug && attempt < 4; attempt += 1) {
    previewSlug = retryPreviewSlug(loaded.job.listing_title);
    written = await writeApproval(id, loaded.job, input, previewSlug);
  }

  if (!written.ok) {
    const status = written.reason === "missing" ? 409 : 500;
    return { ok: false, status, message: written.message };
  }

  if (!written.job.preview_slug) {
    return {
      ok: false,
      status: 500,
      message: "The studio could not save a preview link.",
    };
  }

  const previewUrl = previewUrlFor(origin, written.job.preview_slug);
  const webhook = await notifyApproval(written.job, previewUrl);
  return {
    ok: true,
    job: written.job,
    previewUrl,
    webhookDispatched: webhook.webhookDispatched,
    notice: webhook.notice,
  };
}

export type FreeFilmRequest = {
  listing_url: string;
  email: string;
  name: string | null;
};

/**
 * Forwards a public "free film" request from the landing page to Pivot.
 * Nothing is written to Supabase: the request only exists if Pivot accepts it.
 */
export async function requestFreeFilm(
  request: FreeFilmRequest,
): Promise<{ ok: true } | { ok: false; reason: "unconfigured" | "rejected" }> {
  const config = webhookConfig();
  if (!config.ok) {
    console.error("free film request dropped: Pivot webhook", config.reason);
    return { ok: false, reason: "unconfigured" };
  }
  const accepted = await postWebhook(config.url, config.secret, {
    event_type: "free_film_request",
    listing_url: request.listing_url,
    email: request.email,
    name: request.name,
    source: "landing",
    requested_at: new Date().toISOString(),
  });
  return accepted ? { ok: true } : { ok: false, reason: "rejected" };
}
