// Film assembly with ffmpeg: normalise clips, crossfade them, add the closing card,
// the preview watermark and music, then export an MP4 and a thumbnail.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
export const ASSETS = path.join(here, "assets");
const FONT = path.join(ASSETS, "Montserrat-SemiBold.ttf");
const FONT_BOLD = path.join(ASSETS, "Montserrat-Bold.ttf");
const LOGO = path.join(ASSETS, "tourcut-logo-white.png");

const W = 1920;
const H = 1080;
const FPS = 30;
export const CLIP_SECONDS = 4.6; // Kling clips are 5 s; trim the soft tail.
const FADE = 0.6;
const END_CARD_SECONDS = 4;

async function ffmpeg(args) {
  try {
    await run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
      maxBuffer: 1024 * 1024 * 20,
    });
  } catch (error) {
    const detail = error.stderr ? String(error.stderr).slice(-1500) : String(error);
    throw new Error(`ffmpeg failed: ${detail}`);
  }
}

export async function probeDuration(file) {
  const { stdout } = await run("ffprobe", [
    "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file,
  ]);
  return Number.parseFloat(stdout.trim());
}

// Lanczos: Muse Video 2.0 clips are 720p and are upscaled to the 1080p master.
const COVER = `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}`;

// Vertical 9:16 cut for TikTok, Reels and Shorts.
const VW = 1080;
const VH = 1920;
const coverFor = (vertical) =>
  vertical ? `scale=${VW}:${VH}:force_original_aspect_ratio=increase,crop=${VW}:${VH}` : COVER;

/**
 * Reframes a landscape clip to 9:16 with a slow pan across the middle of the frame,
 * so the room still reads instead of a static centre crop. Odd shots pan left to right,
 * even shots right to left.
 */
function verticalPan(index, seconds = CLIP_SECONDS) {
  const from = index % 2 === 0 ? 0.3 : 0.7;
  const by = index % 2 === 0 ? 0.4 : -0.4;
  return (
    // Cover 1080x1920 without distortion (whichever side binds), then pan the crop.
    `scale=w='max(${VW},iw*${VH}/ih)':h='max(${VH},ih*${VW}/iw)',setsar=1,` +
    `crop=${VW}:${VH}:x='(iw-ow)*(${from}+(${by})*min(t/${seconds.toFixed(2)},1))':y='(ih-oh)/2'`
  );
}

// Vertical 9:16 cut for TikTok, Reels and Shorts.
const VW = 1080;
const VH = 1920;
const coverFor = (vertical) =>
  vertical ? `scale=${VW}:${VH}:force_original_aspect_ratio=increase,crop=${VW}:${VH}` : COVER;

/**
 * Reframes a landscape clip to 9:16 with a slow pan across the middle of the frame,
 * so the room still reads instead of a static centre crop. Odd shots pan left to right,
 * even shots right to left.
 */
function verticalPan(index) {
  const from = index % 2 === 0 ? 0.3 : 0.7;
  const by = index % 2 === 0 ? 0.4 : -0.4;
  return (
    // Cover 1080x1920 without distortion (whichever side binds), then pan the crop.
    `scale=w='max(${VW},iw*${VH}/ih)':h='max(${VH},ih*${VW}/iw)',setsar=1,` +
    `crop=${VW}:${VH}:x='(iw-ow)*(${from}+(${by})*min(t/${CLIP_SECONDS},1))':y='(ih-oh)/2'`
  );
}

/** Photo-motion fallback when the AI clip fails: a slow Ken Burns move on the photo. */
export async function photoMotionClip(photo, out, index) {
  const frames = Math.round(5 * FPS);
  const big = `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2}`;
  const moves = [
    `z='min(zoom+0.0008,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
    `z='1.10':x='(iw-iw/zoom)*on/${frames}':y='ih/2-(ih/zoom/2)'`,
    `z='max(1.12-0.0008*on,1.0)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`,
    `z='1.10':x='(iw-iw/zoom)*(1-on/${frames})':y='ih/2-(ih/zoom/2)'`,
  ];
  const move = moves[index % moves.length];
  await ffmpeg([
    "-loop", "1", "-i", photo,
    "-vf", `${big},zoompan=${move}:d=${frames}:s=${W}x${H}:fps=${FPS},format=yuv420p`,
    "-frames:v", String(frames), "-c:v", "libx264", "-preset", "fast", "-crf", "18", out,
  ]);
}

/**
 * Scales a clip to the film frame. trim: seconds to keep (short AI clips lose their soft
 * tail); null keeps the whole clip (walkthrough segments run 10 s or more).
 */
