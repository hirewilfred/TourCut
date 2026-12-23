# TourCut render worker

Turns a queued studio commission (listing photos + closing line) into a finished film.
Runs in GitHub Actions: `.github/workflows/render.yml`.

## Pipeline

1. **Claim** the oldest `queued` job that has photos (`status → processing`).
2. **Plan shots** with `google/gemini-2.5-flash` through Vercel AI Gateway. The planner prompt
   (`prompts.mjs`) orders the photos like a guest's arrival and writes one slow camera move per photo.
   Free previews use 3 photos; full films use up to 12.
3. **Animate** each photo for 5 s with `klingai/kling-v2.6-i2v` through Vercel AI Gateway
   (standard mode for previews, pro for full films). Every prompt ends with guardrails that forbid
   changing the property or adding people, text or objects. A clip that fails falls back to a
   photo-motion move so the film still finishes.
4. **Assemble** with ffmpeg (`film.mjs`): 1920×1080, 30 fps, crossfades, a closing card with the
   TourCut logo and the closing line, a full-frame watermark on previews (tiled diagonal logos
   plus a large "PREVIEW" mark), and music if
   `assets/music.mp3` exists (otherwise silent).
5. **Upload** the MP4 and a thumbnail to the public `listing-videos` bucket and mark the job `ready`
   (or `failed` with the reason). The shot plan is saved in `listing_video_jobs.shot_plan`.

A daily cap (`MAX_FILMS_PER_DAY`, default 10) stops runaway spend.

## Shot plan (the cinematic brief)

Every film follows the brief: a smooth exterior establishing shot, the main living spaces in natural
light, close-ups of cozy details, standout amenities and outdoor seating, then a golden-hour hero shot
of the property and the closing card "Your next getaway starts here." Slow, fluid camera moves and
realistic lighting throughout (`worker/cinematic.mjs`, `worker/prompts.mjs`).

- With `AI_GATEWAY_API_KEY`, a vision model plans the shots from the photos and room captions.
- Without it, `cinematicPlan` uses the room captions imported from Airbnb (or, for uploads,
  treats the first photo as the exterior). The hero may reuse the opening exterior, relit at golden hour.
- Preview: 4 shots (establishing, best interior, cozy detail, golden-hour hero).
- 1080p film: up to 12 shots in arrival-then-stay order.
- Guardrails stop the model inventing people, objects or changes to the property. Staged
  actions (someone pouring coffee) are deliberately not generated.

## Free mode (no AI spend)

With no Higgsfield, `AI_GATEWAY_API_KEY` or `KIE_API_KEY` secret, or with the Actions variable `VIDEO_MODEL` set to `none`,
the worker makes no paid AI calls: shots are slow pan-and-zoom moves on the photos (ffmpeg),
with the same edit, closing card and preview watermark. Use it to test the full flow at no cost.
Add the key (and remove `VIDEO_MODEL=none`) to switch back to AI camera motion.
The shot plan records `photo-motion (free mode)` so free films are easy to spot.

Other AI Gateway video models work by setting `VIDEO_MODEL`, e.g.
`spacexai/grok-imagine-video-1.5-lite` (untested here).

## Higgsfield (Muse 2.0, first choice)

With the secrets `HF_API_KEY_ID` and `HF_API_KEY_SECRET` set (from console.higgsfield.ai), `higgsfield.mjs` handles:

- **Films:** Muse Video 2.0 walkthroughs, using the script described below. The first part is
  `reference-to-video`; later parts use `extend`, so the camera never cuts.
- **Enhance photos:** Muse Image 2.0 `edit` at 2K, with the same honesty prompt and framing check.

kie.ai is then used only for the music add-on, so keep `KIE_API_KEY`. There is no silent switch back
to kie.ai: a part that keeps failing becomes photo motion, and a job where every AI call fails is
marked `failed`. Remove the two secrets to go back to kie.ai.

List prices (December 2026): US$0.08 per second from photos, US$0.16 per second when extending, US$0.01 per
photo. A 16 s preview is about US$1.28, a 12-stop, 60 s film about US$8.80 (before retries).

## kie.ai walkthrough tours (used when there is no Higgsfield key)

With the `KIE_API_KEY` secret set, films are made on kie.ai with `muse/video-2-0`.
The film is one continuous steadicam walkthrough, not separate clips:

- The script is in `walkthrough.mjs`. Photos are put in tour order: arrive outside,
  living, kitchen, dining, bedroom, bathroom, outdoor and view, ending on a
  golden-hour hero shot of the exterior.
- The **preview** is one 16 s part covering 4 stops.
- The **full film** is made of parts of 2 stops (5 s each), with up to 6 parts.
  Each part continues the previous one through `previous_video`, so there are no
  cuts. Joins use a 0.25 s blend.
