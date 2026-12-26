export const CANONICAL_APP_URL = "https://www.tourcut.app";

const CANONICAL_HOSTS = new Set(["tourcut.app", "www.tourcut.app", "tourcut-hazel.vercel.app"]);

export function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = (
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    url.host
  )
    .split(",")[0]
    ?.trim();
  if (!host) return url.origin;
  const proto = (
    request.headers.get("x-forwarded-proto") ?? url.protocol.replace(/:$/, "")
  )
    .split(",")[0]
    ?.trim();
  return `${proto || "https"}://${host}`;
}

/** Public site URL from env, otherwise the live TourCut domain. */
export function canonicalAppUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return CANONICAL_APP_URL;
  try {
    const url = new URL(configured);
    if (url.protocol !== "http:" && url.protocol !== "https:") return CANONICAL_APP_URL;
    return url.origin;
  } catch {
    return CANONICAL_APP_URL;
  }
}

/**
 * Origin for Stripe return URLs and other absolute links.
 * Prefers NEXT_PUBLIC_APP_URL, maps the apex domain and legacy Vercel host to
 * https://www.tourcut.app, and keeps localhost / preview hosts for testing.
 */
export function checkoutOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return canonicalAppUrl();

  const origin = requestOrigin(request);
  try {
    const host = new URL(origin).hostname.toLowerCase();
    if (CANONICAL_HOSTS.has(host)) return CANONICAL_APP_URL;
    if (host) return origin.replace(/\/$/, "");
  } catch {
    /* fall through */
  }
  return CANONICAL_APP_URL;
}

export function previewUrlFor(origin: string, slug: string): string {
  return `${origin.replace(/\/$/, "")}/preview/${encodeURIComponent(slug)}`;
}
