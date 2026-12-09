import type { Metadata, Viewport } from "next";
import { Bangers, Comic_Neue, Luckiest_Guy, Space_Mono } from "next/font/google";
import ComicSfx from "@/components/ComicSfx";
import "./globals.css";

const display = Luckiest_Guy({ variable: "--font-luckiest", subsets: ["latin"], weight: "400" });
const sfx = Bangers({ variable: "--font-bangers", subsets: ["latin"], weight: "400" });
const body = Comic_Neue({ variable: "--font-comic", subsets: ["latin"], weight: ["400", "700"] });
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
      className={`${display.variable} ${sfx.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        {children}
        <ComicSfx />
      </body>
    </html>
  );
}
