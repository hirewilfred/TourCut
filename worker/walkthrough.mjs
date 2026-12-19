// Walkthrough tour script for Muse Video 2.0 (kie.ai model "muse/video-2-0").
//
// Instead of one separate clip per photo, the film is a single continuous steadicam
// walkthrough: approach the home, step inside, move room to room in the order a guest
// would explore it, then step back outside for a golden-hour hero shot.
//
// Muse takes up to 20 reference photos per request (@Image1, @Image2 … in array order)
// and can continue a shot from the previous clip, so:
//   - Preview: one request, 4 stops, ~16 s.
//   - Full film: segments of 2 stops (~10 s each). Segment 1 starts on its first photo;
//     each later segment continues "the previous video", so the camera never cuts.
import { classify } from "./cinematic.mjs";

export const WALKTHROUGH_MODEL = "muse/video-2-0";
const PREVIEW_STOPS = 4;
const PREVIEW_SECONDS = 16;
const STOPS_PER_SEGMENT = 2;
const SECONDS_PER_STOP = 5;
const MAX_FULL_SEGMENTS = 6; // 12 stops, ~60 s of walkthrough

// The order a guest explores a home: arrive, settle in, look around, unwind outside.
const TOUR_ORDER = ["exterior", "living", "other", "kitchen", "dining", "bedroom", "bathroom", "outdoor", "view"];

/** What the camera does at each stop. "@X" is replaced with the photo's @ImageN tag. */
const BEATS = {
  arrive: "start outside, exactly as framed in @X, and walk slowly up toward the front entrance of the home",
  arriveInside: "begin just inside the front door, looking into the space in @X, then drift slowly forward",
  living:
    "step inside into the living room shown in @X, drifting past the seating toward the windows and the natural light",
  kitchen: "move into the kitchen shown in @X, gliding gently along the counters and finishes",
  dining: "pass slowly by the dining table shown in @X, ready for guests to gather",
  bedroom: "walk down the hall and through the doorway into the bedroom shown in @X, easing toward the freshly made bed",
  bathroom: "look into the bathroom shown in @X with a slow, steady glide toward the vanity",
  other: "continue through the doorway into the room shown in @X",
  // A second room of the same kind gets its own direction, so the tour doesn't repeat itself.
  livingNext: "turn gently to reveal the next living space shown in @X",
  bedroomNext: "continue along the hall into the next bedroom shown in @X, pausing on its cozy details",
  bathroomNext: "glide into the next bathroom shown in @X",
  outdoorNext: "wander across to the outdoor area shown in @X",
  outdoor: "head out through the door onto the outdoor space shown in @X, past the seating",
  view: "walk to the edge and take in the view shown in @X",
  hero:
    "turn back to face the home as framed in @X, now glowing in warm golden-hour light, and slowly come to rest on a memorable final frame",
  heroInside:
    "turn back toward the room shown in @X as warm golden-hour light streams through the windows, and slowly come to rest on a memorable final frame",
};

const CAMERA =
  "Filmed as one continuous, unbroken steadicam take at eye level (about 1.5 m), moving forward at a slow, relaxed walking pace " +
  "with smooth, gentle turns. No cuts, no zooms, no shaky handheld, no drone or aerial moves, no fast motion.";

const FIDELITY =
  "Keep every room exactly as it appears in its photo: the same layout, furniture, colours, finishes, windows and light. " +
  "Do not add or remove furniture or decor, and do not add people, pets, text, logos or watermarks. Doorways and hallways " +
  "between rooms should look natural and match the home's style.";

const LOOK =
  "Realistic natural lighting and exposure, warm and inviting, an upscale real estate walkthrough that feels lived-in rather than staged. " +
  "Sound: quiet natural room ambience only, no music, no voices.";

/**
 * Ordered tour stops from the photo labels (or upload order when unlabelled).
 * Returns [{ photo, beat }] with the arrival first and the hero last.
 */
export function tourStops(labels, count, tier) {
  const kinds = Array.from({ length: count }, (_, i) => classify(labels?.[i]));
  const labelled = kinds.some((k) => k !== "other");
  const indices = Array.from({ length: count }, (_, i) => i);

  if (!labelled) {
    // Upload order: the host was asked to put the exterior first.
    const stops = indices.map((i, n) => ({ photo: i, beat: n === 0 ? "arrive" : "other" }));
    if (count > 1) stops.push({ photo: 0, beat: "hero" });
    return trim(stops, tier);
  }

  const of = (kind) => indices.filter((i) => kinds[i] === kind);
  const outside = [...of("exterior"), ...of("outdoor"), ...of("view")];
  const inside = outside.length === 0;
  const arrival = inside ? (of("living")[0] ?? 0) : (of("exterior")[0] ?? outside[0]);
  const heroPhoto = inside
    ? (of("living").find((i) => i !== arrival) ?? arrival)
    : (of("exterior").find((i) => i !== arrival) ?? of("view")[0] ?? of("outdoor")[0] ?? arrival);

  const stops = [{ photo: arrival, beat: inside ? "arriveInside" : "arrive" }];
  const seen = new Set();
  for (const kind of TOUR_ORDER) {
    for (const i of of(kind)) {
      if (i === arrival || i === heroPhoto) continue;
      const base = kind === "exterior" ? "outdoor" : kind;
      stops.push({ photo: i, beat: seen.has(base) && BEATS[`${base}Next`] ? `${base}Next` : base });
      seen.add(base);
    }
  }
  stops.push({ photo: heroPhoto, beat: inside ? "heroInside" : "hero" });
  return trim(stops, tier);
}

