import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fraunces",
});

const outfit = Outfit({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: "TourCut — Hospitality & Property Films",
  description:
    "Commission cinematic Airbnb listing films. TourCut is the studio desk, powered by Pivot.",
  robots: { index: false, follow: false },
  applicationName: "TourCut",
};

export const viewport: Viewport = {
  themeColor: "#120e0b",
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
      className={`${fraunces.variable} ${outfit.variable} h-full antialiased`}
    >
      <body className="min-h-dvh font-sans text-alabaster">{children}</body>
    </html>
  );
}