- If a part fails, it is retried and then restarted from its first photo. If it
  still fails, those photos fall back to photo-motion clips.
- Muse only renders at 720p. Paid films are upscaled to 1080p with lanczos.
  Muse's own audio is dropped: previews are silent, and paid films get the music add-on.
- Cost is 6 credits per second, so a preview is about 96 credits and a 60 s film about 360.
  A part takes about 2–4 minutes, and parts are made one after another.

Print a script without spending credits:

```
node render.mjs --script "Exterior,Living room,Kitchen,Bedroom,Deck" [preview]
```

Set the Actions variable `KIE_VIDEO_MODEL=wan/3-0-video` to go back to native 1080P,
one Wan 3.0 clip per photo (16:9, 5 s, no audio). `KIE_RESOLUTION` (default `1080P`)
applies to Wan only.

## Preview vs paid output

| | Free preview | Paid film |
| --- | --- | --- |
| Resolution | 1280×720 | 1920×1080 |
| Watermark | full-frame tiled logos + PREVIEW | none |
| Audio | none (no audio track) | music (or a silent track) |
The worker creates a task, polls it every 8 s for up to 12 minutes, and downloads the result.
The shot planner still uses the AI Gateway if `AI_GATEWAY_API_KEY` is set. Without that key,
the worker uses the default shot plan.

Measured: one 5 s Kling 2.6 clip took 130 s and cost 63 kie.ai credits. Wan 3.0 1080p has not been measured yet,
so check the kie.ai credit log after the first preview.

## Cost (Vercel AI Gateway list prices, USD)

| Film | Clips | Kling cost |
| --- | --- | --- |
| Free preview | 3 × 5 s, standard | about $0.63 |
| Full film | up to 12 × 5 s, pro | about $4.20 at 12 photos |

The shot planner costs a fraction of a cent per film.

## Setup

GitHub → repo **Settings → Secrets and variables → Actions → Secrets**:

- `AI_GATEWAY_API_KEY`: Vercel dashboard → AI Gateway → API Keys. AI Gateway needs credit.
- `HF_API_KEY_ID` and `HF_API_KEY_SECRET`: console.higgsfield.ai → API keys. The API balance needs funds.
- `KIE_API_KEY` (music add-on; also clips when there is no Higgsfield key): kie.ai → API Key.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase → Project Settings → API keys (service role / secret key).

Optional **Variables**: `VIDEO_MODEL`, `KIE_VIDEO_MODEL`, `KIE_RESOLUTION`, `PLANNER_MODEL`, `MAX_FILMS_PER_DAY`, `SUPABASE_URL`.

## Music

Add a licensed track as `worker/assets/music.mp3` (royalty-free with a licence you keep on file).
It loops to the film length with fades.

## Local test (no keys, photo motion only)

```bash
cd worker && npm ci
node render.mjs --local ./my-photos ./out          # full film
node render.mjs --local ./my-photos ./out preview  # watermarked preview
```

## Assets

`assets/Montserrat-*.ttf` are static instances of Montserrat (SIL Open Font License, `assets/OFL.txt`).
`assets/tourcut-logo-white.png` is the white logo used for the closing card and watermark.

## Enhance photos (tier `photos`)

Studio option that returns retouched stills, no film. Each photo goes through
`ENHANCE_MODEL` (default `google/gemini-2.5-flash-image`, about US$0.04 a photo) with a
prompt that forbids adding, removing or reframing anything. If the model fails or changes
the framing, that photo gets an ffmpeg colour/sharpen pass instead. Results land in
`listing-videos/photos/{job}/` with a ZIP of all of them.

Local test: `node render.mjs --local-enhance <photos-dir> <out-dir> [ai]`

## Add-ons (vertical cut, music)

Jobs with tier `vertical` or `music` belong to a ready 1080p film (`parent_job_id`). They reuse
the film's saved clips (`films/<id>/clips/NN.mp4`, recorded in `clip_paths` when a 1080p film
finishes), so neither one spends video credits.

- **vertical:** each clip is cover-scaled to 1080x1920 with a slow horizontal pan (alternating
  direction), followed by a vertical closing card. If the film already has music, it is included.
- **music:** one instrumental from Suno through kie.ai (`/api/v1/generate`, about 12 credits,
  style `MUSIC_STYLE`, model `MUSIC_MODEL`, default `V4_5`). The track is stored at
  `films/<film id>/music-<time>.mp3`, then remuxed (video copied, no re-encode) into the 1080p film
  and any ready vertical cut. Licensing for commercial use of Suno output through kie.ai should be
  confirmed before selling music widely.

Add-on jobs don't count towards `MAX_FILMS_PER_DAY`.
