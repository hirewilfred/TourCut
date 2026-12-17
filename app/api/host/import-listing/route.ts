import { connection } from "next/server";
import { isAirbnbHost } from "@/lib/commission";
import { HOST_MAX_PHOTOS, MAX_PHOTO_BYTES, PHOTO_BUCKET } from "@/lib/constants";
import { json } from "@/lib/http";
import {
  type ListingSource,
  SOURCE_INFO,
  canFetchListing,
  invalidListingMessage,
  isListingSource,
  listingUrlFor,
} from "@/lib/listing-source";
import { createUserSupabase } from "@/lib/supabase";

export const maxDuration = 60;

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "Accept-Language": "en-CA,en;q=0.9",
  Accept: "text/html,application/xhtml+xml",
};

// Rooms whose photos are often portrait but still make good opening/closing shots.
const OUTSIDE = /\b(exterior|outside|fa[cç]ade|building|entrance|aerial|drone|patio|deck|balcony|terrace|porch|yard|garden|pool|hot ?tub|view|lake|beach)\b/i;

type ListingPhoto = { uri: string; label: string; width: number; height: number };

/** Reads the photo tour Airbnb embeds in the listing page (photo URL, room and caption). */
function parsePhotos(html: string): ListingPhoto[] {
  const marker = '"mediaTour":{"__typename":"MediaTour"';
  const start = html.indexOf(marker);
  const found: ListingPhoto[] = [];
  if (start >= 0) {
    // Walk the JSON object by brace depth (strings may contain braces).
    let depth = 0;
    let inString = false;
    let end = -1;
    const from = start + '"mediaTour":'.length;
    for (let i = from; i < html.length; i++) {
      const c = html[i];
      if (inString) {
        if (c === "\\") i++;
        else if (c === '"') inString = false;
      } else if (c === '"') inString = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) {
        end = i + 1;
        break;
      }
    }
    try {
      const tour = JSON.parse(html.slice(from, end)) as {
        stops?: { name?: string | null; items?: { image?: Record<string, unknown> | null }[] }[];
      };
      for (const stop of tour.stops ?? []) {
        for (const item of stop.items ?? []) {
          const image = item.image as
            | {
                uri?: string;
                caption?: { user?: { localizedString?: string } } | null;
                assetMetadata?: { originalWidth?: number; originalHeight?: number } | null;
              }
            | null
            | undefined;
          if (!image?.uri) continue;
          const caption = image.caption?.user?.localizedString ?? "";
          found.push({
            uri: image.uri,
            label: [stop.name ?? "", caption].filter(Boolean).join(" · ").slice(0, 80),
            width: image.assetMetadata?.originalWidth ?? 0,
            height: image.assetMetadata?.originalHeight ?? 0,
          });
        }
      }
    } catch {
      /* fall through to the plain URL scan */
    }
  }
  if (found.length === 0) {
    for (const match of html.matchAll(/https:\/\/a0\.muscache\.com\/im\/pictures\/[^"?\\\s]+\.(?:jpe?g|png)/gi)) {
      if (/Hosting-|miso\/|prohost-api\//i.test(match[0])) found.push({ uri: match[0], label: "", width: 0, height: 0 });
    }
  }
  const seen = new Set<string>();
  return found.filter((p) => {
    if (!/^https:\/\/a0\.muscache\.com\/im\/pictures\//.test(p.uri) || seen.has(p.uri)) return false;
    seen.add(p.uri);
    return true;
  });
}

/** Width and height from a JPEG's SOF marker, or null. */
function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: (bytes[i + 5] << 8) | bytes[i + 6], width: (bytes[i + 7] << 8) | bytes[i + 8] };
    }
    i += 2 + length;
  }
  return null;
}

