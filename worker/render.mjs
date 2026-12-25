#!/usr/bin/env node
// TourCut render worker. Runs in GitHub Actions (see .github/workflows/render.yml).
//
// For each queued job that has photos:
//   1. Claim it (queued -> processing).
//   2. Plan the shots with a vision model (prompts.mjs).
//   3. Turn each photo into a 5 s clip with Kling via Vercel AI Gateway.
//      A clip that fails falls back to a photo-motion move so the film still finishes.
//   4. Assemble the film with ffmpeg (film.mjs) and upload it to Supabase storage.
//   5. Mark the job ready, or failed with the reason.
//
// Add-ons for a ready 1080p film (tier "vertical" / "music", parent_job_id = the film) reuse
// the film's saved clips, so they cost no new video credits (music: one Suno track).
//
// Local test without any keys:  node worker/render.mjs --local <photos-dir> <out-dir> [preview]
import { createClient } from "@supabase/supabase-js";
import { experimental_generateVideo as generateVideo, generateText } from "ai";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ENHANCE_MODEL, aiEnhance, ffmpegEnhance, zipFiles } from "./enhance.mjs";
import { addMusic, assembleFilm, photoMotionClip } from "./film.mjs";
import { cinematicPlan } from "./cinematic.mjs";
import { HIGGSFIELD_ON, HIGGSFIELD_VIDEO, HiggsfieldFatalError, filmCost, higgsfieldFilm } from "./higgsfield.mjs";
import { WALKTHROUGH_MODEL, museInput, startFresh, walkthroughScript } from "./walkthrough.mjs";
import { PLANNER_SYSTEM, SHOT_GUARDRAILS, plannerUserText } from "./prompts.mjs";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://bmwlwrondakkgyppppox.supabase.co";
const VIDEO_MODEL = process.env.VIDEO_MODEL || "klingai/kling-v2.6-i2v";
// Free mode: no paid AI calls. Shots are slow pan-and-zoom moves on the photos
// (ffmpeg), so the whole pipeline can be tested at no cost. On when VIDEO_MODEL is
// "none" / "free" / "photo-motion", or automatically when there is no AI Gateway key.
// Higgsfield (HF_API_KEY_ID + HF_API_KEY_SECRET) comes first when its key is set: films use
// Muse Video 2.0 walkthroughs and photo jobs use Muse Image 2.0 (higgsfield.mjs).
// kie.ai (KIE_API_KEY): image-to-video through kie.ai's task API. Used for clips
// when there is no Higgsfield key, and always for the Suno music add-on. Default model: Wan 3.0 (Alibaba "HappyWan"). Paid films use
// KIE_RESOLUTION (default 1080P); free previews always use PREVIEW_RESOLUTION (720P).
// Also supported: KIE_VIDEO_MODEL=kling-2.6/image-to-video.
const KIE_API_KEY = process.env.KIE_API_KEY?.trim() || "";
// Default: Muse Video 2.0 walkthrough tours (walkthrough.mjs). "wan/3-0-video" switches back
// to one Wan clip per photo (1080P for paid films).
const KIE_VIDEO_MODEL = process.env.KIE_VIDEO_MODEL || WALKTHROUGH_MODEL;
const KIE_RESOLUTION = process.env.KIE_RESOLUTION || "1080P";
const PREVIEW_RESOLUTION = "720P";
const FREE_MODE =
  ["none", "free", "photo-motion"].includes(VIDEO_MODEL.toLowerCase()) ||
  (!process.env.AI_GATEWAY_API_KEY && !KIE_API_KEY && !HIGGSFIELD_ON);
const CLIP_ENGINE = FREE_MODE ? "photo-motion (free mode)" : HIGGSFIELD_ON ? `higgsfield ${HIGGSFIELD_VIDEO}` : KIE_API_KEY ? `kie.ai ${KIE_VIDEO_MODEL}` : VIDEO_MODEL;
const WALKTHROUGH = !FREE_MODE && (HIGGSFIELD_ON || (Boolean(KIE_API_KEY) && KIE_VIDEO_MODEL === WALKTHROUGH_MODEL));
const PLANNER_MODEL = process.env.PLANNER_MODEL || "google/gemini-2.5-flash";
const MAX_FILMS_PER_DAY = Number(process.env.MAX_FILMS_PER_DAY || 10);
const MAX_JOBS_PER_RUN = Number(process.env.MAX_JOBS_PER_RUN || 3);
const CLIP_CONCURRENCY = 3;
const PHOTO_BUCKET = "listing-photos";
const VIDEO_BUCKET = "listing-videos";
// Studio uploads: uploads/<batch>/NN.jpg. Host uploads: hosts/<user id>/<batch>/NN.jpg.
const PHOTO_PATH = /^(uploads\/[0-9a-f-]{36}|hosts\/[0-9a-f-]{36}\/[0-9a-f-]{36})\/\d{2}\.(jpg|png)$/;

