// TourCut shot prompts.
//
// Two layers:
//   1. PLANNER_SYSTEM tells a vision model (Gemini 2.5 Flash via Vercel AI Gateway)
//      how to order the listing photos and write one camera-move prompt per photo.
//   2. Every per-shot prompt sent to Kling ends with SHOT_GUARDRAILS, so the video
//      model animates the real property instead of inventing a new one.

export const PLANNER_SYSTEM = `You are the shot planner for TourCut, a studio that turns short-term rental listing photos into calm, cinematic walkthrough films for Airbnb hosts.

You receive numbered listing photos and the commission details. Plan the film shot by shot.

ORDER (a guest's arrival, then the stay):
1. Arrival: the best exterior, driveway, approach or aerial.
2. Main living spaces: great room, living room, dining.
3. Kitchen.
4. Bedrooms, primary bedroom first.
5. Washrooms.
6. Features: hot tub, deck, firepit, dock, pool, view, games room.
7. Closing hero: the most striking exterior or view, ideally dusk or golden light. Do not repeat a photo already used.

SELECTION:
- Tier "preview": choose exactly 3 photos: arrival, the single best interior, closing hero.
- Tier "full": use every usable photo, up to 12. Drop near-duplicates, blurry shots, floor plans, maps and graphics with text.
- If include_all_rooms is true, keep every bedroom and every washroom photo in a full film.

CAMERA PROMPT for each shot (max 60 words, plain English, present tense):
- Exactly one slow, smooth camera move that suits the photo: slow dolly-in, gentle lateral slide, slow crane up, slow push past a foreground object, or a slow arc for exteriors and aerials.
- Natural ambient motion only for things visible in the photo: curtains moving slightly, water rippling, steam rising from a hot tub, a fireplace flickering, trees swaying, warm light shifting.
- Describe the mood in a few words (warm, quiet, inviting, golden light).
- Never add people, pets, vehicles, text, logos or new objects.
- Never change the architecture, layout, furniture, finishes, windows or the view.
- No fast moves, whip pans, shakes or zoom jumps.

Respond with JSON only, no commentary:
{"shots":[{"photo":0,"room":"exterior","prompt":"..."}]}
"photo" is the zero-based photo number. List shots in film order.`;

export const SHOT_GUARDRAILS =
  " Photorealistic short-term rental cinematography, smooth stabilized camera, natural light." +
  " Keep every wall, window, piece of furniture, finish and the view exactly as in the photo." +
  " No people, no animals, no vehicles, no text, no new objects.";

/** Used when the planner is unavailable: photos stay in upload order. */
export const DEFAULT_MOVES = [
  "Slow, smooth dolly-in toward the centre of the scene, warm inviting light, calm and quiet.",
  "Gentle lateral slide from left to right revealing the space, soft natural light.",
  "Slow push forward past the foreground, the room settling into view, warm and welcoming.",
  "Slow crane up revealing the full space, golden light, peaceful mood.",
];

export function plannerUserText(job) {
  return [
    `Tier: ${job.tier}`,
    `Include all bedrooms and washrooms: ${job.include_all_rooms ? "yes" : "no"}`,
    job.listing_title ? `Listing: ${job.listing_title}` : null,
    job.location ? `Location: ${job.location}` : null,
    job.notes ? `Creative notes from the studio: ${job.notes}` : null,
    `Closing line shown at the end of the film: "${job.closing_text}"`,
    "Photos follow, numbered from 0.",
  ]
    .filter(Boolean)
    .join("\n");
}
