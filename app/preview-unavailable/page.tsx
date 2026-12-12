import type { Metadata } from "next";
import { PreviewShell, PreviewUnavailable } from "@/components/preview-shell";

export const metadata: Metadata = {
  title: "Preview unavailable — TourCut",
  description: "This TourCut preview link is unavailable.",
  robots: { index: false, follow: false },
};

export default function PreviewUnavailablePage() {
  return (
    <PreviewShell>
      <PreviewUnavailable />
    </PreviewShell>
  );
}
