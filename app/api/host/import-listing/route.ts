import { connection } from "next/server";
import { isAirbnbHost } from "@/lib/commission";
import { HOST_MAX_PHOTOS, MAX_PHOTO_BYTES, MAX_URL_LENGTH, PHOTO_BUCKET } from "@/lib/constants";
import { json } from "@/lib/http";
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

async function downloadJpeg(uri: string): Promise<Uint8Array | null> {
  for (const candidate of [uri, `${uri}?im_w=1920`]) {
    try {
      const response = await fetch(candidate, {
        headers: { Accept: "image/jpeg,image/*;q=0.8" },
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
      if (isJpeg && bytes.length <= MAX_PHOTO_BYTES) return bytes;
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

  const raw = typeof body.listing_url === "string" ? body.listing_url.trim() : "";
  let roomId: string | null = null;
  let host = "www.airbnb.com";
  if (raw && raw.length <= MAX_URL_LENGTH) {
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (isAirbnbHost(url.hostname)) {
        roomId = url.pathname.match(/\/rooms\/(?:plus\/)?(\d{3,25})/)?.[1] ?? null;
        host = url.hostname.toLowerCase().startsWith("www.") ? url.hostname.toLowerCase() : `www.${url.hostname.toLowerCase()}`;
      }
    } catch {
      roomId = null;
    }
  }
  if (!roomId) {
    return json({ error: "Paste the full link to your Airbnb listing, like airbnb.com/rooms/12345678." }, 400);
  }

  const supabase = createUserSupabase(token);
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const userId = userData.user?.id;
  if (userError || !userId) return json({ error: "Log in again to continue." }, 401);

  let html = "";
  try {
    const page = await fetch(`https://${host}/rooms/${roomId}`, {
      headers: BROWSER_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
    if (page.ok) html = await page.text();
    else console.error("listing import: page status", page.status);
  } catch (error) {
    console.error("listing import: page fetch failed", error instanceof Error ? error.message : error);
  }
  const photos = html ? choosePhotos(parsePhotos(html)) : [];
  if (photos.length === 0) {
    return json(
      { error: "We couldn't read the photos on that listing. Add your photos below instead." },
      422,
    );
  }

  const batch = crypto.randomUUID();
  const results = await Promise.all(
    photos.map(async (photo, i) => {
      const bytes = await downloadJpeg(photo.uri);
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
    return json({ error: "We couldn't download the listing photos. Add your photos below instead." }, 502);
  }

  const title = html.match(/<meta property="og:title" content="([^"]{1,200})"/)?.[1] ?? null;
  return json({ photos: imported, title, found: photos.length });
}
