import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/legal-shell";
import { DEFAULT_OFFER_PRICE, SUPPORT_EMAIL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Terms of Service — TourCut",
  description:
    "Terms for TourCut 1080p walkthrough films, photo enhancement, content rights, delivery, and refunds.",
};

export default function TermsPage() {
  return (
    <LegalShell kicker="Legal" title="Terms of Service" updated="December 26, 2026">
      <p>
        These terms apply when you create a TourCut account or place an order on{" "}
        <a href="https://www.tourcut.app" className="font-semibold text-navy underline underline-offset-4">
          www.tourcut.app
        </a>
        . By ordering, you agree to them.
      </p>

      <LegalSection title="The service">
        <p>
          TourCut sells two paid packages: a 1080p walkthrough film cut from your listing photos (currently{" "}
          {DEFAULT_OFFER_PRICE} unless a different price is shown at checkout) and a photo-enhancement package for 1 to
          12 listing photos. Optional add-ons, such as a vertical cut or original music, can be ordered after a 1080p
          film is ready. A sample film on the site shows the style; it is not a free custom preview of your listing.
        </p>
      </LegalSection>

      <LegalSection title="Your listing photos and content rights">
        <p>
          You keep ownership of the listing photos and listing details you upload. You confirm that you have the right
          to use those photos and that the listing is yours to market. You grant TourCut a limited licence to store,
          process, and transform those materials solely to fulfil your order, provide support, and operate the service.
        </p>
        <p>
          After payment, the delivered 1080p film, enhanced photos, and purchased add-ons are yours to post on your
          listing, social channels, and booking site. TourCut may keep a copy of delivered work to handle support and
          re-delivery.
        </p>
      </LegalSection>

      <LegalSection title="Orders, payment, and delivery">
        <p>
          Checkout is handled by Stripe. Promotion codes, when offered, are entered on the Stripe Checkout page. An
          order starts after payment is confirmed. We then cut the film or enhance the photos and make the files
          available in your account. Timing depends on queue length and photo quality. We will email or show account
          status if something blocks delivery.
        </p>
      </LegalSection>

      <LegalSection title="Refunds and support">
        <p>
          If we cannot deliver the film or enhanced photos you paid for, we will recut the order or refund the payment.
          Once files are ready in your account, digital delivery is complete. If a delivered film has a technical
          problem caused by TourCut, contact us and we will review a recut or refund. Chargebacks without contacting
          support first may delay help on the order.
        </p>
        <p>
          Support:{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-navy underline underline-offset-4">
            {SUPPORT_EMAIL}
          </a>
          . Include the email on your account and the listing URL. You can also start from{" "}
          <Link href="/contact" className="font-semibold text-navy underline underline-offset-4">
            Contact
          </Link>{" "}
          or{" "}
          <Link href="/account" className="font-semibold text-navy underline underline-offset-4">
            your account
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>
          Do not upload photos you do not have rights to, attempt to access another host’s files, or interfere with
          checkout or rendering. We may suspend an account that breaks these terms.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          We may update these terms as the product changes. The date at the top of this page is the latest version.
          Continued use after an update means you accept the revised terms. Privacy practices are described in the{" "}
          <Link href="/privacy" className="font-semibold text-navy underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>
      </LegalSection>
    </LegalShell>
  );
}
