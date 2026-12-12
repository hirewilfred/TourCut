"use client";

import { useState } from "react";

type State =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "error"; message: string };

/** "Get my free film" form: Airbnb link + email, posted to /api/free-film. */
export function FreeFilmForm({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const dark = tone === "dark";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setState({ kind: "sending" });
    try {
      const response = await fetch("/api/free-film", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listing_url: form.get("listing_url"),
          email: form.get("email"),
          name: form.get("name"),
          website: form.get("website"),
        }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setState({
          kind: "error",
          message: body?.error ?? "Something went wrong. Try again in a moment.",
        });
        return;
      }
      setState({ kind: "sent" });
    } catch {
      setState({ kind: "error", message: "We couldn't reach TourCut. Check your connection and try again." });
    }
  }

  if (state.kind === "sent") {
    return (
      <div
        role="status"
        className={`rounded-2xl border px-6 py-8 text-center ${
          dark ? "border-aqua/40 bg-aqua/10 text-white" : "border-aqua-ink/30 bg-white text-navy"
        }`}
      >
        <p className="text-xl font-bold">You&apos;re in the queue.</p>
        <p className={`mx-auto mt-2 max-w-sm text-sm leading-6 ${dark ? "text-mist" : "text-slate"}`}>
          We&apos;ll email you a private preview link as soon as your film is cut.
        </p>
      </div>
    );
  }

  const field = dark
    ? "border-white/15 bg-white/[0.06] text-white placeholder:text-fog focus:border-coral"
    : "border-sand-deep bg-white text-navy placeholder:text-slate/70 focus:border-coral-ink";
  const label = dark ? "text-mist" : "text-slate";

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3 text-left">
      <label className="grid gap-1.5">
        <span className={`text-xs font-semibold ${label}`}>Your Airbnb listing link</span>
        <input
          name="listing_url"
          type="url"
          inputMode="url"
          required
          autoComplete="url"
          placeholder="https://www.airbnb.com/rooms/12345678"
          className={`min-h-12 rounded-xl border px-4 text-sm outline-none transition ${field}`}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className={`text-xs font-semibold ${label}`}>Email for your preview</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className={`min-h-12 rounded-xl border px-4 text-sm outline-none transition ${field}`}
          />
        </label>
        <label className="grid gap-1.5">
          <span className={`text-xs font-semibold ${label}`}>
            First name <span className="font-normal opacity-80">(optional)</span>
          </span>
          <input
            name="name"
            type="text"
            autoComplete="given-name"
            maxLength={160}
            className={`min-h-12 rounded-xl border px-4 text-sm outline-none transition ${field}`}
          />
        </label>
      </div>
      {/* Honeypot for bots; hidden from people and assistive tech */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {state.kind === "error" ? (
        <p
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            dark ? "border-danger/40 bg-danger/10 text-white" : "border-coral-ink/30 bg-white text-coral-ink"
          }`}
        >
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={state.kind === "sending"}
        className="mt-1 inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-coral px-6 text-base font-bold text-navy-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(11,37,64,0.2),0_14px_28px_-14px_rgba(255,77,77,0.9)] transition hover:bg-coral-light disabled:cursor-wait disabled:opacity-70"
      >
        {state.kind === "sending" ? "Sending…" : "Get my free film"}
        <span aria-hidden="true">→</span>
      </button>
      <p className={`text-center text-xs ${dark ? "text-fog" : "text-slate"}`}>
        First film free · Watermarked preview · No card needed
      </p>
    </form>
  );
}
