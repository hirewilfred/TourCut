"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function PasscodeGate({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setError(body?.error ?? "That passcode does not open the studio.");
        return;
      }
      setPasscode("");
      router.refresh();
    } catch {
      setError("The studio could not be reached. Try again.");
    } finally {
      setPending(false);
    }
  }

  if (!configured) {
    return (
      <section className="mx-auto max-w-md border border-coral/30 bg-navy/90 px-6 py-10 sm:px-10">
        <p className="label-kicker">Private cutting room</p>
        <h1 className="mt-3 font-display font-bold text-4xl leading-tight text-white sm:text-5xl">
          The studio is locked.
        </h1>
        <p className="mt-4 text-sm leading-6 text-mist/80">
          Set <code className="text-coral-light">STUDIO_PASSCODE</code> in Vercel (TourCut, then Settings,
          then Environment Variables) and redeploy. The studio then opens with that passcode only.
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md border border-coral/30 bg-navy/90 px-6 py-10 shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:px-10">
      <p className="label-kicker">Private cutting room</p>
      <h1 className="mt-3 font-display font-bold text-4xl leading-tight text-white sm:text-5xl">
        The studio is locked.
      </h1>
      <p className="mt-4 text-sm leading-6 text-mist/80">
        Enter the passcode to commission films and watch the live queue.
      </p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <label className="block">
          <span className="label-kicker">Passcode</span>
          <input
            type="password"
            name="passcode"
            autoComplete="current-password"
            autoFocus
            required
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            className="mt-2 w-full border border-coral/35 bg-navy-deep px-3 py-3 text-base text-white outline-none placeholder:text-fog/70"
            placeholder="Studio passcode"
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending || passcode.length === 0}
          className="inline-flex min-h-12 w-full items-center justify-center bg-coral px-5 text-sm font-semibold uppercase tracking-[0.16em] text-navy-deep transition hover:bg-coral-light disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Checking…" : "Unlock"}
        </button>
      </form>
    </section>
  );
}
