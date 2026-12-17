import { createHmac, timingSafeEqual } from "node:crypto";
import { triggerRender } from "@/lib/render";
import { createAdminSupabase } from "@/lib/supabase";

/** Price of the 1080p film in cents (CAD unless TOURCUT_FILM_CURRENCY says otherwise). */
export function filmPrice(): { cents: number; currency: string; label: string } {
  const cents = Number.parseInt(process.env.TOURCUT_FILM_PRICE_CENTS ?? "", 10);
  const amount = Number.isFinite(cents) && cents >= 100 ? cents : 24900;
  const currency = (process.env.TOURCUT_FILM_CURRENCY ?? "cad").toLowerCase();
  return { cents: amount, currency, label: `$${(amount / 100).toFixed(0)} ${currency.toUpperCase()}` };
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export async function stripe<T = Record<string, unknown>>(
  path: string,
  params?: URLSearchParams,
): Promise<{ ok: boolean; status: number; data: T }> {
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    method: params ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY?.trim() ?? ""}`,
      ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: params,
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await response.json().catch(() => ({}))) as T;
  return { ok: response.ok, status: response.status, data };
}

export type CheckoutSession = {
  id: string;
  payment_status?: string;
  client_reference_id?: string | null;
  metadata?: Record<string, string> | null;
};

/**
 * Queues the 1080p film for a paid Checkout session. Idempotent: the database keeps one
 * full film per preview, so the success redirect and the webhook can both call this.
 */
export async function fulfilCheckout(session: CheckoutSession): Promise<{ ok: boolean; jobId?: string; error?: string }> {
  if (session.payment_status !== "paid") return { ok: false, error: "not_paid" };
  const previewId = session.metadata?.preview_id ?? session.client_reference_id ?? "";
  const ownerId = session.metadata?.owner_id ?? "";
  if (!previewId || !ownerId) return { ok: false, error: "missing_metadata" };
  const admin = createAdminSupabase();
  if (!admin) return { ok: false, error: "no_service_key" };
  const { data, error } = await admin.rpc("create_full_film", {
    p_preview_id: previewId,
    p_owner: ownerId,
    p_source: "stripe",
    p_stripe_session: session.id,
  });
  if (error) {
    console.error("create_full_film failed", error.message);
    return { ok: false, error: error.message };
  }
  await triggerRender();
  return { ok: true, jobId: data as string };
}

/** Verifies a Stripe-Signature header (v1 scheme, 5 minute tolerance). */
export function verifyStripeSignature(payload: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const timestamp = parts.find(([k]) => k === "t")?.[1];
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!timestamp || signatures.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex"));
  return signatures.some((sig) => {
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
