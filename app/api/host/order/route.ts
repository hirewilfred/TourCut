import { connection } from "next/server";
import { HOST_MAX_PHOTOS, HOST_MIN_PHOTOS, MAX_ENHANCE_PHOTOS, MAX_HOST_NAME } from "@/lib/constants";
import { type ListingSource, invalidListingMessage, isListingSource, listingUrlFor } from "@/lib/listing-source";
import { checkoutOrigin, json } from "@/lib/http";
import { createAdminSupabase, createUserSupabase } from "@/lib/supabase";
import { filmPrice, photosPrice, stripe, stripeConfigured } from "@/lib/upgrade";

const HOST_PHOTO_PATH = (uid: string) => new RegExp(`^hosts/${uid}/[0-9a-f-]{36}/\\d{2}\\.(jpg|png)$`);

/**
 * Starts paid checkout for a walkthrough film or photo-enhance package.
 * Photos stay in the host's folder; the job is created only after Stripe confirms payment.
 */
export async function POST(request: Request) {
  await connection();

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return json({ error: "Log in again to continue." }, 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send the request as JSON." }, 400);
  }
  const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  const supabase = createUserSupabase(token);
  const { data: userData } = await supabase.auth.getUser(token);
  const user = userData.user;
  if (!user) return json({ error: "Log in again to continue." }, 401);

  const source: ListingSource = isListingSource(record.listing_source) ? record.listing_source : "airbnb";
  const rawUrl = typeof record.listing_url === "string" ? record.listing_url : "";
  const listingUrl = listingUrlFor(rawUrl, source)?.toString() ?? null;
  if (!listingUrl) return json({ error: invalidListingMessage(source) }, 400);

  const tier = record.tier === "photos" ? "photos" : "full";
  const photoPaths = Array.isArray(record.photo_paths)
    ? record.photo_paths.filter((p): p is string => typeof p === "string")
    : [];
  const minPhotos = tier === "photos" ? 1 : HOST_MIN_PHOTOS;
  const maxPhotos = tier === "photos" ? MAX_ENHANCE_PHOTOS : HOST_MAX_PHOTOS;
  if (photoPaths.length < minPhotos || photoPaths.length > maxPhotos) {
    return json({ error: `Add between ${minPhotos} and ${maxPhotos} photos.` }, 400);
  }
  const pathPattern = HOST_PHOTO_PATH(user.id);
  if (!photoPaths.every((path) => pathPattern.test(path))) {
    return json({ error: "Upload your photos again, then resubmit." }, 400);
  }

  const labels = Array.isArray(record.photo_labels)
    ? record.photo_labels.map((l) => (typeof l === "string" ? l.slice(0, 80) : ""))
    : [];
  const name =
    typeof record.name === "string" && record.name.trim()
      ? record.name.trim().slice(0, MAX_HOST_NAME)
      : null;

  if (!stripeConfigured()) {
    return json({ error: "Checkout isn't open yet. We'll email you to finish your order." }, 503);
  }

  const admin = createAdminSupabase();
  if (!admin) return json({ error: "Checkout isn't set up." }, 503);

  for (const path of photoPaths) {
    const { data: signed, error: signedError } = await admin.storage.from("listing-photos").createSignedUrl(path, 30);
    if (signedError || !signed?.signedUrl) {
      return json({ error: "Some photos didn't finish uploading. Add them again." }, 400);
    }
  }

  const { data: order, error: orderError } = await admin
    .from("host_checkout_orders")
    .insert({
      owner_id: user.id,
      owner_email: user.email ?? null,
      host_name: name,
      listing_url: listingUrl,
      listing_source: source,
      listing_type: source === "mls" ? "real_estate" : "airbnb",
      photo_paths: photoPaths,
      photo_labels: labels.length === photoPaths.length ? labels : [],
      tier,
    })
    .select("id")
    .maybeSingle();
  if (orderError || !order?.id) {
    console.error("host_checkout_orders insert failed", orderError?.message);
    return json({ error: "We couldn't start checkout. Try again in a moment." }, 500);
  }

  const price = tier === "photos" ? photosPrice() : filmPrice();
  const origin = checkoutOrigin(request);
  const params = new URLSearchParams({
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": price.currency,
    "line_items[0][price_data][unit_amount]": String(price.cents),
    "line_items[0][price_data][product_data][name]":
      tier === "photos" ? "TourCut photo enhance package" : "TourCut 1080p listing film",
    "line_items[0][price_data][product_data][description]":
      tier === "photos"
        ? "Retouched listing photos, ready to post. No film."
        : "Unwatermarked 1080p master MP4 of your listing film, yours to post anywhere.",
    client_reference_id: order.id,
    "metadata[kind]": "order",
    "metadata[order_id]": order.id,
    "metadata[owner_id]": user.id,
    "metadata[tier]": tier,
    allow_promotion_codes: "true",
    success_url: `${origin}/account?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/account?checkout=cancelled`,
  });
  if (user.email) params.set("customer_email", user.email);

  const { ok, data } = await stripe<{ id?: string; url?: string; error?: { message?: string } }>(
    "/checkout/sessions",
    params,
  );
  if (!ok || !data.url) {
    console.error("stripe checkout failed", data.error?.message);
    return json({ error: "We couldn't open checkout. Try again in a moment." }, 502);
  }

  if (data.id) {
    await admin.from("host_checkout_orders").update({ stripe_session_id: data.id }).eq("id", order.id);
  }

  return json({ checkout_url: data.url });
}
