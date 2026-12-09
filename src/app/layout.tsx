import type { Metadata, Viewport } from "next";
import { Patrick_Hand, Space_Mono } from "next/font/google";
import localFont from "next/font/local";
import ComicSfx from "@/components/ComicSfx";
import "./globals.css";

// VTKS Animal 2 by Douglas Vitkauskas (dafont) — free for personal use only.
// Used for titles and sound effects; body text stays hand-lettered for readability.
const vtks = localFont({ src: "../fonts/vtks-animal-2.ttf", variable: "--font-title", display: "swap" });
const body = Patrick_Hand({ variable: "--font-body", subsets: ["latin"], weight: "400" });
const mono = Space_Mono({ variable: "--font-spacemono", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Bathroom Codes · Minneapolis",
  description: "A community map of bathroom codes in Minneapolis. Unverified. Unmoderated. Unhinged.",
};

export const viewport: Viewport = {
  themeColor: "#2a0d45",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${vtks.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        {children}
        <ComicSfx />
      </body>
    </html>
  );
}