function safeImageUrl(raw: string, base: URL): string | null {
  try {
    const url = new URL(raw.replace(/\\u002F/gi, "/").replace(/\\\//g, "/").replace(/&amp;/g, "&"), base);
    if (url.protocol !== "https:" || url.username || url.port) return null;
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname) || /^\d+(\.\d+)+$/.test(url.hostname)) return null;
    if (/logo|icon|avatar|sprite|badge|agent|headshot|favicon|placeholder|map[-_]?static|staticmap/i.test(url.pathname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Listing photos on other sites: JSON-LD images, og:image tags, then large photo URLs in the page. */
function parseGenericPhotos(html: string, base: URL): ListingPhoto[] {
  const urls: string[] = [];
  for (const block of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    const walk = (node: unknown, inImage: boolean): void => {
      if (typeof node === "string") {
        if (inImage) urls.push(node);
      } else if (Array.isArray(node)) {
        node.forEach((n) => walk(n, inImage));
      } else if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node)) walk(v, inImage || k === "image" || k === "photo" || (inImage && (k === "url" || k === "contentUrl")));
      }
    };
    try {
      walk(JSON.parse(block[1]), false);
    } catch {
      /* ignore malformed blocks */
    }
  }
  for (const m of html.matchAll(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/gi)) urls.push(m[1]);
  for (const m of html.matchAll(/https?:(?:\/|\\\/|\\u002F){2}[^"'\s<>()]+?\.(?:jpe?g)(?=[?"'\s\\])/gi)) urls.push(m[0]);
  const seen = new Set<string>();
  const found: ListingPhoto[] = [];
  for (const raw of urls) {
    const url = safeImageUrl(raw, base);
    if (!url) continue;
    const key = url.replace(/[?#].*$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ uri: url, label: "", width: 0, height: 0 });
  }
  return found.slice(0, 40);
}

function choosePhotos(all: ListingPhoto[]): ListingPhoto[] {
  // Landscape photos suit a 16:9 film; keep portrait ones only for outside shots or to reach the minimum.
  const usable = all.filter((p) => !p.height || p.width / p.height >= 1.2 || OUTSIDE.test(p.label));
  const picked = usable.slice(0, HOST_MAX_PHOTOS);
  for (const p of all) {
    if (picked.length >= 3) break;
    if (!picked.includes(p)) picked.push(p);
  }
  return picked;
}

async function downloadJpeg(uri: string, generic = false): Promise<Uint8Array | null> {
  for (const candidate of generic ? [uri] : [uri, `${uri}?im_w=1920`]) {
    try {
      const response = await fetch(candidate, {
        headers: { Accept: "image/jpeg,image/*;q=0.8" },
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
      if (!isJpeg || bytes.length > MAX_PHOTO_BYTES) continue;
      if (generic) {
        // Other sites mix in thumbnails and agent photos: keep only large landscape-ish photos.
        const size = jpegSize(bytes);
        if (!size || size.width < 960 || size.width / size.height < 1.2) continue;
      }
      return bytes;
    } catch {
      /* try the next size */
    }
  }
  return null;
}

/**
 * Copies the photos from the host's own Airbnb listing into their private folder
 * (hosts/<user id>/<batch>/NN.jpg) and returns paths, room labels and short-lived previews.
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
  if (body.confirm_rights !== true) {
    return json({ error: "Confirm this is your listing and you can use its photos." }, 400);
  }

  const source: ListingSource = isListingSource(body.listing_source) ? body.listing_source : "airbnb";
  const listing = listingUrlFor(typeof body.listing_url === "string" ? body.listing_url : "", source);
  if (!listing) return json({ error: invalidListingMessage(source) }, 400);
  let pageUrl = listing.toString();
  if (source === "airbnb") {
    const roomId = listing.pathname.match(/\/rooms\/(?:plus\/)?(\d{3,25})/)?.[1] ?? null;
    if (!roomId || !isAirbnbHost(listing.hostname)) return json({ error: invalidListingMessage(source) }, 400);
    const host = listing.hostname.toLowerCase();
    pageUrl = `https://${host.startsWith("www.") ? host : `www.${host}`}/rooms/${roomId}`;
  } else if (!canFetchListing(listing, source)) {
    return json(
      { error: `We can't read photos from ${listing.hostname}. Add your photos below instead.`, code: "manual" },
      422,
    );
  }

  const supabase = createUserSupabase(token);
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const userId = userData.user?.id;
  if (userError || !userId) return json({ error: "Log in again to continue." }, 401);

  let html = "";
  try {
    const page = await fetch(pageUrl, {
      headers: BROWSER_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
    if (page.ok) html = await page.text();
    else console.error("listing import: page status", page.status);
  } catch (error) {
    console.error("listing import: page fetch failed", error instanceof Error ? error.message : error);
  }
  const generic = source !== "airbnb";
  const photos = html
    ? generic
      ? parseGenericPhotos(html, new URL(pageUrl))
      : choosePhotos(parsePhotos(html))
    : [];
  if (photos.length === 0) {
    return json(
      {
        error: html
          ? "We couldn't find photos on that listing. Add your photos below instead."
          : `${SOURCE_INFO[source].label} didn't let us read that page. Add your photos below instead.`,
        code: "manual",
      },
      422,
    );
  }

  const batch = crypto.randomUUID();
  // Other sites: download candidates first and keep the first large photos, in page order.
  let chosen = photos.map((photo) => ({ photo, bytes: null as Uint8Array | null }));
  if (generic) {
    const downloaded = await Promise.all(photos.map(async (photo) => ({ photo, bytes: await downloadJpeg(photo.uri, true) })));
    chosen = downloaded.filter((d) => d.bytes).slice(0, HOST_MAX_PHOTOS);
  }
  const results = await Promise.all(
    chosen.map(async ({ photo, bytes: fetched }, i) => {
      const bytes = fetched ?? (generic ? null : await downloadJpeg(photo.uri));
      if (!bytes) return null;
      const path = `hosts/${userId}/${batch}/${String(i).padStart(2, "0")}.jpg`;
      const { error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(path, bytes, { contentType: "image/jpeg", upsert: false });
      if (error) {
        console.error("listing import: upload failed", error.message);
        return null;
      }
      const { data: signed } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 60 * 60);
      return { path, label: photo.label, preview_url: signed?.signedUrl ?? null };
    }),
  );
  const imported = results.filter((r): r is NonNullable<typeof r> => r !== null);
  if (imported.length === 0) {
    return json({ error: "We couldn't download the listing photos. Add your photos below instead.", code: "manual" }, 502);
  }

  const title = html.match(/<meta property="og:title" content="([^"]{1,200})"/)?.[1] ?? null;
  return json({ photos: imported, title, found: photos.length });
}
