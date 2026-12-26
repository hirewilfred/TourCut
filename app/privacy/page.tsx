import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/legal-shell";
import { SUPPORT_EMAIL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Privacy Policy — TourCut",
  description:
    "How TourCut collects, uses, and stores account details, listing photos, and payment information.",
};

export default function PrivacyPage() {
  return (
    <LegalShell kicker="Legal" title="Privacy Policy" updated="December 26, 2026">
      <p>
        TourCut (“we”, “us”) provides cinematic listing films and photo enhancement for hosts and agents. This policy
        explains what we collect when you use{" "}
        <a href="https://www.tourcut.app" className="font-semibold text-navy underline underline-offset-4">
          www.tourcut.app
        </a>
        , why we collect it, and how to reach us.
      </p>

      <LegalSection title="Account information">
        <p>
          When you create a TourCut account we collect your email address, password, and optional first name. We use
          this to sign you in, send password-reset messages, and match orders to your account. Passwords are handled by
          our authentication provider; we do not store card numbers.
        </p>
      </LegalSection>

      <LegalSection title="Listing links and photos">
        <p>
          To make a film or enhance photos, you give us a listing URL (Airbnb, VRBO, MLS, or a similar page) and 1 to 12
          photos of the property. If you ask us to grab photos from an Airbnb listing, we copy those images into your
          private folder after you confirm you have the right to use them. We use the listing URL and photos only to
          fulfil your order, show progress in your account, and support delivery.
        </p>
      </LegalSection>

      <LegalSection title="Payments">
        <p>
          Paid orders go through Stripe Checkout. Stripe processes your card details under its own privacy policy. We
          receive payment status, the Checkout session ID, and the email on the order so we can confirm payment and
          start work. Promotion codes, when used, are applied by Stripe at checkout.
        </p>
      </LegalSection>

      <LegalSection title="Storage and service providers">
        <p>
          Account records and listing photos are stored with Supabase. Photos live in a private storage bucket under
          your account folder. We also use hosting, email, and fulfilment providers that process data only to run
          TourCut. We do not sell your personal information.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep data">
        <p>
          We keep account details and order files for as long as your account is open and as needed to deliver films,
          handle support, and meet legal or accounting requirements. You can ask us to delete your account and uploaded
          photos by emailing us.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>
          You can update your name and password in{" "}
          <Link href="/account" className="font-semibold text-navy underline underline-offset-4">
            your account
          </Link>
          . For access, correction, or deletion requests, email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-navy underline underline-offset-4">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Questions about this policy:{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-navy underline underline-offset-4">
            {SUPPORT_EMAIL}
          </a>
          . See also our{" "}
          <Link href="/terms" className="font-semibold text-navy underline underline-offset-4">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/contact" className="font-semibold text-navy underline underline-offset-4">
            Contact
          </Link>{" "}
          page.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