const log = (...args) => console.log(new Date().toISOString(), ...args);

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

// ── Shot planning ────────────────────────────────────────────────────────────

/** Planner-free plan: room labels (from the Airbnb import) or upload order. */
function defaultPlan(labels, count, tier) {
  return cinematicPlan(labels, count, tier);
}

function parsePlan(text, count, tier) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  let parsed;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return null;
  }
  const seen = new Set();
  const shots = (Array.isArray(parsed.shots) ? parsed.shots : [])
    .filter((s) => Number.isInteger(s?.photo) && s.photo >= 0 && s.photo < count && typeof s.prompt === "string")
    // A photo appears once, except the closing hero may reuse the opening exterior.
    .filter((s) => (/^hero/.test(s.room) || !seen.has(s.photo) ? (seen.add(s.photo), true) : false))
    .map((s) => ({ photo: s.photo, room: String(s.room || "unknown").slice(0, 40), prompt: s.prompt.slice(0, 600) }));
  const limit = tier === "preview" ? 4 : 12;
  return shots.length > 0 ? shots.slice(0, limit) : null;
}

async function planShots(job, photoUrls) {
  // The vision planner runs on the AI Gateway; without that key, use the cinematic default plan.
  if (FREE_MODE || !process.env.AI_GATEWAY_API_KEY) return { shots: defaultPlan(job.photo_labels, photoUrls.length, job.tier), planner: "default" };
  try {
    const { text } = await generateText({
      model: PLANNER_MODEL,
      system: PLANNER_SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: plannerUserText(job) },
            ...photoUrls.flatMap((url, i) => [
              { type: "text", text: `Photo ${i}:` },
              { type: "image", image: new URL(url) },
            ]),
          ],
        },
      ],
      maxRetries: 2,
    });
    const shots = parsePlan(text, photoUrls.length, job.tier);
    if (shots) return { shots, planner: PLANNER_MODEL };
    log("planner returned no usable plan; using the cinematic default");
  } catch (error) {
    log("planner failed; using the cinematic default:", error.message);
  }
  return { shots: defaultPlan(job.photo_labels, photoUrls.length, job.tier), planner: "default" };
}

// ── Clips ────────────────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function kieRequest(pathAndQuery, init = {}) {
  const response = await fetch(`https://api.kie.ai${pathAndQuery}`, {
    ...init,
    headers: { Authorization: `Bearer ${KIE_API_KEY}`, "Content-Type": "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(30_000),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.code !== 200) {
    throw new Error(`kie.ai ${response.status}: ${body?.msg || "request failed"}`);
  }
  return body.data;
}

/** Request body per kie.ai model: silent 5 s, 16:9 clip from one photo. */
function kieInput(imageUrl, text, tier) {
  const resolution = tier === "preview" ? PREVIEW_RESOLUTION : KIE_RESOLUTION;
  if (KIE_VIDEO_MODEL.startsWith("wan/")) {
    return { prompt: text, first_frame_url: imageUrl, resolution, aspect_ratio: "16:9", duration: 5, audio: false };
  }
  return { prompt: text, image_urls: [imageUrl], sound: false, duration: "5" };
}

/** One 5 s clip from kie.ai: create the task, poll until success or fail, download. */
async function kieClip(imageUrl, prompt, tier, out) {
  const { taskId } = await kieRequest("/api/v1/jobs/createTask", {
    method: "POST",
    body: JSON.stringify({
      model: KIE_VIDEO_MODEL,
      input: kieInput(imageUrl, (prompt + SHOT_GUARDRAILS).slice(0, 2500), tier),
    }),
  });
  const deadline = Date.now() + 12 * 60 * 1000;
  while (Date.now() < deadline) {
    await sleep(8000);
    const task = await kieRequest(`/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`);
    if (task.state === "fail") throw new Error(`kie.ai task failed: ${task.failMsg || task.failCode || "unknown"}`);
    if (task.state === "success") {
      const result = typeof task.resultJson === "string" ? JSON.parse(task.resultJson || "{}") : task.resultJson || {};
      const url = result.resultUrls?.[0];
      if (!url) throw new Error("kie.ai returned no video URL");
      const video = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!video.ok) throw new Error(`kie.ai video download failed: ${video.status}`);
      await writeFile(out, Buffer.from(await video.arrayBuffer()));
      return;
    }
  }
  throw new Error("kie.ai task timed out after 12 minutes");
}

