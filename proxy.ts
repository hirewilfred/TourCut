import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getReadyJobBySlug } from "@/lib/jobs";

export async function proxy(request: NextRequest) {
  const slug = decodeURIComponent(request.nextUrl.pathname.split("/")[2] ?? "");
  const result = await getReadyJobBySlug(slug);
  if (!result.ok || result.job) return NextResponse.next();

  try {
    const rendered = await fetch(new URL("/preview-unavailable", request.url), {
      headers: { accept: "text/html" },
      signal: AbortSignal.timeout(8_000),
    });
    const html = rendered.ok
      ? await rendered.text()
      : "This preview is unavailable.";
    return new NextResponse(html, {
      status: 404,
      headers: {
        "content-type":
          rendered.headers.get("content-type") ?? "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error("preview unavailable response failed", message);
    return new NextResponse("This preview is unavailable.", {
      status: 404,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }
}

export const config = {
  matcher: "/preview/:slug",
};
