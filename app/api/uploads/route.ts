import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { isPasscodeRequired, isStudioUnlocked } from "@/lib/auth";
import { MAX_FULL_PHOTOS, MAX_PHOTO_BYTES, PHOTO_BUCKET } from "@/lib/constants";
import { json } from "@/lib/http";
import { createAdminSupabase } from "@/lib/supabase";

type FileRequest = { type: string; size: number };

/**
 * Signs one-time upload URLs for listing photos, so the browser uploads straight
 * to the private "listing-photos" bucket (Vercel caps request bodies at ~4.5 MB).
 * Studio-only: gated by STUDIO_PASSCODE like the job APIs.
 */
export async function POST(request: Request) {
  await connection();
  if (isPasscodeRequired() && !(await isStudioUnlocked())) {
    return json({ error: "Enter the studio passcode to continue." }, 401);
  }

  const admin = createAdminSupabase();
  if (!admin) {
    return json(
      { error: "Photo uploads need SUPABASE_SERVICE_ROLE_KEY in the Vercel project settings." },
      503,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send the photo list as JSON." }, 400);
  }
  const files = (body as { files?: unknown })?.files;
  if (!Array.isArray(files) || files.length === 0 || files.length > MAX_FULL_PHOTOS) {
    return json({ error: `Upload between 1 and ${MAX_FULL_PHOTOS} photos.` }, 400);
  }

  const batch = randomUUID();
  const uploads: { path: string; token: string }[] = [];
  for (const [index, raw] of (files as FileRequest[]).entries()) {
    const type = raw?.type;
    if (type !== "image/jpeg" && type !== "image/png") {
      return json({ error: `Photo ${index + 1} must be a JPG or PNG.` }, 400);
    }
    if (typeof raw.size !== "number" || raw.size <= 0 || raw.size > MAX_PHOTO_BYTES) {
      return json({ error: `Photo ${index + 1} must be under 10 MB.` }, 400);
    }
    const ext = type === "image/png" ? "png" : "jpg";
    const path = `uploads/${batch}/${String(index).padStart(2, "0")}.${ext}`;
    const { data, error } = await admin.storage.from(PHOTO_BUCKET).createSignedUploadUrl(path);
    if (error || !data) {
      console.error("signed upload url failed", error?.message);
      return json({ error: "The studio could not prepare the photo upload." }, 500);
    }
    uploads.push({ path: data.path, token: data.token });
  }

  return json({ bucket: PHOTO_BUCKET, uploads });
}