/** Keeps arrival and hero; for the preview, the best rooms in between. */
function trim(stops, tier) {
  const max = tier === "preview" ? PREVIEW_STOPS : MAX_FULL_SEGMENTS * STOPS_PER_SEGMENT;
  if (stops.length <= max) return stops;
  const first = stops[0];
  const last = stops[stops.length - 1];
  const middle = stops.slice(1, -1);
  if (tier === "preview") {
    // One living space, then the most inviting other room.
    // First match by priority of beat, not by tour order.
    const pick = (beats) => beats.map((b) => middle.find((s) => s.beat === b)).find(Boolean);
    const a = pick(["living", "kitchen", "other"]) ?? middle[0];
    const b = pick(["bedroom", "outdoor", "view", "dining"].filter((x) => x !== a.beat)) ?? middle.find((s) => s !== a);
    return [first, ...[a, b].filter(Boolean), last];
  }
  return [first, ...middle.slice(0, max - 2), last];
}

const beatText = (stop, tag) => BEATS[stop.beat].replaceAll("@X", tag);

function timeline(stops, from, seconds) {
  const each = seconds / stops.length;
  return stops
    .map((stop, i) => {
      const a = Math.round(from + i * each);
      const b = Math.round(from + (i + 1) * each);
      return `${a}–${b} s: ${beatText(stop, `@Image${i + 1}`)}.`;
    })
    .join("\n");
}

/**
 * The kie.ai script: one request per segment, run in order. Segment n > 1 continues
 * from the previous segment's video (previous_video), so the walkthrough never cuts.
 * Returns [{ stops, photos, duration, continues, prompt }].
 */
export function walkthroughScript(labels, count, tier, { closingText = "", secondsPerStop = SECONDS_PER_STOP } = {}) {
  const stops = tourStops(labels, count, tier);
  const groups = [];
  if (tier === "preview") groups.push(stops);
  else for (let i = 0; i < stops.length; i += STOPS_PER_SEGMENT) groups.push(stops.slice(i, i + STOPS_PER_SEGMENT));
  // Don't leave the hero alone in a short last segment: merge it into the one before.
  if (groups.length > 1 && groups[groups.length - 1].length === 1) {
    groups[groups.length - 2].push(...groups.pop());
  }

  return groups.map((group, n) => {
    const duration = tier === "preview" ? PREVIEW_SECONDS : Math.min(30, Math.max(6, group.length * secondsPerStop));
    const first = n === 0;
    const last = n === groups.length - 1;
    const opening = first
      ? `A continuous walkthrough tour of a beautiful vacation home. Use @Image1 as the first frame.`
      : `Continue the previous video as the same unbroken walkthrough, at the same eye-level height and walking pace, with no cut.`;
    const ending = last
      ? `The tour ends on the final frame described above${closingText ? `; leave calm space in the frame for the line "${closingText}" to be added afterwards` : ""}.`
      : `Keep moving smoothly at the end; the next part of the tour continues from here.`;
    const prompt = [opening, timeline(group, 0, duration), CAMERA, FIDELITY, LOOK, ending].join("\n\n");
    return {
      stops: group.map((s) => s.beat),
      photos: group.map((s) => s.photo),
      duration,
      continues: !first,
      prompt,
    };
  });
}

/** Muse request body for one segment. */
export function museInput(segment, photoUrls, previousVideoUrl) {
  return {
    prompt: segment.prompt,
    reference_images: segment.photos.map((i) => photoUrls[i]),
    ...(segment.continues && previousVideoUrl ? { previous_video: previousVideoUrl } : {}),
    ratio: "16:9",
    resolution: "720p",
    duration: segment.duration,
  };
}

/** A continuation segment restarted on its own first photo (when the chain breaks). */
export function startFresh(segment) {
  if (!segment.continues) return segment;
  const [, ...rest] = segment.prompt.split("\n\n");
  return {
    ...segment,
    continues: false,
    prompt: ["A continuous walkthrough tour of a beautiful vacation home. Use @Image1 as the first frame.", ...rest].join("\n\n"),
  };
}
