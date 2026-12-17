import { connection } from "next/server";
import { isAirbnbHost } from "@/lib/commission";
import { HOST_MAX_PHOTOS, HOST_MIN_PHOTOS, MAX_HOST_NAME, MAX_URL_LENGTH } from "@/lib/constants";
import { json } from "@/lib/http";
import { triggerRender } from "@/lib/render";
import { createUserSupabase } from "@/lib/supabase";

const RPC_ERRORS: Record<string, { status: number; message: string }> = {
  not_signed_in: { status: 401, message: "Log in again to continue." },
  invalid_listing_url: {
    status: 400,
    message: "Paste the full link to your Airbnb listing, like airbnb.com/rooms/12345678.",
  },
  photo_count: {
    status: 400,
    message: `Add between ${HOST_MIN_PHOTOS} and ${HOST_MAX_PHOTOS} photos.`,
  },
  invalid_photo_path: { status: 400, message: "Upload your photos again, then resubmit." },
  photo_missing: { status: 400, message: "Some photos didn't finish uploading. Add them again." },
  free_preview_used: {
    status: 409,
    message: "You've already used your free preview. It's in your films below.",
  },
  daily_limit: {
    status: 429,
    message: "We've hit today's limit for free previews. Please try again tomorrow.",
  },
};

/**
 * Queues the signed-in host's free watermarked preview. The database function
 * request_free_preview enforces ownership, photo count and one preview per account
 * (demo accounts may queue more).
 */
export async function POST(request: Request) {
  await connection();

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return json({ error: RPC_ERRORS.not_signed_in.message }, 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send the request as JSON." }, 400);
  }
  const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  const rawUrl = typeof record.listing_url === "string" ? record.listing_url.trim() : "";
  let listingUrl: string | null = null;
  if (rawUrl && rawUrl.length <= MAX_URL_LENGTH) {
    try {
      const candidate = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
      candidate.protocol = "https:";
      if (isAirbnbHost(candidate.hostname)) listingUrl = candidate.toString();
    } catch {
      listingUrl = null;
    }
  }
  if (!listingUrl) return json({ error: RPC_ERRORS.invalid_listing_url.message }, 400);

  const photoPaths = Array.isArray(record.photo_paths)
    ? record.photo_paths.filter((p): p is string => typeof p === "string")
    : [];
  if (photoPaths.length < HOST_MIN_PHOTOS || photoPaths.length > HOST_MAX_PHOTOS) {
    return json({ error: RPC_ERRORS.photo_count.message }, 400);
  }
  const labels = Array.isArray(record.photo_labels)
    ? record.photo_labels.map((l) => (typeof l === "string" ? l.slice(0, 80) : ""))
    : null;
  const name =
    typeof record.name === "string" && record.name.trim()
      ? record.name.trim().slice(0, MAX_HOST_NAME)
      : null;

  const supabase = createUserSupabase(token);
  const { data, error } = await supabase.rpc("request_free_preview", {
    p_listing_url: listingUrl,
    p_photo_paths: photoPaths,
    p_name: name,
    p_photo_labels: labels && labels.length === photoPaths.length ? labels : null,
  });

  if (error) {
    const known = RPC_ERRORS[error.message];
    if (known) return json({ error: known.message }, known.status);
    if (error.code === "PGRST301" || /jwt/i.test(error.message)) {
      return json({ error: RPC_ERRORS.not_signed_in.message }, 401);
    }
    // The unique index catches a double-submit race.
    if (error.code === "23505") {
      return json({ error: RPC_ERRORS.free_preview_used.message }, 409);
    }
    console.error("request_free_preview failed", error.code, error.message);
    return json({ error: "We couldn't queue your preview. Try again in a moment." }, 500);
  }

  await triggerRender();
  return json({ ok: true, id: data }, 202);
}
