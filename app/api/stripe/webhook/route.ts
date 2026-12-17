import { connection } from "next/server";
import { json } from "@/lib/http";
import { type CheckoutSession, fulfilCheckout, verifyStripeSignature } from "@/lib/upgrade";

/** Stripe webhook (checkout.session.completed): backstop if the host closes the tab after paying. */
export async function POST(request: Request) {
  await connection();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) return json({ error: "Webhook not configured." }, 503);
  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return json({ error: "Bad signature." }, 400);
  }
  let event: { type?: string; data?: { object?: CheckoutSession } };
  try {
    event = JSON.parse(payload);
  } catch {
    return json({ error: "Bad payload." }, 400);
  }
  if (
    (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") &&
    event.data?.object
  ) {
    const result = await fulfilCheckout(event.data.object);
    if (!result.ok && result.error !== "not_paid") return json({ error: result.error }, 500);
  }
  return json({ received: true });
}
