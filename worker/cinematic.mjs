// Cinematic shot plan built from room labels (Airbnb photo captions) or upload order.
//
// The film follows the TourCut brief: a smooth exterior establishing shot, the main
// living spaces in natural light, close-ups of cozy details, standout amenities, and a
// closing golden-hour hero shot of the property before the "Your next getaway starts
// here." card. Every prompt is a slow, fluid camera move with realistic lighting.

export const ROLE_PROMPTS = {
  establishing:
    "Smooth, slow establishing glide toward the property, steady gimbal movement, soft natural daylight, realistic lighting, upscale travel commercial look, warm and inviting.",
  living:
    "Slow, fluid dolly glide through the living space, natural window light pouring in, revealing the stylish furniture and thoughtful design details, warm and luxurious without feeling staged.",
  kitchen:
    "Slow lateral slide along the kitchen, warm practical lights glowing softly, gentle highlights on the counters and finishes, inviting upscale mood.",
  dining:
    "Slow, gentle arc around the dining area, soft natural light, calm and welcoming, ready for guests to gather.",
  bedroom:
    "Slow, gentle push toward the bed, crisp fresh linens, soft warm lamp and window light, restful and cozy.",
  detail:
    "Slow close-up push-in on the cozy details, fresh linens, soft lighting and rich textures, shallow depth of field, intimate and warm.",
  bathroom:
    "Slow, steady glide revealing the bathroom, clean bright natural light, calm spa-like feel.",
  outdoor:
    "Slow, smooth glide across the outdoor space and seating, gentle natural motion in plants or water already in view, relaxed and inviting.",
  view:
    "Slow, graceful pan across the scenic view, gentle natural motion, soft light, the feeling of arriving somewhere special.",
  interior:
    "Slow, fluid camera glide through the space, natural light, highlighting the design and comfort, warm and inviting.",
  hero:
    "Slow, graceful pull-back revealing the whole property bathed in warm golden-hour sunlight, long soft shadows, windows glowing gently, a calm and memorable closing hero shot.",
  // Listings with no outside photo open and close inside.
  opening:
    "Smooth, slow opening glide into the space, soft natural daylight through the windows, realistic lighting, upscale travel commercial look, warm and inviting.",
  heroInterior:
    "Slow, graceful pull-back as warm golden-hour sunlight streams through the windows, long soft shadows across the room, a calm and memorable closing shot.",
};

const KINDS = [
  ["bathroom", /\b(bath|bathroom|washroom|shower|ensuite|en-suite|toilet|powder)\b/],
  ["bedroom", /\b(bedroom|bedrooms|bed|beds|bunk|loft|primary suite|master)\b/],
  ["kitchen", /\b(kitchen|kitchenette|coffee)\b/],
  ["dining", /\b(dining)\b/],
  ["living", /\b(living|great room|lounge|family room|den|sitting|common area|fireplace)\b/],
  ["outdoor", /\b(patio|deck|balcony|terrace|porch|yard|backyard|garden|pool|hot ?tub|jacuzzi|sauna|fire ?pit|bbq|grill|dock|beach|outdoor|rooftop)\b/],
  ["exterior", /\b(exterior|outside|fa[cç]ade|front of|building|entrance|entry|driveway|aerial|drone|property|cabin|cottage|chalet|house)\b/],
  ["view", /\b(view|views|sunset|sunrise|scenery|lake|mountain|ocean|river)\b/],
];

export function classify(label) {
  const text = String(label || "").toLowerCase();
  for (const [kind, re] of KINDS) if (re.test(text)) return kind;
  return "other";
}

const shot = (photo, role) => ({ photo, room: role, prompt: ROLE_PROMPTS[role] });

/**
 * Preview: 4 shots (establishing, best interior, cozy detail, golden-hour hero).
 * Full: up to 12 shots in arrival-then-stay order, ending on the hero.
 * Without labels the first photo is treated as the exterior and the rest stay in upload order.
 */
export function cinematicPlan(labels, count, tier) {
  const kinds = Array.from({ length: count }, (_, i) => classify(labels?.[i]));
  const labelled = kinds.some((k) => k !== "other");
  const of = (kind) => kinds.flatMap((k, i) => (k === kind ? [i] : []));

  let opening;
  let hero;
  let inside = false; // no exterior, outdoor or view photo
  if (labelled) {
    const ext = of("exterior");
    const outsideFirst = ext[0] ?? of("outdoor")[0] ?? of("view")[0];
    if (outsideFirst === undefined) {
      inside = true;
      opening = of("living")[0] ?? 0;
      hero = of("living").find((i) => i !== opening) ?? of("bedroom")[0] ?? opening;
    } else {
      opening = outsideFirst;
      hero = ext.find((i) => i !== opening) ?? of("view").find((i) => i !== opening) ?? opening;
    }
  } else {
    opening = 0;
    hero = 0;
  }
  const open = () => shot(opening, inside ? "opening" : "establishing");
  const close = () => shot(hero, inside ? "heroInterior" : "hero");

  const used = new Set([opening, hero]);
  const take = (list, n) => {
    const out = [];
    for (const i of list) {
      if (out.length >= n) break;
      if (!used.has(i)) {
        used.add(i);
        out.push(i);
      }
    }
    return out;
  };
  const rest = () => Array.from({ length: count }, (_, i) => i).filter((i) => !used.has(i));

  if (tier === "preview") {
    const main = labelled
      ? take([...of("living"), ...of("kitchen"), ...of("dining"), ...of("bedroom"), ...rest()], 1)[0]
      : take(rest(), 1)[0];
    const detail = labelled
      ? take([...of("bedroom"), ...of("living"), ...of("kitchen"), ...of("outdoor"), ...rest()], 1)[0]
      : take(rest(), 1)[0];
    const middle = [];
    if (main !== undefined) middle.push(shot(main, labelled ? kinds[main] === "other" ? "interior" : kinds[main] : "interior"));
    if (detail !== undefined) middle.push(shot(detail, "detail"));
    return [open(), ...middle, close()].map(fixRole);
  }

  // Full film: arrival, living spaces, kitchen and dining, bedrooms (with one detail shot),
  // bathrooms, everything else, outdoor amenities and the view, then the hero.
  const middle = [];
  if (labelled) {
    take(of("living"), 3).forEach((i) => middle.push(shot(i, "living")));
    take(of("kitchen"), 2).forEach((i) => middle.push(shot(i, "kitchen")));
    take(of("dining"), 1).forEach((i) => middle.push(shot(i, "dining")));
    take(of("bedroom"), 3).forEach((i, n) => middle.push(shot(i, n === 1 ? "detail" : "bedroom")));
    take(of("bathroom"), 2).forEach((i) => middle.push(shot(i, "bathroom")));
    take(of("other"), 2).forEach((i) => middle.push(shot(i, "interior")));
    take(of("outdoor"), 2).forEach((i) => middle.push(shot(i, "outdoor")));
    take([...of("view"), ...of("exterior")], 1).forEach((i) => middle.push(shot(i, kinds[i] === "view" ? "view" : "outdoor")));
  } else {
    const order = rest();
    order.forEach((i, n) => middle.push(shot(i, n === order.length - 1 && order.length > 2 ? "detail" : "interior")));
  }
  return [open(), ...middle.slice(0, 10), close()].map(fixRole);
}

function fixRole(s) {
  return ROLE_PROMPTS[s.room] ? s : shot(s.photo, "interior");
}
