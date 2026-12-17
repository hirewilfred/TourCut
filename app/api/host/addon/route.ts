import { connection } from "next/server";
import { json, requestOrigin } from "@/lib/http";
import { triggerRender } from "@/lib/render";
import { createUserSupabase } from "@/lib/supabase";
import { ADDONS, type Addon, addonPrice, stripe, stripeConfigured } from "@/lib/upgrade";

type FilmRow = {
  id: string;
  tier: string;
  status: string;
  vertical_status: string | null;
  music_status: string | null;
};

const ERRORS: Record<string, { status: number; message: string }> = {
  film_not_found: { status: 404, message: "We couldn't find that 1080p film in your account." },
  film_not_ready: { status: 409, message: "Your 1080p film is still being made. Try again once it's ready." },
  no_clips: { status: 409, message: "This film was made before add-ons existed. Contact us and we'll re-cut it." },
  unknown_addon: { status: 400, message: "Unknown add-on." },
  not_demo: { status: 403, message: "This account can't add extras without paying." },
};

/**
 * Adds a vertical cut or music to one of the host's ready 1080p films.
 * Demo accounts get it straight away; everyone else gets a Stripe Checkout link.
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
  const filmId = typeof body.film_id === "string" ? body.film_id : "";
  const addon = body.addon as Addon;
  if (!/^[0-9a-f-]{36}$/i.test(filmId)) return json({ error: ERRORS.film_not_found.message }, 400);
  if (!ADDONS.includes(addon)) return json({ error: ERRORS.unknown_addon.message }, 400);

  const supabase = createUserSupabase(token);
  const { data: userData } = await supabase.auth.getUser(token);
  const user = userData.user;
  if (!user) return json({ error: "Log in again to continue." }, 401);

  const { data: account } = await supabase.rpc("my_account");
  const demo = Boolean((account as { demo?: boolean }[] | null)?.[0]?.demo);

  if (demo) {
    const { data, error } = await supabase.rpc("demo_add_addon", { p_film_id: filmId, p_addon: addon });
    if (error) {
      const known = ERRORS[error.message];
      if (known) return json({ error: known.message }, known.status);
      console.error("demo_add_addon failed", error.message);
      return json({ error: "We couldn't start that add-on. Try again in a moment." }, 500);
    }
    await triggerRender();
    return json({ ok: true, mode: "demo", id: data }, 202);
  }

  const { data: films, error: filmsError } = await supabase.rpc("my_films");
  if (filmsError) return json({ error: "We couldn't load your films. Try again." }, 500);
  const film = ((films ?? []) as FilmRow[]).find((f) => f.id === filmId && f.tier === "full");
  if (!film) return json({ error: ERRORS.film_not_found.message }, 404);
  if (film.status !== "ready") return json({ error: ERRORS.film_not_ready.message }, 409);
  const current = addon === "vertical" ? film.vertical_status : film.music_status;
  if (current && current !== "failed") return json({ ok: true, mode: "already" }, 200);

  if (!stripeConfigured()) {
    return json({ error: "Checkout isn't open yet. We'll email you to add this to your film." }, 503);
  }

  const price = addonPrice(addon);
  const origin = requestOrigin(request);
  const params = new URLSearchParams({
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": price.currency,
    "line_items[0][price_data][unit_amount]": String(price.cents),
    "line_items[0][price_data][product_data][name]": price.name,
    "line_items[0][price_data][product_data][description]": price.description,
    client_reference_id: filmId,
    "metadata[kind]": "addon",
    "metadata[addon]": addon,
    "metadata[film_id]": filmId,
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
