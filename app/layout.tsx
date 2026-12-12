import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";

// Brand typeface (variable font: Regular, Medium, SemiBold and Bold all load from one file).
const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-montserrat",
});

export const metadata: Metadata = {
  title: "TourCut — Hospitality & Property Films",
  description:
    "Commission cinematic Airbnb listing films. TourCut is the studio desk, powered by Pivot.",
  robots: { index: false, follow: false },
  applicationName: "TourCut",
};

export const viewport: Viewport = {
  themeColor: "#0b2540",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${montserrat.variable} h-full antialiased`}
    >
      <body className="min-h-dvh font-sans text-white">{children}</body>
    </html>
  );
}
