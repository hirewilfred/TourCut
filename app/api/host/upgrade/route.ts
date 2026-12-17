import { connection } from "next/server";
import { json, requestOrigin } from "@/lib/http";
import { triggerRender } from "@/lib/render";
import { createUserSupabase } from "@/lib/supabase";
import { filmPrice, stripe, stripeConfigured } from "@/lib/upgrade";

type FilmRow = { id: string; tier: string; status: string; upgraded: boolean; listing_url: string };

const ERRORS: Record<string, { status: number; message: string }> = {
  preview_not_found: { status: 404, message: "We couldn't find that preview in your account." },
  preview_not_ready: { status: 409, message: "Your preview is still being made. Try again once it's ready." },
  not_demo: { status: 403, message: "This account can't unlock films without paying." },
};

/**
 * Starts the 1080p upgrade for one of the host's ready previews.
 * Demo accounts unlock it straight away; everyone else gets a Stripe Checkout link.
 */
export async function POST(request: Request) {
  await connection();
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return json({ error: "Log in again to continue." }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Send the request as JSON." }, 400);
  }
  const previewId = typeof body.preview_id === "string" ? body.preview_id : "";
  if (!/^[0-9a-f-]{36}$/i.test(previewId)) return json({ error: ERRORS.preview_not_found.message }, 400);

  const supabase = createUserSupabase(token);
  const { data: userData } = await supabase.auth.getUser(token);
  const user = userData.user;
  if (!user) return json({ error: "Log in again to continue." }, 401);

  const { data: account } = await supabase.rpc("my_account");
  const demo = Boolean((account as { demo?: boolean }[] | null)?.[0]?.demo);

  if (demo) {
    const { data, error } = await supabase.rpc("demo_unlock_full_film", { p_preview_id: previewId });
    if (error) {
      const known = ERRORS[error.message];
      if (known) return json({ error: known.message }, known.status);
      console.error("demo_unlock_full_film failed", error.message);
      return json({ error: "We couldn't start your 1080p film. Try again in a moment." }, 500);
    }
    await triggerRender();
    return json({ ok: true, mode: "demo", id: data }, 202);
  }

  const { data: films, error: filmsError } = await supabase.rpc("my_films");
  if (filmsError) return json({ error: "We couldn't load your films. Try again." }, 500);
  const preview = ((films ?? []) as FilmRow[]).find((f) => f.id === previewId && f.tier === "preview");
  if (!preview) return json({ error: ERRORS.preview_not_found.message }, 404);
  if (preview.status !== "ready") return json({ error: ERRORS.preview_not_ready.message }, 409);
  if (preview.upgraded) return json({ ok: true, mode: "already" }, 200);

  if (!stripeConfigured()) {
    return json({ error: "Checkout isn't open yet. We'll email you to finish your 1080p film." }, 503);
  }

  const price = filmPrice();
  const origin = requestOrigin(request);
  const params = new URLSearchParams({
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": price.currency,
    "line_items[0][price_data][unit_amount]": String(price.cents),
    "line_items[0][price_data][product_data][name]": "TourCut 1080p listing film",
    "line_items[0][price_data][product_data][description]":
      "Unwatermarked 1080p master MP4 of your listing film, yours to post anywhere.",
    client_reference_id: previewId,
    "metadata[preview_id]": previewId,
    "metadata[owner_id]": user.id,
    allow_promotion_codes: "true",
    success_url: `${origin}/account?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/account?checkout=cancelled`,
  });
  if (user.email) params.set("customer_email", user.email);

  const { ok, data } = await stripe<{ url?: string; error?: { message?: string } }>("/checkout/sessions", params);
  if (!ok || !data.url) {
    console.error("stripe checkout failed", data.error?.message);
    return json({ error: "We couldn't open checkout. Try again in a moment." }, 502);
  }
  return json({ checkout_url: data.url });
}
