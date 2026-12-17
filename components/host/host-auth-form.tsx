"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/constants";
import { PENDING_LISTING_KEY, browserSupabase } from "@/lib/supabase-browser";

type Mode = "signup" | "login";
type State = { kind: "idle" } | { kind: "sending" } | { kind: "error"; message: string };

/**
 * Host sign-up / log-in. On the landing page it also takes the Airbnb link, which
 * is carried to /account so the host only has to add photos there.
 */
export function HostAuthForm({
  tone = "dark",
  initialMode = "signup",
  withListing = false,
  onSignedIn,
}: {
  tone?: "dark" | "light";
  initialMode?: Mode;
  withListing?: boolean;
  onSignedIn?: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [state, setState] = useState<State>({ kind: "idle" });
  const dark = tone === "dark";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    const listing = String(form.get("listing_url") ?? "").trim();

    if (!email || !password) {
      setState({ kind: "error", message: "Enter your email and password." });
      return;
    }
    if (mode === "signup" && password.length < MIN_PASSWORD_LENGTH) {
      setState({ kind: "error", message: `Use a password of at least ${MIN_PASSWORD_LENGTH} characters.` });
      return;
    }
    if (withListing && mode === "signup" && !/airbnb\./i.test(listing)) {
      setState({ kind: "error", message: "Paste the full link to your Airbnb listing, like airbnb.com/rooms/12345678." });
      return;
    }

    setState({ kind: "sending" });
    try {
      if (mode === "signup") {
        const response = await fetch("/api/account/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, name, website: form.get("website") }),
        });
        const body = (await response.json().catch(() => null)) as { error?: string; code?: string } | null;
        if (!response.ok) {
          if (body?.code === "exists") setMode("login");
          setState({ kind: "error", message: body?.error ?? "Something went wrong. Try again in a moment." });
          return;
        }
      }

      const { error } = await browserSupabase().auth.signInWithPassword({ email, password });
      if (error) {
        setState({
          kind: "error",
          message: /invalid login/i.test(error.message)
            ? "That email and password don't match."
            : "We couldn't log you in. Try again in a moment.",
        });
        return;
      }
      if (withListing && listing) {
        try {
          sessionStorage.setItem(PENDING_LISTING_KEY, listing);
        } catch {
          /* private mode: the host can paste the link again */
        }
      }
      if (onSignedIn) onSignedIn();
      else router.push("/account");
    } catch {
      setState({ kind: "error", message: "We couldn't reach TourCut. Check your connection and try again." });
    }
  }

  const field = dark
    ? "border-white/15 bg-white/[0.06] text-white placeholder:text-fog focus:border-coral"
    : "border-sand-deep bg-white text-navy placeholder:text-slate/70 focus:border-coral-ink";
  const label = dark ? "text-mist" : "text-slate";
  const input = `min-h-12 rounded-xl border px-4 text-sm outline-none transition ${field}`;
  const signup = mode === "signup";

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3 text-left">
      {withListing && signup ? (
        <label className="grid gap-1.5">
          <span className={`text-xs font-semibold ${label}`}>Your Airbnb listing link</span>
          <input
            name="listing_url"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://www.airbnb.com/rooms/12345678"
            className={input}
          />
        </label>
      ) : null}
      <div className={`grid gap-3 ${signup ? "sm:grid-cols-2" : ""}`}>
        <label className="grid gap-1.5">
          <span className={`text-xs font-semibold ${label}`}>Email</span>
          <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={input} />
        </label>
        {signup ? (
          <label className="grid gap-1.5">
            <span className={`text-xs font-semibold ${label}`}>
              First name <span className="font-normal opacity-80">(optional)</span>
            </span>
            <input name="name" type="text" autoComplete="given-name" maxLength={160} className={input} />
          </label>
        ) : null}
      </div>
      <label className="grid gap-1.5">
        <span className={`text-xs font-semibold ${label}`}>
          Password{signup ? <span className="font-normal opacity-80"> (at least {MIN_PASSWORD_LENGTH} characters)</span> : null}
        </span>
        <input
          name="password"
          type="password"
          required
          minLength={signup ? MIN_PASSWORD_LENGTH : undefined}
          autoComplete={signup ? "new-password" : "current-password"}
          className={input}
        />
      </label>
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
        {state.kind === "sending"
          ? signup
            ? "Creating your account…"
            : "Logging in…"
          : signup
            ? withListing
              ? "Create account & get my free film"
              : "Create my account"
            : "Log in"}
        <span aria-hidden="true">→</span>
      </button>
      <p className={`text-center text-xs ${dark ? "text-fog" : "text-slate"}`}>
        {signup ? (
          <>
            Already have an account?{" "}
            <button type="button" onClick={() => { setMode("login"); setState({ kind: "idle" }); }} className="font-semibold underline underline-offset-4">
              Log in
            </button>
            <span className="mx-2" aria-hidden="true">·</span>
            First film free · Watermarked preview · No card needed
          </>
        ) : (
          <>
            New to TourCut?{" "}
            <button type="button" onClick={() => { setMode("signup"); setState({ kind: "idle" }); }} className="font-semibold underline underline-offset-4">
              Create an account
            </button>
          </>
        )}
      </p>
    </form>
  );
}