/** One Muse walkthrough segment; returns the result URL so the next segment can continue it. */
async function museSegment(input, out) {
  const { taskId } = await kieRequest("/api/v1/jobs/createTask", {
    method: "POST",
    body: JSON.stringify({ model: WALKTHROUGH_MODEL, input }),
  });
  const deadline = Date.now() + 15 * 60 * 1000;
  while (Date.now() < deadline) {
    await sleep(10_000);
    const task = await kieRequest(`/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`);
    if (task.state === "fail") throw new Error(`Muse task failed: ${task.failMsg || task.failCode || "unknown"}`);
    if (task.state === "success") {
      const result = typeof task.resultJson === "string" ? JSON.parse(task.resultJson || "{}") : task.resultJson || {};
      const url = result.resultUrls?.[0];
      if (!url) throw new Error("Muse returned no video URL");
      const video = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      if (!video.ok) throw new Error(`Muse video download failed: ${video.status}`);
      await writeFile(out, Buffer.from(await video.arrayBuffer()));
      return url;
    }
  }
  throw new Error("Muse task timed out after 15 minutes");
}

/**
 * Films the walkthrough script segment by segment. Each segment continues the previous
 * one's video, so the camera never cuts. A failed segment is retried once, then restarted
 * on its own first photo; if that fails too, its photos fall back to photo motion.
 */
async function makeWalkthrough({ script, photoFiles, photoUrls, dir, beforeSegment, onSegmentDone }) {
  const clips = [];
  let previousUrl = null;
  for (const [n, planned] of script.entries()) {
    await beforeSegment(); // throws when the host cancelled: no new paid segments start
    const out = path.join(dir, `segment-${String(n).padStart(2, "0")}.mp4`);
    const attempts = previousUrl && planned.continues ? [planned, planned, startFresh(planned)] : [startFresh(planned), startFresh(planned)];
    let done = false;
    for (const [a, segment] of attempts.entries()) {
      try {
        const from = segment.continues ? previousUrl : null;
        previousUrl = HIGGSFIELD_ON
          ? await higgsfieldFilm(segment, photoUrls, from, out)
          : await museSegment(museInput(segment, photoUrls, from), out);
        log(`segment ${n + 1}/${script.length} (${segment.stops.join(" + ")}): Muse ok${a ? ` on attempt ${a + 1}` : ""}`);
        clips.push({ file: out, engine: CLIP_ENGINE, segment: n });
        done = true;
        break;
      } catch (error) {
        log(`segment ${n + 1}/${script.length}: attempt ${a + 1} failed (${error.message})`);
        if (error instanceof HiggsfieldFatalError || /credit|insufficient|402/i.test(error.message)) break; // retrying won't help
      }
    }
    if (!done) {
      previousUrl = null; // the next segment starts fresh on its own photo
      for (const [k, photo] of planned.photos.entries()) {
        const file = path.join(dir, `segment-${String(n).padStart(2, "0")}-${k}.mp4`);
        await photoMotionClip(photoFiles[photo], file, n + k);
        clips.push({ file, engine: "photo-motion", segment: n });
      }
    }
    await onSegmentDone(n + 1, script.length);
  }
  return clips;
}

async function aiClip(imageUrl, prompt, tier, out) {
  if (KIE_API_KEY) return kieClip(imageUrl, prompt, tier, out);
  const mode = tier === "preview" ? "std" : "pro";
  const result = await generateVideo({
    model: VIDEO_MODEL,
    prompt: { image: imageUrl, text: prompt + SHOT_GUARDRAILS },
    duration: 5,
    aspectRatio: "16:9",
    generateAudio: false,
    providerOptions: { klingai: { mode } },
    maxRetries: 1,
    poll: { intervalMs: 5000, timeoutMs: 12 * 60 * 1000 },
  });
  const video = result.videos?.[0];
  if (!video?.uint8Array?.length) throw new Error("the video model returned no video");
  await writeFile(out, video.uint8Array);
}

// Music add-on: one instrumental from Suno via kie.ai (~12 credits, about a minute).
const MUSIC_STYLE =
  process.env.MUSIC_STYLE ||
  "warm upscale cinematic acoustic, soft piano and guitar, travel commercial, relaxed, 90 bpm, instrumental";
const SITE_URL = process.env.SITE_URL || "https://tourcut-hazel.vercel.app";

async function sunoTrack(out) {
  if (!KIE_API_KEY) throw new Error("Music needs KIE_API_KEY.");
  const { taskId } = await kieRequest("/api/v1/generate", {
    method: "POST",
    body: JSON.stringify({
      customMode: true,
      instrumental: true,
      model: process.env.MUSIC_MODEL || "V4_5",
      title: "TourCut film score",
      style: MUSIC_STYLE,
      prompt: "",
      callBackUrl: `${SITE_URL}/api/noop`, // required by kie.ai; we poll instead
    }),
  });
  const deadline = Date.now() + 8 * 60 * 1000;
  while (Date.now() < deadline) {
    await sleep(10_000);
    const task = await kieRequest(`/api/v1/generate/record-info?taskId=${encodeURIComponent(taskId)}`);
    const status = String(task?.status || "");
    if (/FAIL|ERROR/.test(status)) throw new Error(`music generation failed: ${task.errorMessage || status}`);
    if (status === "SUCCESS" || status === "FIRST_SUCCESS") {
      const track = (task.response?.sunoData || []).find((t) => t.audioUrl);
      if (!track) continue; // FIRST_SUCCESS can arrive before the file is ready
      const audio = await fetch(track.audioUrl, { signal: AbortSignal.timeout(120_000) });
      if (!audio.ok) throw new Error(`music download failed: ${audio.status}`);
      await writeFile(out, Buffer.from(await audio.arrayBuffer()));
      return out;
    }
  }
  throw new Error("music generation timed out after 8 minutes");
}