async function normalise(clip, out, { vertical = false, index = 0, trim = CLIP_SECONDS } = {}) {
  const seconds = trim ?? Math.max(1, (await probeDuration(clip)) - 0.1);
  const frame = vertical ? verticalPan(index, seconds) : COVER;
  await ffmpeg([
    "-i", clip, "-t", seconds.toFixed(3), "-an",
    "-vf", `${frame},fps=${FPS},eq=contrast=1.04:saturation=1.06,format=yuv420p,setsar=1`,
    "-c:v", "libx264", "-preset", "fast", "-crf", "18", out,
  ]);
}

function wrapLines(text, max = 34) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3).join("\n");
}

/** Closing card: the hero photo blurred and darkened, logo, then the closing line. */
async function endCard(heroPhoto, closingText, preview, dir, vertical = false) {
  const textFile = path.join(dir, "closing.txt");
  await writeFile(textFile, wrapLines(closingText, vertical ? 18 : 34));
  const subFile = path.join(dir, "sub.txt");
  // Previews already carry "Watermarked preview · TourCut" on every frame.
  void preview;
  await writeFile(subFile, "");
  const out = path.join(dir, vertical ? "endcard-vertical.mp4" : "endcard.mp4");
  const fadeIn = (start) => `alpha='if(lt(t,${start}),0,if(lt(t,${start + 0.8}),(t-${start})/0.8,1))'`;
  const filter = [
    `[0:v]${coverFor(vertical)},gblur=sigma=22,eq=brightness=-0.36:saturation=0.8,fps=${FPS},format=rgba[bg]`,
    `[1:v]scale=${vertical ? 600 : 520}:-1,format=rgba,fade=t=in:st=0.2:d=0.8:alpha=1[logo]`,
    `[bg][logo]overlay=(W-w)/2:H*${vertical ? 0.3 : 0.22},format=yuv420p[withlogo]`,
    `[withlogo]drawtext=fontfile='${FONT}':textfile='${textFile}':text_align=C:fontcolor=white:fontsize=${vertical ? 76 : 68}:line_spacing=18:x=(w-text_w)/2:y=h*${vertical ? 0.47 : 0.52}:${fadeIn(0.9)}[t1]`,
    `[t1]drawtext=fontfile='${FONT}':textfile='${subFile}':fontcolor=0xE6E8EB:fontsize=30:x=(w-text_w)/2:y=h*0.86:${fadeIn(1.4)}[v]`,
  ].join(";");
  await ffmpeg([
    "-loop", "1", "-t", String(END_CARD_SECONDS), "-i", heroPhoto,
    "-loop", "1", "-t", String(END_CARD_SECONDS), "-i", LOGO,
    "-filter_complex", filter, "-map", "[v]",
    "-r", String(FPS), "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", out,
  ]);
  return out;
}

/**
 * Builds a transparent 1920x1080 PNG covering the whole frame: the TourCut logo
 * tiled on a diagonal grid, plus a large "PREVIEW" mark across the centre.
 * Hard to crop out, while the property stays easy to see.
 */
export async function watermarkPlate(dir) {
  const out = path.join(dir, "watermark.png");
  const CELL_W = 560;
  const CELL_H = 300;
  const COLS = 7;
  const ROWS = 7;
  const filter = [
    `[0:v]scale=300:-1,format=rgba,colorchannelmixer=aa=0.26,pad=${CELL_W}:${CELL_H}:(ow-iw)/2:(oh-ih)/2:color=black@0[cell]`,
    `[cell]loop=loop=${COLS * ROWS - 1}:size=1:start=0,tile=${COLS}x${ROWS}[grid]`,
    `[grid]rotate=a=-22*PI/180:c=none:ow=iw:oh=ih,crop=${W}:${H}[tiles]`,
    // Text is drawn as a grey mask, then used as the alpha of solid white
    // (drawtext straight onto a transparent layer comes out dark).
    `color=c=black:s=${W}x${H},format=gray,` +
      `drawtext=fontfile='${FONT_BOLD}':text='PREVIEW':fontcolor=0x5A5A5A:fontsize=260:x=(w-text_w)/2:y=(h-text_h)/2,` +
      `drawtext=fontfile='${FONT}':text='Watermarked preview  ·  TourCut':fontcolor=0xB0B0B0:fontsize=34:x=(w-text_w)/2:y=h-90[mask]`,
    `color=c=white:s=${W}x${H},format=rgba[white]`,
    `[white][mask]alphamerge[text]`,
    `[tiles][text]overlay=0:0:format=auto[wm]`,
  ].join(";");
  await ffmpeg(["-i", LOGO, "-filter_complex", filter, "-map", "[wm]", "-frames:v", "1", "-update", "1", out]);
  return out;
}

function findMusic() {
  const fromEnv = process.env.MUSIC_FILE;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const bundled = path.join(ASSETS, "music.mp3");
  return existsSync(bundled) ? bundled : null;
}

