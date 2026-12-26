# TourCut

Hospitality & property films, powered by Pivot. TourCut is the studio desk: commission an Airbnb listing film, then watch the reel move through the live queue.

## Brand

The UI follows the TourCut brand guide in [`brand/`](./brand/README.md): navy, coral and aqua on Montserrat, with the house, play-button and swoosh logo in `components/brand-logo.tsx`.

## Routes

- `/` is the public landing page for Airbnb hosts. Its form creates a host account (`/api/account/signup`) and sends the host to `/account`. The hero film and page photos come from `public/films/french-river/` (see `lib/showcase.ts`).
- `/account` is the host area: log in, add the Airbnb link and photos, pay for a 1080p film or photo-enhance package, and watch it under "My films".
- `/studio` is the studio desk (noindex, optionally gated by `STUDIO_PASSCODE`).
- `/preview/[slug]` is the public preview page for already-rendered films. Shared links keep working.
- `/privacy`, `/terms` and `/contact` are the public legal and support pages. Support email: `agreco@getcrewforgeai.com`.

## Host accounts and paid orders

- Hosts sign up with email and password (Supabase Auth). Accounts are created already confirmed by the server, so sign-up doesn't depend on Supabase's email sender.
- Photos upload straight from the browser to the private `listing-photos` bucket under `hosts/<user id>/...`. Storage policies only let a host write into their own folder.
- **Grab photos from my listing:** `POST /api/host/import-listing` reads the photo tour on the host's Airbnb page (photo, room name and caption), keeps up to 12 landscape photos (portrait only for outside shots) and copies them into the host's own folder. The host must tick a box confirming it is their listing and they can use the photos. Captions are saved as `photo_labels` and drive the shot order.
- Free customer preview renders are closed. `POST /api/host/preview` returns 410 and does not queue a job. The landing page still shows the sample walkthrough film.
- **Checkout:** `POST /api/host/order` stores the listing and photos, then opens Stripe Checkout (`STRIPE_SECRET_KEY`) for a 1080p film (`TOURCUT_FILM_PRICE_CENTS`, default 24900 CAD) or a photo-enhance package (`TOURCUT_PHOTOS_PRICE_CENTS`, default 4900 CAD). On return, `/api/host/upgrade/confirm` verifies payment and `create_paid_job` queues the job. `/api/stripe/webhook` (`STRIPE_WEBHOOK_SECRET`, event `checkout.session.completed`) is the backstop if the host closes the tab.
- **Paid fulfilment:** when `PIVOT_WEBHOOK_URL` is set, TourCut POSTs `{ event: "paid_order", job_id, tier, listing_url, owner_email, photo_count, status }` with `Content-Type: application/json` and, if `PIVOT_WEBHOOK_SECRET` is set, `Authorization: Bearer …`. Duplicate Stripe retries do not fire a second successful handoff. A transient Pivot error is logged and the job stays queued. Those paid jobs are marked `fulfilment_channel = pivot` so the GitHub Actions worker does not claim them.
- **Existing previews:** hosts who already have a ready preview can still pay to upgrade it with `POST /api/host/upgrade`.
- **Add-ons:** on a ready 1080p film, `POST /api/host/addon {film_id, addon}` with `addon` = `vertical` (1080x1920 cut for TikTok / Reels, `TOURCUT_VERTICAL_PRICE_CENTS`, default 7900) or `music` (Suno instrumental via kie.ai, about 12 credits, `TOURCUT_MUSIC_PRICE_CENTS`, default 2900). Checkout uses metadata `kind=addon` and `create_addon`. 1080p films save their clips (`clip_paths`), so the vertical cut costs no new video credits. Music is added to the film and its vertical cut without re-rendering.
- **Listing sources:** orders take an Airbnb, VRBO or MLS link (`listing_source`). Photo import works for Airbnb; VRBO and most MLS sites block server requests, so those hosts upload their photos (the import tries an allowlist of MLS sites and falls back cleanly).
- **Accounts:** show-password toggle, "Forgot password?" (Supabase reset email to `/account/reset`), and account settings for name, default listing source and password. Cards are only ever entered at Stripe Checkout.
- Hosts read their films through `my_films()`, which returns only host-safe columns. The jobs table has no public policies; the studio and preview pages read it with the service-role key.
- Apply `supabase/migrations/20261225000000_paid_orders_pivot.sql` before deploying this flow.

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

Environment variables are documented in `.env.example`. `NEXT_PUBLIC_APP_URL` should be `https://www.tourcut.app` in production so Checkout return links stay on the live domain. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` fall back to the TourCut Supabase project when unset. The schema (table, buckets, storage policies, host functions) is in `supabase/migrations/`.

`PIVOT_WEBHOOK_URL` receives paid-order handoffs (`event: "paid_order"`). Set `PIVOT_WEBHOOK_SECRET` as well so the request includes `Authorization: Bearer …`. Approval still notifies Pivot with `event_type: "approve_and_pitch"` when both webhook variables are set. If the paid-order webhook is missing, paid jobs fall back to the GitHub Actions worker.

## Scripts

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```