async function makeClips({ shots, photoFiles, photoUrls, tier, dir, useAi, onClipDone = () => {}, beforeClip = async () => {} }) {
  let done = 0;
  return mapLimit(shots, CLIP_CONCURRENCY, async (shot, i) => {
    const out = path.join(dir, `clip-${String(i).padStart(2, "0")}.mp4`);
    let result = null;
    await beforeClip(); // throws when the host cancelled: no new paid clips start
    if (useAi) {
      try {
        await aiClip(photoUrls[shot.photo], shot.prompt, tier, out);
        log(`shot ${i + 1}/${shots.length} (${shot.room}): AI clip ok`);
        result = { file: out, engine: CLIP_ENGINE };
      } catch (error) {
        log(`shot ${i + 1}/${shots.length}: AI clip failed (${error.message}); using photo motion`);
      }
    }
    if (!result) {
      await photoMotionClip(photoFiles[shot.photo], out, i);
      result = { file: out, engine: "photo-motion" };
    }
    done += 1;
    await onClipDone(done, shots.length);
    return result;
  });
}

// ── Supabase ─────────────────────────────────────────────────────────────────

function admin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set.");
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function claimNextJob(db) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await db
    .from("listing_video_jobs")
    .select("id", { count: "exact", head: true })
    .in("tier", ["preview", "full", "photos"]) // add-ons reuse saved clips; they don't count
    .gte("render_started_at", since);
  if (countError) throw new Error(`daily cap check failed: ${countError.message}`);
  if ((count ?? 0) >= MAX_FILMS_PER_DAY) {
    log(`daily cap reached (${count}/${MAX_FILMS_PER_DAY}); leaving the rest queued`);
    return null;
  }

  const { data: candidates, error } = await db
    .from("listing_video_jobs")
    .select("id")
    .eq("status", "queued")
    .neq("fulfilment_channel", "pivot")
    .not("photo_paths", "eq", "{}")
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) throw new Error(`queue read failed: ${error.message}`);
  if (!candidates?.length) return null;

  const now = new Date().toISOString();
  const { data: claimed, error: claimError } = await db
    .from("listing_video_jobs")
    .update({ status: "processing", render_started_at: now, updated_at: now, error_message: null, render_stage: "Starting", render_progress: 2 })
    .eq("id", candidates[0].id)
    .eq("status", "queued")
    .select("*")
    .maybeSingle();
  if (claimError) throw new Error(`claim failed: ${claimError.message}`);
  return claimed; // null if another run took it first
}

/** Best-effort progress for the host's status bar; never fails the render. */
async function setProgress(db, id, stage, progress) {
  const { error } = await db
    .from("listing_video_jobs")
    .update({ render_stage: stage, render_progress: Math.round(progress), updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "processing"); // never overwrite a cancelled film
  if (error) log(`progress update failed for ${id}:`, error.message);
}

async function finishJob(db, id, fields) {
  const { error } = await db
    .from("listing_video_jobs")
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "processing"); // a host may have cancelled it meanwhile
  if (error) log(`could not update job ${id}:`, error.message);
}

class CancelledError extends Error {}

/** Throws if the host cancelled the film; checked between stages so we stop spending. */
async function stopIfCancelled(db, id) {
  const { data, error } = await db.from("listing_video_jobs").select("status").eq("id", id).maybeSingle();
  if (!error && data?.status === "cancelled") throw new CancelledError("cancelled by the host");
}

// ── Enhance-photos jobs ──────────────────────────────────────────────────────

async function enhanceAll(photoFiles, dir, notes, useAi, photoUrls = []) {
  return mapLimit(photoFiles, CLIP_CONCURRENCY, async (file, i) => {
    const out = path.join(dir, `tourcut-enhanced-${String(i + 1).padStart(2, "0")}.jpg`);
    if (useAi) {
      try {
        await aiEnhance(file, out, notes, photoUrls[i]);
        log(`photo ${i + 1}/${photoFiles.length}: AI enhance ok`);
        return { file: out, engine: ENHANCE_MODEL };
      } catch (error) {
        log(`photo ${i + 1}/${photoFiles.length}: AI enhance failed (${error.message}); using colour pass`);
      }
    }
    await ffmpegEnhance(file, out);
    return { file: out, engine: "ffmpeg" };
  });
}