/**
 * Builds the finished film.
 * vertical: 1080x1920 cut for TikTok/Reels. music: an explicit track (paid films only).
 * walkthrough: clips are continuous Muse segments: keep their full length and join them
 * with a short dissolve instead of the 0.6 s crossfade between separate shots.
 * @param {{clips: string[], heroPhoto: string, closingText: string, preview: boolean, dir: string,
 *          vertical?: boolean, music?: string | null}} opts
 * @returns {Promise<{film: string, thumbnail: string, duration: number}>}
 */
export async function assembleFilm({
  clips, heroPhoto, closingText, preview, dir, vertical = false, music: track = null, walkthrough = false,
}) {
  const fade = walkthrough ? 0.25 : FADE;
  if (clips.length === 0) throw new Error("No clips to assemble.");
  const parts = [];
  for (const [i, clip] of clips.entries()) {
    const out = path.join(dir, `norm-${vertical ? "v" : ""}${String(i).padStart(2, "0")}.mp4`);
    await normalise(clip, out, { vertical, index: i, trim: walkthrough ? null : CLIP_SECONDS });
    parts.push(out);
  }
  parts.push(await endCard(heroPhoto, closingText, preview, dir, vertical));

  // Crossfade chain.
  const durations = await Promise.all(parts.map(probeDuration));
  const inputs = parts.flatMap((p) => ["-i", p]);
  const chain = [];
  let label = "[0:v]";
  // Seam i joins part i-1 and part i. The last seam leads into the closing card.
  const seam = (i) => (i === parts.length - 1 ? FADE : fade);
  let offset = durations[0] - seam(1);
  for (let i = 1; i < parts.length; i += 1) {
    const out = i === parts.length - 1 ? "[cut]" : `[x${i}]`;
    chain.push(`${label}[${i}:v]xfade=transition=fade:duration=${seam(i)}:offset=${offset.toFixed(3)}${out}`);
    label = out;
    if (i + 1 < parts.length) offset += durations[i] - seam(i + 1);
  }
  if (parts.length === 1) chain.push("[0:v]null[cut]");
  let total = durations[0];
  for (let i = 1; i < parts.length; i += 1) total += durations[i] - seam(i);

  // Previews: a full-frame watermark (tiled diagonal logos + "PREVIEW") on every frame,
  // delivered at 720p with no audio. Paid films stay 1080p with music.
  const logoIndex = parts.length;
  const extraInputs = [];
  let videoOut = "[cut]";
  if (preview) {
    extraInputs.push("-i", await watermarkPlate(dir));
    chain.push(`[cut][${logoIndex}:v]overlay=0:0:format=auto,scale=1280:720:flags=lanczos,format=yuv420p[final]`);
    videoOut = "[final]";
  }

  // Paid films: music, or a silent track so every player handles the file. Previews: no audio.
  const music = preview ? null : track ?? findMusic();
  const audioIndex = logoIndex;
  if (preview) {
    // no audio stream
  } else if (music) {
    extraInputs.push("-stream_loop", "-1", "-i", music);
    chain.push(
      `[${audioIndex}:a]atrim=0:${total.toFixed(3)},afade=t=in:st=0:d=1,afade=t=out:st=${(total - 2.5).toFixed(3)}:d=2.5,volume=0.85[aud]`,
    );
  } else {
    extraInputs.push("-f", "lavfi", "-t", total.toFixed(3), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000");
    chain.push(`[${audioIndex}:a]anull[aud]`);
  }

  const film = path.join(dir, vertical ? "film-vertical.mp4" : "film.mp4");
  await ffmpeg([
    ...inputs, ...extraInputs,
    "-filter_complex", chain.join(";"),
    "-map", videoOut,
    ...(preview ? ["-an"] : ["-map", "[aud]", "-c:a", "aac", "-b:a", "160k", "-shortest"]),
    "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", film,
  ]);

  const thumbnail = path.join(dir, vertical ? "thumbnail-vertical.jpg" : "thumbnail.jpg");
  await ffmpeg([
    "-ss", "1.5", "-i", film, "-frames:v", "1", "-vf", vertical ? "scale=-2:1280" : "scale=1280:-2", "-q:v", "3", thumbnail,
  ]);
  return { film, thumbnail, duration: await probeDuration(film) };
}

/** Replaces a finished film's audio with a music track (video copied, not re-encoded). */
export async function addMusic(film, music, out) {
  const total = await probeDuration(film);
  await ffmpeg([
    "-i", film, "-stream_loop", "-1", "-i", music,
    "-map", "0:v", "-map", "1:a",
    "-af", `atrim=0:${total.toFixed(3)},afade=t=in:st=0:d=1,afade=t=out:st=${Math.max(0, total - 2.5).toFixed(3)}:d=2.5,volume=0.85`,
    "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", total.toFixed(3), "-movflags", "+faststart", out,
  ]);
  return out;
}
