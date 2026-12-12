import { connection } from "next/server";
import { isHostEmail } from "@/lib/approve";
import { isAirbnbHost } from "@/lib/commission";
import { MAX_HOST_NAME, MAX_URL_LENGTH } from "@/lib/constants";
import { json } from "@/lib/http";
import { requestFreeFilm } from "@/lib/jobs";

/**
 * Public endpoint behind the landing page's "Get my free film" form.
 * Validates the Airbnb link and email, then hands the request to Pivot
 * (event_type "free_film_request"). Not gated by STUDIO_PASSCODE.
 */
export async function POST(request: Request) {
  await connection();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send the request as JSON." }, 400);
  }
  if (!body || typeof body !== "object") {
    return json({ error: "Send the request as JSON." }, 400);
  }
  const record = body as Record<string, unknown>;

  // Honeypot: real visitors never see or fill this field.
  if (typeof record.website === "string" && record.website.trim() !== "") {
    return json({ ok: true }, 202);
  }

  const rawUrl = typeof record.listing_url === "string" ? record.listing_url.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim() : "";
  const rawName = typeof record.name === "string" ? record.name.trim() : "";

  let listingUrl: URL | null = null;
  if (rawUrl && rawUrl.length <= MAX_URL_LENGTH) {
    try {
      const candidate = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
      if (candidate.protocol === "https:" && isAirbnbHost(candidate.hostname)) {
        listingUrl = candidate;
      }
    } catch {
      listingUrl = null;
    }
  }
  if (!listingUrl) {
    return json(
      { error: "Paste the full link to your Airbnb listing, like airbnb.com/rooms/12345678." },
      400,
    );
  }
  if (!isHostEmail(email)) {
    return json({ error: "Enter an email address we can send your preview to." }, 400);
  }

  const result = await requestFreeFilm({
    listing_url: listingUrl.toString(),
    email,
    name: rawName ? rawName.slice(0, MAX_HOST_NAME) : null,
  });
  if (!result.ok) {
    return json(
      {
        error:
          "We couldn't take requests just now. Try again in a few minutes, or email us and we'll set it up for you.",
      },
      503,
    );
  }
  return json({ ok: true }, 202);
}
