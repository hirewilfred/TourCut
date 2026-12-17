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

## Cost (Vercel AI Gateway list prices, USD)

| Film | Clips | Kling cost |
| --- | --- | --- |
| Free preview | 3 × 5 s, standard | about $0.63 |
| Full film | up to 12 × 5 s, pro | about $4.20 at 12 photos |

The shot planner costs a fraction of a cent per film.

## Setup

GitHub → repo **Settings → Secrets and variables → Actions → Secrets**:

- `AI_GATEWAY_API_KEY`: Vercel dashboard → AI Gateway → API Keys. AI Gateway needs credit.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase → Project Settings → API keys (service role / secret key).

Optional **Variables**: `VIDEO_MODEL`, `PLANNER_MODEL`, `MAX_FILMS_PER_DAY`, `SUPABASE_URL`.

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
