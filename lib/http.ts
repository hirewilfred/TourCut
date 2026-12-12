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

export function previewUrlFor(origin: string, slug: string): string {
  return `${origin.replace(/\/$/, "")}/preview/${encodeURIComponent(slug)}`;
}
