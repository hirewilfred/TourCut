# TourCut

Hospitality & property films, powered by Pivot. TourCut is the studio desk: commission an Airbnb listing film, then watch the reel move through the live queue.

## Studio

- **New film commission** accepts one or more `https://` Airbnb URLs (one per line), a closing line, a bedrooms-and-washrooms toggle, and optional creative notes.
- **Real Estate / MLS** is shown as coming soon. The API and `listing_video_jobs.listing_type` already accept `real_estate`.
- **Live studio queue** reads `public.listing_video_jobs`, newest first, with All / Ready / In Progress / Failed filters. The page polls every 10 seconds while any film is queued or processing.
- Ready films play inline and can be downloaded as MP4.
- If `STUDIO_PASSCODE` is set, an HttpOnly cookie session gates the page and the job API. If it is unset, the studio opens directly.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Environment variables are documented in `.env.example`. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` fall back to the existing TourCut Supabase project when unset. The `listing_video_jobs` table and `listing-videos` storage bucket already exist — this app does not create them.

`PIVOT_WEBHOOK_URL` and `PIVOT_WEBHOOK_SECRET` notify the renderer after each queued insert. If either is missing, the job is still queued and the API returns a non-fatal notice.

## Scripts

```bash
npm run lint
npx tsc --noEmit
npm run build
```
