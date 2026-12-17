"use client";

import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { HostAuthForm } from "@/components/host/host-auth-form";
import { DEFAULT_OFFER_PRICE, HOST_MAX_PHOTOS, HOST_MIN_PHOTOS, MAX_PHOTO_BYTES, PHOTO_BUCKET } from "@/lib/constants";
import { PENDING_LISTING_KEY, browserSupabase } from "@/lib/supabase-browser";

type Film = {
  id: string;
  listing_url: string;
  status: "queued" | "processing" | "ready" | "failed" | "cancelled";
  tier: "preview" | "full" | "photos";
  video_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  created_at: string;
  completed_at: string | null;
  photo_count: number;
  render_stage: string | null;
  render_progress: number | null;
  render_started_at: string | null;
  queue_position: number | null;
  parent_job_id: string | null;
  upgraded: boolean;
};

type Account = { demo: boolean; can_request_preview: boolean };

async function accessToken(fallback: Session): Promise<string> {
  const { data } = await browserSupabase().auth.getSession();
  return data.session?.access_token ?? fallback.access_token;
}

const card = "rounded-3xl border border-white/10 bg-navy/70 p-6 backdrop-blur-md sm:p-8";

export function HostApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const supabase = browserSupabase();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return <div className={`${card} min-h-64 animate-pulse motion-reduce:animate-none`} aria-busy="true" />;
  }

  if (!session) {
    return (
      <section className={`${card} mx-auto max-w-xl`}>
        <h1 className="text-3xl font-bold tracking-tight text-white">Your TourCut account</h1>
        <p className="mt-2 text-sm leading-6 text-mist">
          Create an account to get your free watermarked preview film, or log in to see your films.
        </p>
        <div className="mt-6">
          <HostAuthForm tone="dark" initialMode="login" onSignedIn={() => undefined} />
        </div>
      </section>
    );
  }

  return <Dashboard session={session} />;
}

