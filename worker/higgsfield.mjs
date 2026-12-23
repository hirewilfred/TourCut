// Higgsfield API (https://docs.higgsfield.ai): Muse Video 2.0 walkthroughs and Muse Image 2.0
// photo retouching. On when both HF_API_KEY_ID and HF_API_KEY_SECRET are set.
//
// Every request is asynchronous: submit, poll status_url, download the output (kept 7 days).
// Failed and moderated requests are not charged.
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";

const BASE_URL = "https://api.higgsfield.ai";
const KEY_ID = process.env.HF_API_KEY_ID?.trim() || "";
const KEY_SECRET = process.env.HF_API_KEY_SECRET?.trim() || "";

export const HIGGSFIELD_ON = Boolean(KEY_ID && KEY_SECRET);
export const HIGGSFIELD_VIDEO = "meta/muse-video-2.0";
export const HIGGSFIELD_IMAGE = "meta/muse-image-2.0";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Errors that a second attempt cannot fix: bad key, no balance, rejected input. */
export class HiggsfieldFatalError extends Error {}

function trustedUrl(url) {
  // The key goes out with this request, so only ever send it to Higgsfield's own API.
  if (new URL(url).origin !== BASE_URL) throw new HiggsfieldFatalError("Higgsfield returned an unexpected request URL");
  return url;
}

async function request(url, init = {}, tries = 4) {
  for (let attempt = 1; ; attempt += 1) {
    let response;
    try {
      response = await fetch(trustedUrl(url), {
        ...init,
        redirect: "error",
        headers: { Authorization: `Key ${KEY_ID}:${KEY_SECRET}`, "Content-Type": "application/json", ...(init.headers || {}) },
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      if (error instanceof HiggsfieldFatalError || attempt >= tries) throw error;
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    const body = await response.json().catch(() => null);
    if (response.ok && body) return body;
    const detail = typeof body?.detail === "string" ? body.detail : JSON.stringify(body?.detail ?? "request failed");
    const message = `Higgsfield ${response.status}: ${detail.slice(0, 300)}`;
    if (response.status === 403) throw new HiggsfieldFatalError(`${message} (check the API balance)`);
    if ([400, 401, 404, 422].includes(response.status)) throw new HiggsfieldFatalError(message);
    if (attempt >= tries) throw new Error(message);
    const wait = Number(response.headers.get("retry-after")) * 1000 || 1000 * 2 ** attempt;
    await sleep(Math.min(wait, 60_000));
  }
}

/** Submits one generation and waits for it. Returns the completed response. */
async function generate(endpoint, input, timeoutMs) {
  // The same idempotency key on every retry, so a lost response is never billed twice.
  const submitted = await request(`${BASE_URL}/${endpoint}`, {
    method: "POST",
    headers: { "Idempotency-Key": randomUUID() },
    body: JSON.stringify(input),
  });
  if (!submitted.status_url) throw new Error("Higgsfield returned no status URL");
  const deadline = Date.now() + timeoutMs;
  let delay = 2000;
  while (Date.now() < deadline) {
    await sleep(delay + Math.random() * 500);
    delay = Math.min(delay * 1.5, 10_000);
    const state = await request(submitted.status_url);
    if (state.status === "completed") return state;
    if (["failed", "nsfw", "canceled"].includes(state.status)) {
      const why = typeof state.error === "string" ? state.error : JSON.stringify(state.error ?? "no reason given");
      throw new Error(`Higgsfield request ${state.status}: ${why.slice(0, 300)}`);
    }
  }
  // Only a request that is still queued can be cancelled; best effort.
  if (submitted.cancel_url) await request(submitted.cancel_url, { method: "POST" }, 1).catch(() => {});
  throw new Error(`Higgsfield request timed out after ${Math.round(timeoutMs / 60_000)} minutes`);
}

async function download(url, out) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      if (!response.ok) throw new Error(`Higgsfield download failed: ${response.status}`);
      await writeFile(out, Buffer.from(await response.arrayBuffer()));
      return;
    } catch (error) {
      if (attempt >= 3) throw error; // the output is already paid for, so try more than once
      await sleep(2000 * attempt);
    }
  }
}

/** Endpoint and body for one walkthrough segment (walkthrough.mjs). */
export function higgsfieldSegment(segment, photoUrls, previousVideoUrl) {
  const extend = Boolean(segment.continues && previousVideoUrl);
  return {
    endpoint: `${HIGGSFIELD_VIDEO}/${extend ? "extend" : "reference-to-video"}`,
    input: {
      prompt: segment.prompt,
      image_urls: segment.photos.map((i) => photoUrls[i]),
      ...(extend ? { video_url: previousVideoUrl } : {}),
      duration: segment.duration,
      resolution: "720p",
      aspect_ratio: "16:9",
    },
  };
}

/** Films one segment; returns its URL so the next segment can continue it. */
export async function higgsfieldFilm(segment, photoUrls, previousVideoUrl, out) {
  const { endpoint, input } = higgsfieldSegment(segment, photoUrls, previousVideoUrl);
  const result = await generate(endpoint, input, 15 * 60 * 1000);
  const url = result.video?.url;
  if (!url) throw new Error("Higgsfield returned no video URL");
  await download(url, out);
  return url;
}

const RATIOS = ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3", "4:5", "5:4", "21:9"];

/** The API defaults to a 9:16 portrait, so always name the photo's own shape. */
export function ratioFor(width, height) {
  const actual = width / height;
  const match = RATIOS.find((r) => {
    const [w, h] = r.split(":").map(Number);
    return Math.abs(w / h - actual) <= 0.02;
  });
  return match ?? "auto";
}

/** Retouches one photo; writes the model's raw image to `out`. */
export async function higgsfieldRetouch(photoUrl, prompt, { w, h }, out) {
  const result = await generate(
    `${HIGGSFIELD_IMAGE}/edit`,
    { prompt, image_urls: [photoUrl], resolution: "2k", aspect_ratio: ratioFor(w, h) },
    6 * 60 * 1000,
  );
  const url = result.images?.[0]?.url;
  if (!url) throw new Error("Higgsfield returned no image URL");
  await download(url, out);
}

/** Higgsfield list price in US dollars: $0.08/s from photos, $0.16/s when extending a video. */
export function filmCost(script) {
  return script.reduce((sum, s) => sum + s.duration * (s.continues ? 0.16 : 0.08), 0);
}