async function processPhotosJob(db, job, photoFiles, photoUrls, dir) {
  const useAi = !FREE_MODE && (HIGGSFIELD_ON || Boolean(process.env.AI_GATEWAY_API_KEY));
  const results = await enhanceAll(photoFiles, dir, job.notes, useAi, photoUrls);
  if (useAi && results.every((r) => r.engine === "ffmpeg")) {
    throw new Error(`Every AI enhance failed. Check the ${HIGGSFIELD_ON ? "Higgsfield API" : "AI Gateway"} key and balance.`);
  }
  const store = db.storage.from(VIDEO_BUCKET);
  const stamp = Date.now();
  const urls = [];
  for (const [i, r] of results.entries()) {
    const key = `photos/${job.id}/${stamp}-${String(i + 1).padStart(2, "0")}.jpg`;
    const up = await store.upload(key, await readFile(r.file), { contentType: "image/jpeg", upsert: true });
    if (up.error) throw new Error(`photo ${i + 1} upload failed: ${up.error.message}`);
    urls.push(store.getPublicUrl(key).data.publicUrl);
  }
  const zip = path.join(dir, "tourcut-enhanced-photos.zip");
  await zipFiles(results.map((r) => r.file), zip);
  const zipKey = `photos/${job.id}/${stamp}-tourcut-enhanced-photos.zip`;
  const upZip = await store.upload(zipKey, await readFile(zip), { contentType: "application/zip", upsert: true });
  if (upZip.error) throw new Error(`zip upload failed: ${upZip.error.message}`);

  await finishJob(db, job.id, {
    status: "ready",
    render_stage: "Ready",
    render_progress: 100,
    enhanced_photos: urls,
    download_url: store.getPublicUrl(zipKey).data.publicUrl,
    thumbnail_url: urls[0],
    completed_at: new Date().toISOString(),
    error_message: null,
    shot_plan: { enhance_model: ENHANCE_MODEL, photos: results.map((r, i) => ({ photo: i, engine: r.engine })) },
  });
  log(`job ${job.id}: ${urls.length} photos enhanced`);
}

// ── Add-ons (vertical cut, music) ────────────────────────────────────────────

const ADDON_FILE = /^films\/[0-9a-f-]{36}\/[\w./-]+\.(mp4|mp3)$/;

async function downloadTo(db, bucket, key, file) {
  const { data, error } = await db.storage.from(bucket).download(key);
  if (error) throw new Error(`download of ${path.basename(key)} failed: ${error.message}`);
  await writeFile(file, Buffer.from(await data.arrayBuffer()));
  return file;
}

/** Storage key of a public listing-videos URL (strips any query string). */
function videoKey(url) {
  const marker = `/object/public/${VIDEO_BUCKET}/`;
  const at = (url || "").indexOf(marker);
  return at < 0 ? null : decodeURIComponent(url.slice(at + marker.length).split("?")[0]);
}

async function uploadTo(db, key, file, contentType) {
  const store = db.storage.from(VIDEO_BUCKET);
  const up = await store.upload(key, await readFile(file), { contentType, upsert: true });
  if (up.error) throw new Error(`upload of ${path.basename(key)} failed: ${up.error.message}`);
  return store.getPublicUrl(key).data.publicUrl;
}

/** Swaps a ready film's audio for the music track; returns the new public URL. */
async function remuxWithMusic(db, film, musicFile, dir, name) {
  const key = videoKey(film.video_url);
  if (!key) throw new Error(`film ${film.id} has no stored video`);
  const src = await downloadTo(db, VIDEO_BUCKET, key, path.join(dir, `${name}-src.mp4`));
  const out = await addMusic(src, musicFile, path.join(dir, `${name}-music.mp4`));
  const url = await uploadTo(db, `films/${film.id}/${film.tier}-${Date.now()}-music.mp4`, out, "video/mp4");
  const { error } = await db
    .from("listing_video_jobs")
    .update({ video_url: url, updated_at: new Date().toISOString() })
    .eq("id", film.id)
    .eq("status", "ready");
  if (error) throw new Error(`could not update film ${film.id}: ${error.message}`);
  return url;
}