function Dashboard({ session }: { session: Session }) {
  const [films, setFilms] = useState<Film[] | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const firstName =
    typeof session.user.user_metadata?.first_name === "string" ? session.user.user_metadata.first_name : "";

  const load = useCallback(async () => {
    const supabase = browserSupabase();
    const [{ data, error }, { data: acct }] = await Promise.all([supabase.rpc("my_films"), supabase.rpc("my_account")]);
    if (error) {
      setLoadError("We couldn't load your films. Refresh to try again.");
      return;
    }
    setLoadError(null);
    setFilms((data ?? []) as Film[]);
    const row = (acct as Account[] | null)?.[0];
    if (row) setAccount(row);
  }, []);

  // Back from Stripe Checkout: confirm the payment and queue the 1080p film.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkout = params.get("checkout");
    if (!checkout) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (checkout !== "success") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time notice from the return URL
      setNotice("Checkout was cancelled. Your preview is still here whenever you're ready.");
      return;
    }
    const sessionId = params.get("session_id") ?? "";
    setNotice("Confirming your payment…");
    void (async () => {
      const response = await fetch("/api/host/upgrade/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await accessToken(session)}` },
        body: JSON.stringify({ session_id: sessionId }),
      }).catch(() => null);
      const body = (await response?.json().catch(() => null)) as { error?: string } | null;
      setNotice(
        response?.ok
          ? "Payment received. Your 1080p film is on its way below."
          : (body?.error ?? "Payment received. We'll start your film shortly."),
      );
      await load();
    })();
  }, [load, session]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  const active = films?.some((f) => f.status === "queued" || f.status === "processing") ?? false;
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => void load(), 8_000);
    return () => window.clearInterval(timer);
  }, [active, load]);

  const canRequest = account ? account.can_request_preview : !(films?.some((f) => f.tier === "preview") ?? false);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            {firstName ? `Welcome, ${firstName}` : "Your films"}
          </h1>
          <p className="mt-1 text-sm text-fog">
            {session.user.email}
            {account?.demo ? (
              <span className="ml-2 rounded-full bg-amber/15 px-2 py-0.5 text-xs font-semibold text-amber">
                Demo account
              </span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void browserSupabase().auth.signOut()}
          className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-mist transition hover:border-coral hover:text-white"
        >
          Log out
        </button>
      </div>

      {notice ? (
        <p role="status" className="rounded-xl border border-aqua/40 bg-aqua/10 px-4 py-3 text-sm text-white">
          {notice}
        </p>
      ) : null}

      {films !== null && canRequest ? (
        <PreviewRequest session={session} firstName={firstName} demo={account?.demo ?? false} onQueued={load} />
      ) : null}

      <section className={card} aria-labelledby="films-heading">
        <h2 id="films-heading" className="text-xl font-bold text-white">My films</h2>
        {loadError ? <p role="alert" className="mt-3 text-sm text-danger">{loadError}</p> : null}
        {films === null && !loadError ? <p className="mt-3 text-sm text-fog">Loading…</p> : null}
        {films?.length === 0 ? (
          <p className="mt-3 text-sm text-fog">No films yet. Request your free preview above.</p>
        ) : null}
        <ul className="mt-5 grid gap-5">
          {films?.map((film) => (
            <FilmRow key={film.id} film={film} session={session} demo={account?.demo ?? false} onChange={load} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function FilmRow({
  film,
  session,
  demo,
  onChange,
}: {
  film: Film;
  session: Session;
  demo: boolean;
  onChange: () => Promise<void>;
}) {
  const label =
    film.status === "ready"
      ? "Ready"
      : film.status === "failed"
        ? "Couldn't finish"
        : film.status === "processing"
          ? "Cutting your film…"
          : "In the queue";
  const tone =
    film.status === "ready" ? "text-aqua" : film.status === "failed" ? "text-danger" : "text-amber";
  let listingLabel = film.listing_url;
  try {
    const url = new URL(film.listing_url);
    listingLabel = `${url.hostname.replace(/^www\./, "")}${url.pathname}`;
  } catch {
    /* keep raw */
  }

  return (
    <li className="grid gap-3 border-t border-white/10 pt-5 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-white">
          {film.tier === "preview" ? "Free preview" : film.tier === "photos" ? "Enhanced photos" : "1080p film"}
          <span className="ml-2 font-normal text-fog">{listingLabel}</span>
        </p>
        <p className={`text-xs font-semibold uppercase tracking-wide ${tone}`}>{label}</p>
      </div>
      {film.status === "ready" && film.video_url ? (
        <video
          controls
          playsInline
          preload="metadata"
          poster={film.thumbnail_url ?? undefined}
          src={film.video_url}
          controlsList={film.tier === "preview" ? "nodownload" : undefined}
          onContextMenu={film.tier === "preview" ? (e) => e.preventDefault() : undefined}
          className="aspect-video w-full rounded-2xl bg-black"
        />
      ) : null}
      {film.status === "queued" || film.status === "processing" ? (
        <>
          <RenderStatus film={film} />
          {film.tier === "preview" || demo ? <CancelButton film={film} demo={demo} onDone={onChange} /> : null}
        </>
      ) : null}
      {film.status === "failed" ? (
        <p className="text-sm leading-6 text-mist">
          Something went wrong cutting this film. Our team sees it in the studio and will rerun it for you.
        </p>
      ) : null}
      {film.status === "ready" && film.tier === "preview" ? (
        <div className="grid gap-3">
          <p className="text-sm leading-6 text-mist">
            This preview is a watermarked 720p cut with no sound. The 1080p film is clean, sharper and yours to post
            anywhere.
          </p>
          {film.upgraded ? (
            <p className="text-sm font-semibold text-aqua">Your 1080p film is in your films list.</p>
          ) : (
            <UpgradeButton film={film} session={session} demo={demo} onDone={onChange} />
          )}
        </div>
      ) : null}
      {film.status === "ready" && film.tier === "full" && film.video_url ? (
        <a
          href={`${film.video_url}?download=tourcut-film-1080p.mp4`}
          download
          className="inline-flex min-h-12 w-fit items-center gap-2 rounded-xl bg-coral px-5 text-sm font-bold text-navy-deep transition hover:bg-coral-light"
        >
          Download 1080p MP4 <span aria-hidden="true">↓</span>
        </a>
      ) : null}
    </li>
  );
}

function CancelButton({ film, demo, onDone }: { film: Film; demo: boolean; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = film.status === "processing";

  async function cancel() {
    const warning =
      film.tier === "preview" && !demo
        ? started
          ? "Cancel this preview? It has already started, so it still counts as your free preview."
          : "Cancel this preview? You can request a new one afterwards."
        : "Cancel this film?";
    if (!window.confirm(warning)) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await browserSupabase().rpc("cancel_film", { p_id: film.id });
    setBusy(false);
    if (rpcError) {
      setError(
        rpcError.message === "not_cancellable"
          ? "This film can't be cancelled any more."
          : "We couldn't cancel it. Try again.",
      );
      await onDone();
      return;
    }
    await onDone();
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => void cancel()}
        disabled={busy}
        className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-mist transition hover:border-danger hover:text-white disabled:cursor-wait disabled:opacity-70"
      >
        {busy ? "Cancelling…" : film.tier === "preview" ? "Cancel preview" : "Cancel film"}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function UpgradeButton({
  film,
  session,
  demo,
  onDone,
}: {
  film: Film;
  session: Session;
  demo: boolean;
  onDone: () => Promise<void>;
}) {
  const [state, setState] = useState<{ kind: "idle" } | { kind: "busy" } | { kind: "error"; message: string }>({
    kind: "idle",
  });

  async function upgrade() {
    setState({ kind: "busy" });
    try {
      const response = await fetch("/api/host/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await accessToken(session)}` },
        body: JSON.stringify({ preview_id: film.id }),
      });
      const body = (await response.json().catch(() => null)) as { checkout_url?: string; error?: string } | null;
      if (body?.checkout_url) {
        window.location.assign(body.checkout_url);
        return;
      }
      if (!response.ok) {
        setState({ kind: "error", message: body?.error ?? "We couldn't start your 1080p film. Try again." });
        return;
      }
      setState({ kind: "idle" });
      await onDone();
    } catch {
      setState({ kind: "error", message: "We couldn't reach TourCut. Check your connection and try again." });
    }
  }

  return (
    <div className="grid gap-2">
      <button
        type="button"
        onClick={() => void upgrade()}
        disabled={state.kind === "busy"}
        className="inline-flex min-h-12 w-fit items-center gap-2 rounded-xl bg-coral px-5 text-sm font-bold text-navy-deep transition hover:bg-coral-light disabled:cursor-wait disabled:opacity-70"
      >
        {state.kind === "busy"
          ? "Starting…"
          : demo
            ? "Make the 1080p film (demo, no charge)"
            : `Get the 1080p film · ${DEFAULT_OFFER_PRICE}`}
        <span aria-hidden="true">→</span>
      </button>
      {state.kind === "error" ? (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}

function minutesSince(iso: string | null): number {
  if (!iso) return 0;
  const ms = Date.now() - new Date(iso).getTime();
  return Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 60000)) : 0;
}

const STEPS = ["Queued", "Planning", "Filming", "Editing", "Ready"] as const;

/** Progress bar for a film that is waiting or rendering. */
function RenderStatus({ film }: { film: Film }) {
  const processing = film.status === "processing";
  const percent = processing ? Math.min(99, Math.max(3, film.render_progress ?? 3)) : null;
  const waited = minutesSince(film.created_at);
  // 0 Queued · 1 Planning · 2 Filming · 3 Editing · 4 Ready
  const current = percent === null ? 0 : percent < 15 ? 1 : percent < 82 ? 2 : 3;
  const label = processing
    ? (film.render_stage ?? "Starting")
    : film.queue_position && film.queue_position > 1
      ? `In line: ${film.queue_position - 1} film${film.queue_position - 1 === 1 ? "" : "s"} ahead of yours`
      : "Next in line. Waiting for the studio to start";

  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-white">{label}</span>
        <span className="tabular-nums text-fog">{percent !== null ? `${percent}%` : "Queued"}</span>
      </div>
      <div
        role="progressbar"
        aria-label="Film progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        aria-valuetext={percent !== null ? `${label}, ${percent}%` : label}
        className="relative h-2.5 overflow-hidden rounded-full bg-white/10"
      >
        {percent !== null ? (
          <div
            className="h-full rounded-full bg-gradient-to-r from-coral to-coral-light transition-[width] duration-700 ease-out"
            style={{ width: `${percent}%` }}
          />
        ) : (
          <div className="absolute inset-y-0 w-1/3 animate-[tourcut-queue_1.6s_ease-in-out_infinite] rounded-full bg-white/25 motion-reduce:animate-none" />
        )}
      </div>
      <ol className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fog" aria-label="Steps">
        {STEPS.map((step, i) => {
          const state = i < current ? "done" : i === current ? "now" : "todo";
          return (
            <li key={step} className={state === "done" ? "text-aqua" : state === "now" ? "font-semibold text-white" : ""}>
              {state === "done" ? "✓ " : ""}
              {step}
            </li>
          );
        })}
      </ol>
      <p className="text-xs leading-5 text-fog">
        {processing
          ? `Started ${minutesSince(film.render_started_at)} min ago. ${
              film.tier === "preview" ? "A preview usually takes 5 to 15 minutes." : "A 1080p film usually takes 10 to 30 minutes."
            }`
          : waited >= 30
            ? "This is taking longer than usual. Your film is safe in the queue, so there's no need to submit it again."
            : "This page updates on its own, so you can leave it open or come back later."}
      </p>
    </div>
  );
}

type Picked =
  | { kind: "file"; file: File; url: string; label: string }
  | { kind: "imported"; path: string; url: string; label: string };

async function prepareImage(file: File): Promise<Blob> {
  // Downscale big photos in the browser: faster uploads, same quality for a 1080p film.
  const MAX_SIDE = 2560;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 4 * 1024 * 1024 && file.type === "image/jpeg") {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    return blob ?? file;
  } catch {
    return file;
  }
}

function PreviewRequest({
  session,
  firstName,
  demo,
  onQueued,
}: {
  session: Session;
  firstName: string;
  demo: boolean;
  onQueued: () => Promise<void>;
}) {
  const [listing, setListing] = useState("");
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [rights, setRights] = useState(false);
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "sending"; step: string }
    | { kind: "error"; message: string }
    | { kind: "done"; message: string }
  >({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const pending = sessionStorage.getItem(PENDING_LISTING_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from sessionStorage
      if (pending) setListing(pending);
    } catch {
      /* ignore */
    }
  }, []);

  const blobUrls = useRef(new Set<string>());
  useEffect(() => {
    const urls = blobUrls.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...photos];
    for (const file of Array.from(list)) {
      if (next.length >= HOST_MAX_PHOTOS) break;
      if (file.type !== "image/jpeg" && file.type !== "image/png") continue;
      if (file.size > MAX_PHOTO_BYTES * 3) continue; // will be downscaled below 10 MB
      const url = URL.createObjectURL(file);
      blobUrls.current.add(url);
      next.push({ kind: "file", file, url, label: "" });
    }
    setPhotos(next);
    if (state.kind === "error") setState({ kind: "idle" });
    if (inputRef.current) inputRef.current.value = "";
  }

  function removePhoto(index: number) {
    setPhotos((current) => current.filter((_, i) => i !== index));
  }

  async function importListing() {
    if (!/airbnb\./i.test(listing)) {
      setState({ kind: "error", message: "Paste your Airbnb listing link first." });
      return;
    }
    if (!rights) {
      setState({ kind: "error", message: "Tick the box to confirm this is your listing and you can use its photos." });
      return;
    }
    setState({ kind: "sending", step: "Grabbing the photos from your listing…" });
    try {
      const response = await fetch("/api/host/import-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await accessToken(session)}` },
        body: JSON.stringify({ listing_url: listing, confirm_rights: true }),
      });
      const body = (await response.json().catch(() => null)) as {
        photos?: { path: string; label: string; preview_url: string | null }[];
        error?: string;
      } | null;
      if (!response.ok || !body?.photos?.length) {
        setState({ kind: "error", message: body?.error ?? "We couldn't read that listing. Add your photos instead." });
        return;
      }
      const imported: Picked[] = body.photos.map((p) => ({
        kind: "imported",
        path: p.path,
        url: p.preview_url ?? "",
        label: p.label,
      }));
      setPhotos((current) => [...imported, ...current.filter((p) => p.kind === "file")].slice(0, HOST_MAX_PHOTOS));
      setState({ kind: "idle" });
    } catch {
      setState({ kind: "error", message: "We couldn't reach TourCut. Check your connection and try again." });
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/airbnb\./i.test(listing)) {
      setState({ kind: "error", message: "Paste the full link to your Airbnb listing, like airbnb.com/rooms/12345678." });
      return;
    }
    if (photos.length < HOST_MIN_PHOTOS) {
      setState({ kind: "error", message: `Add at least ${HOST_MIN_PHOTOS} photos of your place.` });
      return;
    }

    const supabase = browserSupabase();
    const batch = crypto.randomUUID();
    const paths: string[] = [];
    try {
      let uploadNo = 0;
      const toUpload = photos.filter((p) => p.kind === "file").length;
      for (const [i, picked] of photos.entries()) {
        if (picked.kind === "imported") {
          paths.push(picked.path);
          continue;
        }
        uploadNo += 1;
        setState({ kind: "sending", step: `Uploading photo ${uploadNo} of ${toUpload}…` });
        const blob = await prepareImage(picked.file);
        if (blob.size > MAX_PHOTO_BYTES) {
          setState({ kind: "error", message: `Photo ${i + 1} is too large. Use photos under 10 MB.` });
          return;
        }
        const ext = blob.type === "image/png" ? "png" : "jpg";
        const path = `hosts/${session.user.id}/${batch}/${String(i).padStart(2, "0")}.${ext}`;
        const { error } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(path, blob, { contentType: ext === "png" ? "image/png" : "image/jpeg", upsert: false });
        if (error) {
          setState({ kind: "error", message: `Photo ${i + 1} didn't upload. Try again.` });
          return;
        }
        paths.push(path);
      }

      setState({ kind: "sending", step: "Queuing your preview…" });
      const response = await fetch("/api/host/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await accessToken(session)}` },
        body: JSON.stringify({
          listing_url: listing,
          photo_paths: paths,
          photo_labels: photos.map((p) => p.label),
          name: firstName || null,
        }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setState({ kind: "error", message: body?.error ?? "We couldn't queue your preview. Try again." });
        return;
      }
      try {
        sessionStorage.removeItem(PENDING_LISTING_KEY);
      } catch {
        /* ignore */
      }
      setPhotos([]);
      setListing("");
      setRights(false);
      setState(demo ? { kind: "done", message: "Preview queued. You can queue another below." } : { kind: "idle" });
      await onQueued();
    } catch {
      setState({ kind: "error", message: "We couldn't reach TourCut. Check your connection and try again." });
    }
  }

  const sending = state.kind === "sending";
  const field = "border-white/15 bg-white/[0.06] text-white placeholder:text-fog focus:border-coral";

  return (
    <section className={card} aria-labelledby="request-heading">
      <h2 id="request-heading" className="text-xl font-bold text-white">
        {demo ? "Make a demo preview" : "Get your free preview film"}
      </h2>
      <p className="mt-2 text-sm leading-6 text-mist">
        Paste your listing link and grab its photos, or add {HOST_MIN_PHOTOS} to {HOST_MAX_PHOTOS} of your own. We open on
        the exterior, move through the living spaces and cozy details, and close on a golden-hour hero shot.{" "}
        {demo ? "Demo accounts can make as many previews as needed." : "One free preview per account."}
      </p>
      <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
        <label className="grid gap-1.5">
          <span className="text-xs font-semibold text-mist">Your Airbnb listing link</span>
          <input
            type="url"
            inputMode="url"
            value={listing}
            onChange={(e) => setListing(e.target.value)}
            placeholder="https://www.airbnb.com/rooms/12345678"
            className={`min-h-12 rounded-xl border px-4 text-sm outline-none transition ${field}`}
          />
        </label>

        <div className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <label className="flex items-start gap-3 text-sm leading-6 text-mist">
            <input
              type="checkbox"
              checked={rights}
              onChange={(e) => setRights(e.target.checked)}
              className="mt-1 h-4 w-4 accent-coral"
            />
            <span>This is my listing, and I have the right to use its photos in a promotional film.</span>
          </label>
          <button
            type="button"
            onClick={() => void importListing()}
            disabled={sending}
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl border border-coral/60 px-4 text-sm font-semibold text-white transition hover:bg-coral hover:text-navy-deep disabled:cursor-wait disabled:opacity-70"
          >
            Grab photos from my listing
          </button>
        </div>

        <div className="grid gap-2">
          <span className="text-xs font-semibold text-mist">
            Photos ({photos.length}/{HOST_MAX_PHOTOS}) · JPG or PNG
          </span>
          {photos.length > 0 ? (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {photos.map((p, i) => (
                <li key={p.kind === "file" ? p.url : p.path} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local or signed preview */}
                  <img
                    src={p.url}
                    alt={p.label || `Photo ${i + 1}`}
                    className="aspect-[4/3] w-full rounded-xl bg-white/5 object-cover"
                  />
                  {p.label ? (
                    <span className="absolute inset-x-1.5 bottom-1.5 truncate rounded-md bg-navy-deep/80 px-1.5 py-0.5 text-[11px] text-white">
                      {p.label}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    disabled={sending}
                    aria-label={`Remove photo ${i + 1}`}
                    className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-navy-deep/85 text-sm font-bold text-white hover:bg-coral hover:text-navy-deep"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {photos.length < HOST_MAX_PHOTOS ? (
            <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-white/20 bg-white/[0.03] px-4 py-5 text-center text-sm text-mist transition hover:border-coral">
              <span className="font-semibold text-white">Add your own photos</span>
              <span className="text-xs text-fog">Put an exterior photo first, then living spaces, bedrooms and the view</span>
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png"
                multiple
                disabled={sending}
                onChange={(e) => addFiles(e.target.files)}
                className="sr-only"
              />
            </label>
          ) : null}
        </div>

        {state.kind === "error" ? (
          <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-white">
            {state.message}
          </p>
        ) : null}
        {state.kind === "sending" ? (
          <p role="status" className="text-sm text-mist">{state.step}</p>
        ) : null}
        {state.kind === "done" ? (
          <p role="status" className="text-sm text-aqua">{state.message}</p>
        ) : null}

        <button
          type="submit"
          disabled={sending}
          className="inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-coral px-6 text-base font-bold text-navy-deep transition hover:bg-coral-light disabled:cursor-wait disabled:opacity-70"
        >
          {sending ? "Working…" : demo ? "Cut a demo preview" : "Cut my free preview"} <span aria-hidden="true">→</span>
        </button>
      </form>
    </section>
  );
}
