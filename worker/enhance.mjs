// "Enhance photos" jobs: retouch each listing photo, no film.
// AI retouch with Muse Image 2.0 on Higgsfield when its key is set, otherwise
// through Vercel AI Gateway (Nano Banana), with an ffmpeg
// colour/sharpen pass as the fallback so a job never comes back empty.

import { generateText } from "ai";
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { HIGGSFIELD_IMAGE, HIGGSFIELD_ON, higgsfieldRetouch } from "./higgsfield.mjs";

const run = promisify(execFile);

const GATEWAY_MODEL = process.env.ENHANCE_MODEL || "google/gemini-2.5-flash-image";
export const ENHANCE_MODEL = HIGGSFIELD_ON ? `higgsfield ${HIGGSFIELD_IMAGE}` : GATEWAY_MODEL;

export const ENHANCE_PROMPT = `You are a professional real-estate photo retoucher. Edit this listing photo and return ONE image.
Do:
- Correct exposure: lift shadows, recover blown windows and highlights, balanced natural HDR look.
- Neutral, accurate white balance; clean whites; true-to-life wood, fabric and stone colours.
- Straighten vertical lines and level the horizon if they are tilted.
- Gentle clarity and sharpening; reduce noise.
- Exterior shots: a clear, natural sky is fine if the sky is already visible.
Never:
- Add, remove, move or replace furniture, objects, people, rooms, windows or views.
- Change the room's layout, materials, finishes, size or the camera angle.
- Add text, watermarks, borders or frames.
The result must still be an honest picture of the same space.`;

async function dimensions(file) {
  const { stdout } = await run("ffprobe", [
    "-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", file,
  ]);
  const [w, h] = stdout.trim().split("x").map(Number);
  return { w, h };
}

/** Non-AI fallback: exposure, contrast, saturation and sharpening. */
export async function ffmpegEnhance(input, output) {
  await run("ffmpeg", [
    "-y", "-loglevel", "error", "-i", input,
    "-vf", "eq=brightness=0.035:contrast=1.07:saturation=1.1:gamma=1.04,unsharp=5:5:0.6:5:5:0.0",
    "-q:v", "2", output,
  ]);
}

/** AI retouch. Throws if the model returns nothing or reframes the photo. */
export async function aiEnhance(input, output, notes, photoUrl) {
  const text = notes?.trim() ? `${ENHANCE_PROMPT}\nHost notes: ${notes.trim().slice(0, 400)}` : ENHANCE_PROMPT;
  const a = await dimensions(input);
  let raw;
  if (HIGGSFIELD_ON) {
    if (!photoUrl) throw new Error("Higgsfield needs a photo URL");
    raw = output.replace(/\.jpg$/, ".raw.img");
    await higgsfieldRetouch(photoUrl, text, a, raw);
  } else {
    raw = await gatewayRetouch(input, output, text);
  }

  // Guard against a reframed or cropped result: aspect ratio must match.
  const b = await dimensions(raw);
  if (Math.abs(a.w / a.h - b.w / b.h) > 0.04) {
    throw new Error(`the image model changed the framing (${a.w}x${a.h} → ${b.w}x${b.h})`);
  }
  // Normalise to a high-quality JPEG.
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-q:v", "2", output]);
}

async function gatewayRetouch(input, output, text) {
  const mediaType = /\.png$/i.test(input) ? "image/png" : "image/jpeg";
  const result = await generateText({
    model: GATEWAY_MODEL,
    maxRetries: 1,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text },
          { type: "file", data: await readFile(input), mediaType },
        ],
      },
    ],
  });
  const image = result.files?.find((f) => f.mediaType?.startsWith("image/"));
  if (!image?.uint8Array?.length) throw new Error("the image model returned no image");
  const raw = output.replace(/\.jpg$/, `.raw.${image.mediaType.split("/")[1] || "png"}`);
  await writeFile(raw, image.uint8Array);
  return raw;
}

/** Bundle the enhanced files into one ZIP. */
export async function zipFiles(files, output) {
  await run("zip", ["-j", "-q", output, ...files]);
}
