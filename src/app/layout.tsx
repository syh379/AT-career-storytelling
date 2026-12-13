import type { Metadata } from "next";
import { Caveat, Courier_Prime, DM_Sans, Lora, Newsreader, Nunito, Oswald, Playfair_Display, Space_Grotesk } from "next/font/google";
import "./globals.css";
import "./write-profile.css";
import "./buttons.css";
import "./sidebar.css";
import "./skeleton.css";
import "./editorial.css";
import ReadSource from "@/components/ReadSource";

const sans = DM_Sans({ subsets: ["latin"], variable: "--sans" });
const serif = Newsreader({ subsets: ["latin"], variable: "--serif", style: ["normal", "italic"] });
// Extra faces writers can pick in the story editor (src/lib/richdoc.ts FONTS). Loaded on demand, not preloaded.
const display = Playfair_Display({ subsets: ["latin"], variable: "--f-display", style: ["normal", "italic"], preload: false });
const book = Lora({ subsets: ["latin"], variable: "--f-book", style: ["normal", "italic"], preload: false });
const modern = Space_Grotesk({ subsets: ["latin"], variable: "--f-modern", preload: false });
const round = Nunito({ subsets: ["latin"], variable: "--f-round", style: ["normal", "italic"], preload: false });
const tall = Oswald({ subsets: ["latin"], variable: "--f-tall", preload: false });
const hand = Caveat({ subsets: ["latin"], variable: "--f-hand", preload: false });
const type = Courier_Prime({ subsets: ["latin"], variable: "--f-type", weight: ["400", "700"], style: ["normal", "italic"], preload: false });
const extra = [display, book, modern, round, tall, hand, type].map((f) => f.variable).join(" ");

export const metadata: Metadata = { title: "Perspectives", description: "Find a story for the moment you are in." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${extra}`}>
      <body>{children}<ReadSource /></body>
    </html>
  );
}
