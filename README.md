# TourCut

Hospitality & property films, powered by Pivot. TourCut is the studio desk: commission an Airbnb listing film, then watch the reel move through the live queue.

## Brand

The UI follows the TourCut brand guide in [`brand/`](./brand/README.md): navy, coral and aqua on Montserrat, with the house, play-button and swoosh logo in `components/brand-logo.tsx`.

## Routes

- `/` is the public landing page for Airbnb hosts. Its "Get my free film" form posts to `/api/free-film`, which forwards the request to Pivot (`event_type: "free_film_request"`). The hero film and page photos come from `public/films/french-river/` (see `lib/showcase.ts`).
- `/studio` is the studio desk (noindex, optionally gated by `STUDIO_PASSCODE`).
- `/preview/[slug]` is the public preview page for hosts.

## Studio

- **New film commission** accepts one or more `https://` Airbnb URLs (one per line), a closing line, a bedrooms-and-washrooms toggle, and optional creative notes.
- **Real Estate / MLS** is shown as coming soon. The API and `listing_video_jobs.listing_type` already accept `real_estate`.
- **Live studio queue** reads `public.listing_video_jobs`, newest first, with All / Ready / In Progress / Failed filters. The page polls every 10 seconds while any film is queued or processing.
- Ready films play inline and can be downloaded as MP4.
- Ready films include an **Approve & Pitch** panel. Approving a ready film saves the host, offer, and notes, creates a preview slug, and notifies Pivot with `event_type: "approve_and_pitch"`.
- `/preview/[slug]` is a public, preview-only page for hosts. It is not behind `STUDIO_PASSCODE` and does not offer an MP4 download.
- If `STUDIO_PASSCODE` is set, an HttpOnly cookie session gates the studio page and the job APIs, including approve. If it is unset, the studio opens directly.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Environment variables are documented in `.env.example`. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` fall back to the existing TourCut Supabase project when unset. The `listing_video_jobs` table and `listing-videos` storage bucket already exist — this app does not create them.

`PIVOT_WEBHOOK_URL` and `PIVOT_WEBHOOK_SECRET` notify Pivot after each queued insert (`event_type: "render"`) and after each approval (`event_type: "approve_and_pitch"`). If either is missing, the row is still saved and the API returns a non-fatal notice.

## Scripts

```bash
npm run lint
npx tsc --noEmit
npm run build
```
