import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PreviewShell } from "@/components/preview-shell";

export const metadata: Metadata = {
  title: "Listing preview — TourCut",
  description: "A preview of a custom TourCut walkthrough film for this listing.",
  robots: { index: false, follow: false },
};

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return <PreviewShell>{children}</PreviewShell>;
}
