import { connection } from "next/server";
import { json } from "@/lib/http";
import { createUserSupabase } from "@/lib/supabase";
import { type CheckoutSession, fulfilCheckout, stripe, stripeConfigured } from "@/lib/upgrade";

/** Called when the host lands back from Stripe: confirms payment and queues the 1080p film. */
export async function POST(request: Request) {
  await connection();
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return json({ error: "Log in again to continue." }, 401);
  if (!stripeConfigured()) return json({ error: "Checkout isn't set up." }, 503);

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Send the request as JSON." }, 400);
  }
  const sessionId = typeof body.session_id === "string" ? body.session_id : "";
  if (!/^cs_[A-Za-z0-9_]{10,250}$/.test(sessionId)) return json({ error: "Unknown checkout." }, 400);

  const { data: userData } = await createUserSupabase(token).auth.getUser(token);
  const user = userData.user;
  if (!user) return json({ error: "Log in again to continue." }, 401);

  const { ok, data: session } = await stripe<CheckoutSession>(`/checkout/sessions/${sessionId}`);
  if (!ok || session.metadata?.owner_id !== user.id) return json({ error: "Unknown checkout." }, 404);
  if (session.payment_status !== "paid") return json({ error: "Payment hasn't gone through yet." }, 402);

  const result = await fulfilCheckout(session);
  if (!result.ok) return json({ error: "Payment received. We'll start your film shortly." }, 500);
  return json({ ok: true, id: result.jobId });
}
