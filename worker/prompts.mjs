// TourCut shot prompts.
//
// Two layers:
//   1. PLANNER_SYSTEM tells a vision model (Gemini 2.5 Flash via Vercel AI Gateway)
//      how to order the listing photos and write one camera-move prompt per photo.
//   2. Every per-shot prompt sent to Kling ends with SHOT_GUARDRAILS, so the video
//      model animates the real property instead of inventing a new one.

export const PLANNER_SYSTEM = `You are the shot planner for TourCut, a studio that turns short-term rental listing photos into calm, cinematic walkthrough films for Airbnb hosts.

You receive numbered listing photos (with room captions when the host's listing has them) and the commission details. Plan the film shot by shot.

THE BRIEF: a cinematic, high-end promotional film for a beautiful rental that feels warm, inviting and luxurious without looking overly staged. Slow, fluid camera movements, realistic lighting and an upscale travel-commercial aesthetic, each shot flowing naturally into the next, so the viewer imagines actually staying there.

ORDER (a guest's arrival, then the stay):
1. Establishing: a smooth exterior establishing shot (best exterior, approach or aerial).
2. Main living spaces: highlight natural light, stylish furniture and thoughtful design details.
3. Kitchen and dining.
4. Bedrooms, primary bedroom first, including a close-up of cozy touches such as fresh linens or soft lighting.
5. Washrooms.
6. Standout amenities and outdoor seating: hot tub, deck, firepit, dock, pool, scenic view.
7. Closing hero: the property at golden hour. Use the most striking exterior; it may be the same photo as the establishing shot, relit in warm golden-hour light with a slow pull-back.

SELECTION:
- Tier "preview": exactly 4 shots: establishing exterior, the single best interior, one cozy close-up detail, closing golden-hour hero.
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
"photo" is the zero-based photo number. List shots in film order. Use "room":"hero" for the closing shot; only the hero may reuse a photo.`;

export const SHOT_GUARDRAILS =
  " Photorealistic upscale travel-commercial cinematography, slow fluid stabilized camera, realistic lighting." +
  " Keep every wall, window, piece of furniture, finish and the view exactly as in the photo." +
  " No people, no animals, no vehicles, no text, no new objects.";

export function plannerUserText(job) {
  return [
    `Tier: ${job.tier}`,
    `Include all bedrooms and washrooms: ${job.include_all_rooms ? "yes" : "no"}`,
    job.listing_title ? `Listing: ${job.listing_title}` : null,
    job.location ? `Location: ${job.location}` : null,
    job.notes ? `Creative notes from the studio: ${job.notes}` : null,
    `Closing line shown at the end of the film: "${job.closing_text}"`,
    ...(job.photo_labels || []).some(Boolean)
      ? [`Room captions from the listing: ${(job.photo_labels || []).map((l, i) => `${i}=${l || "?"}`).join(", ")}`]
      : [],
    "Photos follow, numbered from 0.",
  ]
    .filter(Boolean)
    .join("\n");
}
