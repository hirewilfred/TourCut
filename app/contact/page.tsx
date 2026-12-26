import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/legal-shell";
import { SUPPORT_EMAIL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Contact & Support — TourCut",
  description: "Contact TourCut support for orders, delivery, refunds, and account help.",
};

export default function ContactPage() {
  return (
    <LegalShell kicker="Support" title="Contact & Support">
      <p>
        For order questions, delivery, refunds, or account help, email TourCut support. We read every message and reply
        from the same address.
      </p>

      <div className="rounded-3xl border border-sand-deep bg-cream p-6 sm:p-8">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-coral-ink">Support email</p>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="mt-3 block break-all text-xl font-bold tracking-tight text-navy underline decoration-coral/50 underline-offset-4 hover:decoration-coral sm:text-2xl"
        >
          {SUPPORT_EMAIL}
        </a>
        <p className="mt-4 text-sm leading-6 text-slate">
          Include the email on your TourCut account, the listing URL, and a short description of the issue. If you
          already paid, mention the date of checkout.
        </p>
      </div>

      <LegalSection title="Response times">
        <p>
          We aim to reply within one business day. Delivery questions are fastest when you also check{" "}
          <Link href="/account" className="font-semibold text-navy underline underline-offset-4">
            your account
          </Link>
          , where order status and finished files appear.
        </p>
      </LegalSection>

      <LegalSection title="Your account">
        <p>
          Log in or create an account to order a 1080p film or photo enhancement, track progress, and download finished
          files.
        </p>
        <p>
          <Link
            href="/account"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-coral px-6 text-sm font-bold text-navy-deep transition hover:bg-coral-light"
          >
            Go to your account
          </Link>
        </p>
      </LegalSection>

      <LegalSection title="Policies">
        <p>
          Read the{" "}
          <Link href="/privacy" className="font-semibold text-navy underline underline-offset-4">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/terms" className="font-semibold text-navy underline underline-offset-4">
            Terms of Service
          </Link>
          .
        </p>
      </LegalSection>
    </LegalShell>
  );
}