async function processAddon(db, job, dir) {
  const { data: parent, error } = await db.from("listing_video_jobs").select("*").eq("id", job.parent_job_id).maybeSingle();
  if (error || !parent) throw new Error("The 1080p film for this add-on was not found.");
  if (parent.tier !== "full" || parent.status !== "ready") throw new Error("The 1080p film is not ready.");

  if (job.tier === "vertical") {
    const clipKeys = (parent.clip_paths || []).filter((k) => ADDON_FILE.test(k));
    if (clipKeys.length === 0) throw new Error("This film has no saved clips to reframe; re-render the 1080p film first.");
    await setProgress(db, job.id, "Getting your clips", 10);
    const clips = [];
    for (const [i, key] of clipKeys.entries()) {
      clips.push(await downloadTo(db, VIDEO_BUCKET, key, path.join(dir, `clip-${String(i).padStart(2, "0")}.mp4`)));
    }
    const heroKey = [parent.hero_photo_path, ...(parent.photo_paths || [])].find((p) => p && PHOTO_PATH.test(p));
    if (!heroKey) throw new Error("No photo for the closing card.");
    const hero = await downloadTo(db, PHOTO_BUCKET, heroKey, path.join(dir, `hero${path.extname(heroKey)}`));
    const music = parent.music_path && ADDON_FILE.test(parent.music_path)
      ? await downloadTo(db, VIDEO_BUCKET, parent.music_path, path.join(dir, "music.mp3"))
      : null;

    await stopIfCancelled(db, job.id);
    await setProgress(db, job.id, "Reframing for TikTok and Reels", 30);
    const { film, thumbnail, duration } = await assembleFilm({
      clips, heroPhoto: hero, closingText: parent.closing_text, preview: false, dir, vertical: true, music,
      walkthrough: parent.shot_plan?.planner === "walkthrough script",
    });

    await stopIfCancelled(db, job.id);
    await setProgress(db, job.id, "Uploading your vertical cut", 92);
    const stamp = Date.now();
    const videoUrl = await uploadTo(db, `films/${job.id}/vertical-${stamp}.mp4`, film, "video/mp4");
    const thumbUrl = await uploadTo(db, `films/${job.id}/vertical-${stamp}.jpg`, thumbnail, "image/jpeg");
    await finishJob(db, job.id, {
      status: "ready", render_stage: "Ready", render_progress: 100,
      video_url: videoUrl, thumbnail_url: thumbUrl,
      duration_seconds: Math.round(duration * 10) / 10,
      completed_at: new Date().toISOString(), error_message: null,
      shot_plan: { addon: "vertical", size: "1080x1920", clips: clipKeys.length, music: Boolean(music) },
    });
    log(`job ${job.id}: vertical cut ready (${duration.toFixed(1)} s)`);
    return;
  }

  // Music: one track per film, added to the 1080p film and its vertical cut (no re-render).
  await setProgress(db, job.id, "Composing your music", 15);
  const track = await sunoTrack(path.join(dir, "music.mp3"));
  await stopIfCancelled(db, job.id);
  await setProgress(db, job.id, "Adding music to your film", 70);
  const musicKey = `films/${parent.id}/music-${Date.now()}.mp3`;
  await uploadTo(db, musicKey, track, "audio/mpeg");
  const filmUrl = await remuxWithMusic(db, parent, track, dir, "full");
  const { error: musicError } = await db
    .from("listing_video_jobs")
    .update({ music_path: musicKey, updated_at: new Date().toISOString() })
    .eq("id", parent.id);
  if (musicError) throw new Error(`could not save the music track: ${musicError.message}`);

  const { data: verticals } = await db
    .from("listing_video_jobs")
    .select("*")
    .eq("parent_job_id", parent.id)
    .eq("tier", "vertical")
    .eq("status", "ready");
  for (const v of verticals || []) {
    await setProgress(db, job.id, "Adding music to your vertical cut", 85);
    await remuxWithMusic(db, v, track, dir, `vertical-${v.id}`);
  }

  await finishJob(db, job.id, {
    status: "ready", render_stage: "Ready", render_progress: 100,
    video_url: filmUrl, thumbnail_url: parent.thumbnail_url, duration_seconds: parent.duration_seconds,
    completed_at: new Date().toISOString(), error_message: null,
    shot_plan: { addon: "music", style: MUSIC_STYLE, track: musicKey, verticals: (verticals || []).length },
  });
  log(`job ${job.id}: music added to film ${parent.id} and ${(verticals || []).length} vertical cut(s)`);
}

