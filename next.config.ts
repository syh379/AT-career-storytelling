import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // NEXT_DIST_DIR lets a production build run next to `npm run dev` without overwriting its .next folder
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // keep the dev-only Next.js badge clear of the account button at the foot of the sidebar
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;
