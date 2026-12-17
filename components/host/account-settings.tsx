"use client";

import type { Session } from "@supabase/supabase-js";
import { useState } from "react";
import { PasswordInput } from "@/components/host/host-auth-form";
import { MIN_PASSWORD_LENGTH } from "@/lib/constants";
import { LISTING_SOURCES, type ListingSource, SOURCE_INFO, isListingSource } from "@/lib/listing-source";
import { browserSupabase } from "@/lib/supabase-browser";

const input =
  "min-h-12 w-full min-w-0 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-sm text-white outline-none transition placeholder:text-fog focus:border-coral";
type Status = { kind: "idle" | "saving" } | { kind: "ok" | "error"; message: string };

export function preferredSource(session: Session): ListingSource {
  const value = session.user.user_metadata?.listing_source;
  return isListingSource(value) ? value : "airbnb";
}

/** Name, where listings come from, and password. Payment cards are entered at Stripe Checkout. */
export function AccountSettings({ session }: { session: Session }) {
  const meta = session.user.user_metadata ?? {};
  const [firstName, setFirstName] = useState(typeof meta.first_name === "string" ? meta.first_name : "");
  const [lastName, setLastName] = useState(typeof meta.last_name === "string" ? meta.last_name : "");
  const [source, setSource] = useState<ListingSource>(preferredSource(session));
  const [profile, setProfile] = useState<Status>({ kind: "idle" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwStatus, setPwStatus] = useState<Status>({ kind: "idle" });

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setProfile({ kind: "saving" });
    const { error } = await browserSupabase().auth.updateUser({
      data: { first_name: firstName.trim().slice(0, 80), last_name: lastName.trim().slice(0, 80), listing_source: source },
    });
    setProfile(error ? { kind: "error", message: "We couldn't save that. Try again." } : { kind: "ok", message: "Saved." });
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      setPwStatus({ kind: "error", message: `Use at least ${MIN_PASSWORD_LENGTH} characters.` });
      return;
    }
    if (password !== confirm) {
      setPwStatus({ kind: "error", message: "The two passwords don't match." });
      return;
    }
    setPwStatus({ kind: "saving" });
    const { error } = await browserSupabase().auth.updateUser({ password });
    if (error) {
      setPwStatus({
        kind: "error",
        message: /reauth|recent/i.test(error.message)
          ? "For security, log out and use “Forgot password?” to set a new one."
          : /different|same/i.test(error.message)
            ? "Choose a password you haven't used here before."
            : "We couldn't change your password. Try again.",
      });
      return;
    }
    setPassword("");
    setConfirm("");
    setPwStatus({ kind: "ok", message: "Password changed." });
  }

  const note = (s: Status) =>
    s.kind === "ok" ? (
      <p role="status" className="text-sm text-aqua">{s.message}</p>
    ) : s.kind === "error" ? (
      <p role="alert" className="text-sm text-danger">{s.message}</p>
    ) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
      <form onSubmit={saveProfile} className="grid content-start gap-4">
        <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-coral">Profile</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1.5">
            <span className="text-xs font-semibold text-mist">First name</span>
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" maxLength={80} className={input} />
          </label>
          <label className="grid min-w-0 gap-1.5">
            <span className="text-xs font-semibold text-mist">Last name</span>
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" maxLength={80} className={input} />
          </label>
        </div>
        <label className="grid min-w-0 gap-1.5">
          <span className="text-xs font-semibold text-mist">Email</span>
          <input value={session.user.email ?? ""} readOnly className={`${input} opacity-70`} />
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-xs font-semibold text-mist">Where are your listings?</legend>
          <div className="flex flex-wrap gap-2">
            {LISTING_SOURCES.map((s) => (
              <label
                key={s}
                className={`cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  source === s ? "border-coral bg-coral/15 text-white" : "border-white/15 text-mist hover:border-white/40"
                }`}
              >
                <input type="radio" name="listing_source" value={s} checked={source === s} onChange={() => setSource(s)} className="sr-only" />
                {SOURCE_INFO[s].label}
              </label>
            ))}
          </div>
          <span className="text-xs text-fog">Your next film request starts with this. You can change it on each request.</span>
        </fieldset>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={profile.kind === "saving"}
            className="inline-flex min-h-11 items-center rounded-xl bg-coral px-5 text-sm font-bold text-navy-deep transition hover:bg-coral-light disabled:opacity-70"
          >
            {profile.kind === "saving" ? "Saving…" : "Save profile"}
          </button>
          {note(profile)}
        </div>
      </form>

      <div className="grid content-start gap-8">
        <form onSubmit={savePassword} className="grid gap-4">
          <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-coral">Password</h3>
          <label className="grid min-w-0 gap-1.5">
            <span className="text-xs font-semibold text-mist">New password (at least {MIN_PASSWORD_LENGTH} characters)</span>
            <PasswordInput name="new_password" autoComplete="new-password" className={input} value={password} onChange={setPassword} />
          </label>
          <label className="grid min-w-0 gap-1.5">
            <span className="text-xs font-semibold text-mist">Confirm new password</span>
            <PasswordInput name="confirm_password" autoComplete="new-password" className={input} value={confirm} onChange={setConfirm} />
          </label>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={pwStatus.kind === "saving"}
              className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:border-coral disabled:opacity-70"
            >
              {pwStatus.kind === "saving" ? "Saving…" : "Change password"}
            </button>
            {note(pwStatus)}
          </div>
        </form>
        <div className="grid gap-2">
          <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-coral">Payment</h3>
          <p className="text-sm leading-6 text-mist">
            Cards are entered securely at Stripe checkout when you order a 1080p film or an add-on. TourCut never sees or
            stores your card number.
          </p>
        </div>
      </div>
    </div>
  );
}