async function processJob(db, job) {
  const dir = await mkdtemp(path.join(os.tmpdir(), `tourcut-${job.id}-`));
  try {
    if (job.tier === "vertical" || job.tier === "music") {
      await processAddon(db, job, dir);
      return;
    }
    const paths = (job.photo_paths || []).filter((p) => PHOTO_PATH.test(p));
    const minimum = job.tier === "photos" ? 1 : 3;
    if (paths.length < minimum) throw new Error(`Needs at least ${minimum} uploaded photos; found ${paths.length}.`);
    log(`job ${job.id}: clips by ${CLIP_ENGINE}`);

    await setProgress(db, job.id, "Getting your photos ready", 5);
    const photoFiles = [];
    const photoUrls = [];
    for (const [i, p] of paths.entries()) {
      const { data, error } = await db.storage.from(PHOTO_BUCKET).download(p);
      if (error) throw new Error(`photo ${i + 1} download failed: ${error.message}`);
      const file = path.join(dir, `photo-${String(i).padStart(2, "0")}${path.extname(p)}`);
      await writeFile(file, Buffer.from(await data.arrayBuffer()));
      photoFiles.push(file);
      const { data: signed, error: signError } = await db.storage.from(PHOTO_BUCKET).createSignedUrl(p, 2 * 60 * 60); // outlasts the 90-minute run
      if (signError) throw new Error(`photo ${i + 1} signing failed: ${signError.message}`);
      photoUrls.push(signed.signedUrl);
    }

    if (job.tier === "photos") {
      await setProgress(db, job.id, "Retouching your photos", 20);
      await processPhotosJob(db, job, photoFiles, photoUrls, dir);
      return;
    }

    await stopIfCancelled(db, job.id);
    await setProgress(db, job.id, "Planning your shots", 10);
    let shots;
    let planner;
    let clips;
    let script = null;
    if (WALKTHROUGH) {
      script = walkthroughScript(job.photo_labels, photoFiles.length, job.tier, { closingText: job.closing_text });
      planner = "walkthrough script";
      // One "shot" per stop keeps the studio view and the hero photo lookup working.
      shots = script.flatMap((seg) => seg.photos.map((photo, k) => ({ photo, room: seg.stops[k], prompt: seg.prompt })));
      log(`job ${job.id}: walkthrough of ${shots.length} stops in ${script.length} Muse segment(s)`);
      await setProgress(db, job.id, `Filming part 1 of ${script.length}`, 15);
      clips = await makeWalkthrough({
        script, photoFiles, photoUrls, dir,
        beforeSegment: () => stopIfCancelled(db, job.id),
        onSegmentDone: (done, total) =>
          setProgress(db, job.id, done < total ? `Filming part ${done + 1} of ${total}` : "Editing your film", 15 + (65 * done) / total),
      });
    } else {
      ({ shots, planner } = await planShots(job, photoUrls));
      log(`job ${job.id}: ${shots.length} shots planned by ${planner}`);
      await setProgress(db, job.id, `Filming shot 1 of ${shots.length}`, 15);
      clips = await makeClips({
        shots, photoFiles, photoUrls, tier: job.tier, dir, useAi: !FREE_MODE,
        beforeClip: () => stopIfCancelled(db, job.id),
        onClipDone: (done, total) =>
          setProgress(
            db, job.id,
            done < total ? `Filming shot ${done + 1} of ${total}` : "Editing your film",
            15 + (65 * done) / total,
          ),
      });
    }
    if (!FREE_MODE && clips.every((c) => c.engine === "photo-motion")) {
      throw new Error(
        HIGGSFIELD_ON
          ? "Every AI clip failed. Check the Higgsfield API key and balance (console.higgsfield.ai)."
          : KIE_API_KEY
          ? "Every AI clip failed. Check the kie.ai credit balance (kie.ai → Billing) and key."
          : "Every AI clip failed. Check the AI Gateway key and credit balance.",
      );
    }

    await stopIfCancelled(db, job.id);
    await setProgress(db, job.id, "Editing your film", 82);
    const heroIndex = shots[shots.length - 1].photo;
    const hero = photoFiles[heroIndex];
    const { film, thumbnail, duration } = await assembleFilm({
      clips: clips.map((c) => c.file),
      heroPhoto: hero,
      closingText: job.closing_text,
      preview: job.tier === "preview",
      dir,
      walkthrough: WALKTHROUGH,
    });

    await stopIfCancelled(db, job.id);
    await setProgress(db, job.id, "Uploading your film", 94);
    const stamp = Date.now();
    const filmPath = `films/${job.id}/${job.tier}-${stamp}.mp4`;
    const thumbPath = `films/${job.id}/${job.tier}-${stamp}.jpg`;
    const store = db.storage.from(VIDEO_BUCKET);
    const up1 = await store.upload(filmPath, await readFile(film), { contentType: "video/mp4", upsert: true });
    if (up1.error) throw new Error(`film upload failed: ${up1.error.message}`);
    const up2 = await store.upload(thumbPath, await readFile(thumbnail), { contentType: "image/jpeg", upsert: true });
    if (up2.error) throw new Error(`thumbnail upload failed: ${up2.error.message}`);

    // 1080p films keep their clips so the vertical cut can be made without new AI credits.
    const clipPaths = [];
    if (job.tier === "full") {
      for (const [i, c] of clips.entries()) {
        const key = `films/${job.id}/clips/${String(i).padStart(2, "0")}.mp4`;
        const up = await store.upload(key, await readFile(c.file), { contentType: "video/mp4", upsert: true });
        if (up.error) {
          log(`job ${job.id}: clip ${i + 1} save failed (${up.error.message}); vertical cut unavailable`);
          clipPaths.length = 0;
          break;
        }
        clipPaths.push(key);
      }
    }

    await finishJob(db, job.id, {
      status: "ready",
      render_stage: "Ready",
      render_progress: 100,
      ...(job.tier === "full" ? { clip_paths: clipPaths, hero_photo_path: paths[heroIndex] } : {}),
      video_url: store.getPublicUrl(filmPath).data.publicUrl,
      thumbnail_url: store.getPublicUrl(thumbPath).data.publicUrl,
      duration_seconds: Math.round(duration * 10) / 10,
      completed_at: new Date().toISOString(),
      error_message: null,
      shot_plan: script
        ? {
            planner,
            video_model: CLIP_ENGINE,
            segments: script.map((seg, n) => ({
              ...seg,
              engine: clips.filter((c) => c.segment === n).map((c) => c.engine)[0] ?? "none",
            })),
          }
        : { planner, video_model: CLIP_ENGINE, shots: shots.map((s, i) => ({ ...s, engine: clips[i].engine })) },
    });
    log(`job ${job.id}: ready (${duration.toFixed(1)} s)`);
  } catch (error) {
    if (error instanceof CancelledError) {
      log(`job ${job.id}: cancelled by the host; stopped`);
      return;
    }
    log(`job ${job.id}: failed:`, error.message);
    await finishJob(db, job.id, { status: "failed", error_message: String(error.message).slice(0, 500) });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// ── Entry points ─────────────────────────────────────────────────────────────

async function localTest(photosDir, outDir, preview) {
  const names = (await readdir(photosDir)).filter((n) => /\.(jpe?g|png)$/i.test(n)).sort();
  const photoFiles = names.map((n) => path.join(photosDir, n));
  if (photoFiles.length === 0) throw new Error("No photos in " + photosDir);
  await mkdir(outDir, { recursive: true });
  const tier = preview ? "preview" : "full";
  const shots = defaultPlan([], photoFiles.length, tier);
  const clips = await makeClips({ shots, photoFiles, photoUrls: [], tier, dir: outDir, useAi: false });
  const result = await assembleFilm({
    clips: clips.map((c) => c.file),
    heroPhoto: photoFiles[shots[shots.length - 1].photo],
    closingText: "Your next getaway starts here.",
    preview,
    dir: outDir,
  });
  await copyFile(result.film, path.join(outDir, `local-${tier}.mp4`));
  log("local film:", path.join(outDir, `local-${tier}.mp4`), `${result.duration.toFixed(1)} s`);
}

async function localEnhance(photosDir, outDir, useAi) {
  const names = (await readdir(photosDir)).filter((n) => /\.(jpe?g|png)$/i.test(n)).sort();
  if (names.length === 0) throw new Error("No photos in " + photosDir);
  await mkdir(outDir, { recursive: true });
  const results = await enhanceAll(names.map((n) => path.join(photosDir, n)), outDir, "", useAi);
  await zipFiles(results.map((r) => r.file), path.join(outDir, "tourcut-enhanced-photos.zip"));
  log("enhanced:", results.map((r) => `${path.basename(r.file)} (${r.engine})`).join(", "));
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--script") {
    // Prints the walkthrough script for comma-separated room labels, e.g.
    // node render.mjs --script "Exterior,Living room,Kitchen,Bedroom,Hot tub" [preview]
    const labels = String(args[1] || "").split(",").map((l) => l.trim()).filter(Boolean);
    const tier = args[2] === "preview" ? "preview" : "full";
    const script = walkthroughScript(labels, labels.length, tier, { closingText: "Your next getaway starts here." });
    for (const [n, seg] of script.entries()) {
      console.log(`\n=== Part ${n + 1} of ${script.length} · ${seg.duration} s · ${seg.continues ? "continues the previous video" : "starts on @Image1"}`);
      console.log(`Photos: ${seg.photos.map((i, k) => `@Image${k + 1} = ${labels[i]}`).join(", ")}\n`);
      console.log(seg.prompt);
    }
    const seconds = script.reduce((a, s) => a + s.duration, 0);
    console.log(`\nTotal: ${seconds} s of Muse video ≈ US$${filmCost(script).toFixed(2)} on Higgsfield (list price) or ${seconds * 6} kie.ai credits.`);
    return;
  }
  if (args[0] === "--local-enhance") {
    await localEnhance(args[1], args[2], args[3] === "ai");
    return;
  }
  if (args[0] === "--local") {
    await localTest(args[1], args[2], args[3] === "preview");
    return;
  }
  const db = admin();
  for (let i = 0; i < MAX_JOBS_PER_RUN; i += 1) {
    const job = await claimNextJob(db);
    if (!job) break;
    log(`job ${job.id}: claimed (${job.tier}, ${job.photo_paths.length} photos)`);
    await processJob(db, job);
  }
  log("done");
}

export { makeWalkthrough, processJob, processAddon };

// Run only as a script (tests import processJob without starting the queue).
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
