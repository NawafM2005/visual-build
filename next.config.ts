import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the LAN IP your phone uses to hit the dev server. Next.js 16 blocks
  // cross-origin /_next/* requests by default, which prevents JS hydration on
  // mobile devices accessing localhost over the network. Add more entries if
  // your machine's LAN IP changes.
  allowedDevOrigins: ["10.0.0.73"],
};

export default nextConfig;
