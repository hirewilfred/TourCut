# TourCut

Hospitality & property films, powered by Pivot. TourCut is the studio desk: commission an Airbnb listing film, then watch the reel move through the live queue.

## Brand

The UI follows the TourCut brand guide in [`brand/`](./brand/README.md): navy, coral and aqua on Montserrat, with the house, play-button and swoosh logo in `components/brand-logo.tsx`.

## Routes

- `/` is the public landing page for Airbnb hosts. Its form creates a host account (`/api/account/signup`) and sends the host to `/account`. The hero film and page photos come from `public/films/french-river/` (see `lib/showcase.ts`).
- `/account` is the host area: log in, add the Airbnb link and 3 to 12 photos, request the one free preview, and watch it under "My films".
- `/studio` is the studio desk (noindex, optionally gated by `STUDIO_PASSCODE`).
- `/preview/[slug]` is the public preview page for hosts.

## Host accounts and free previews

- Hosts sign up with email and password (Supabase Auth). Accounts are created already confirmed by the server, so sign-up doesn't depend on Supabase's email sender.
- Photos upload straight from the browser to the private `listing-photos` bucket under `hosts/<user id>/...`. Storage policies only let a host write into their own folder.
- **Grab photos from my listing:** `POST /api/host/import-listing` reads the photo tour on the host's Airbnb page (photo, room name and caption), keeps up to 12 landscape photos (portrait only for outside shots) and copies them into the host's own folder. The host must tick a box confirming it is their listing and they can use the photos. Captions are saved as `photo_labels` and drive the shot order.
- `POST /api/host/preview` calls the database function `request_free_preview`, which checks the listing link, photo ownership, **one free preview per account** (serialised with an advisory lock) and a cap of 25 free previews a day, then queues a `preview` job and starts the render worker.
- **Demo accounts** skip the one-preview rule and unlock the 1080p film without paying. Flag an account in SQL (service role only):
  `update auth.users set raw_app_meta_data = raw_app_meta_data || '{"tourcut_demo": true}' where email = '…';`
- **Cancel:** hosts can cancel a queued or rendering preview (and demo accounts their 1080p film) with `cancel_film`. A preview cancelled before it starts gives the free preview back; one cancelled mid-render still counts, since clips were already paid for. The worker checks between stages and before each clip, so it stops spending, and never overwrites a cancelled film. Paid 1080p films can't be cancelled from the account page.
- **1080p upgrade:** `POST /api/host/upgrade` on a ready preview. Demo accounts get the film straight away; everyone else goes to Stripe Checkout (`STRIPE_SECRET_KEY`, price `TOURCUT_FILM_PRICE_CENTS`, default 24900 CAD). On return, `/api/host/upgrade/confirm` verifies payment and `create_full_film` queues a `full` job from the same photos (one per preview). `/api/stripe/webhook` (`STRIPE_WEBHOOK_SECRET`, event `checkout.session.completed`) is the backstop if the host closes the tab. Paid films are 1080p, unwatermarked and downloadable from the account page.
- **Add-ons:** on a ready 1080p film, `POST /api/host/addon {film_id, addon}` with `addon` = `vertical` (1080x1920 cut for TikTok / Reels, `TOURCUT_VERTICAL_PRICE_CENTS`, default 7900) or `music` (Suno instrumental via kie.ai, about 12 credits, `TOURCUT_MUSIC_PRICE_CENTS`, default 2900). Demo accounts get them at no charge; everyone else goes through Stripe Checkout (metadata `kind=addon`), fulfilled by `create_addon`. 1080p films save their clips (`clip_paths`), so the vertical cut costs no new video credits. Music is added to the film and its vertical cut without re-rendering.
- **Listing sources:** previews take an Airbnb, VRBO or MLS link (`listing_source`). Photo import works for Airbnb; VRBO and most MLS sites block server requests, so those hosts upload their photos (the import tries an allowlist of MLS sites and falls back cleanly).
- **Accounts:** show-password toggle, "Forgot password?" (Supabase reset email to `/account/reset`), and account settings for name, default listing source and password. Cards are only ever entered at Stripe Checkout.
- Hosts read their films through `my_films()`, which returns only host-safe columns. The jobs table has no public policies; the studio and preview pages read it with the service-role key.
- Previews are watermarked on every frame: tiled diagonal TourCut logos plus a large "PREVIEW" mark (`worker/film.mjs`, `watermarkPlate`).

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

Environment variables are documented in `.env.example`. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` fall back to the TourCut Supabase project when unset. The schema (table, buckets, storage policies, host functions) is in `supabase/migrations/`.

`PIVOT_WEBHOOK_URL` and `PIVOT_WEBHOOK_SECRET` notify Pivot after each queued insert (`event_type: "render"`) and after each approval (`event_type: "approve_and_pitch"`). If either is missing, the row is still saved and the API returns a non-fatal notice.

## Scripts

```bash
npm run lint
npx tsc --noEmit
npm run build
```
