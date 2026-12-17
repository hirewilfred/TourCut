"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PasswordInput } from "@/components/host/host-auth-form";
import { MIN_PASSWORD_LENGTH } from "@/lib/constants";
import { browserSupabase } from "@/lib/supabase-browser";

const card = "rounded-3xl border border-white/10 bg-navy/70 p-6 backdrop-blur-md sm:p-8";
const input =
  "min-h-12 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-sm text-white outline-none transition placeholder:text-fog focus:border-coral";

/** Landing page of the password-reset email: the link signs the host in, then they pick a new password. */
export function ResetPassword() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "saving" | "done" } | { kind: "error"; message: string }>({
    kind: "idle",
  });

  useEffect(() => {
    const supabase = browserSupabase();
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    // The reset link puts a one-time session in the URL; give the client a moment to read it.
    const timer = window.setTimeout(async () => {
      const { data: current } = await supabase.auth.getSession();
      setSession(current.session);
    }, 800);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setState({ kind: "error", message: `Use at least ${MIN_PASSWORD_LENGTH} characters.` });
      return;
    }
    if (password !== confirm) {
      setState({ kind: "error", message: "The two passwords don't match." });
      return;
    }
    setState({ kind: "saving" });
    const { error } = await browserSupabase().auth.updateUser({ password });
    if (error) {
      setState({
        kind: "error",
        message: /different|same/i.test(error.message)
          ? "Choose a password you haven't used here before."
          : "We couldn't save your new password. Request a new reset link and try again.",
      });
      return;
    }
    setState({ kind: "done" });
    window.setTimeout(() => router.push("/account"), 1200);
  }

  if (session === undefined) return <div className={`${card} min-h-48 animate-pulse`} aria-busy="true" />;

  if (!session) {
    return (
      <section className={card}>
        <h1 className="text-2xl font-bold text-white">This reset link has expired</h1>
        <p className="mt-2 text-sm leading-6 text-mist">
          Reset links work once and expire after an hour. Go to the login page and tap “Forgot password?” to get a new
          one.
        </p>
        <Link href="/account" className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-coral px-5 text-sm font-bold text-navy-deep">
          Back to login
        </Link>
      </section>
    );
  }

  return (
    <section className={card}>
      <h1 className="text-2xl font-bold text-white">Choose a new password</h1>
      <p className="mt-2 text-sm text-mist">For {session.user.email}</p>
      <form onSubmit={save} noValidate className="mt-6 grid gap-4">
        <label className="grid gap-1.5">
          <span className="text-xs font-semibold text-mist">New password (at least {MIN_PASSWORD_LENGTH} characters)</span>
          <PasswordInput name="password" autoComplete="new-password" className={input} value={password} onChange={setPassword} />
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs font-semibold text-mist">Confirm new password</span>
          <PasswordInput name="confirm" autoComplete="new-password" className={input} value={confirm} onChange={setConfirm} />
        </label>
        {state.kind === "error" ? (
          <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-white">
            {state.message}
          </p>
        ) : null}
        {state.kind === "done" ? (
          <p role="status" className="text-sm text-aqua">Password saved. Taking you to your films…</p>
        ) : null}
        <button
          type="submit"
          disabled={state.kind === "saving" || state.kind === "done"}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-coral px-6 text-sm font-bold text-navy-deep transition hover:bg-coral-light disabled:opacity-70"
        >
          {state.kind === "saving" ? "Saving…" : "Save new password"}
        </button>
      </form>
    </section>
  );
}
