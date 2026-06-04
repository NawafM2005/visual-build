import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tell Vercel's serverless bundler to include the reference images folder,
  // since it's read at runtime via process.cwd() and won't be auto-traced.
  outputFileTracingIncludes: {
    "/api/reference/[category]/[option]": ["./reference-images/**/*"],
    "/api/generate": ["./reference-images/**/*"],
    "/api/try": ["./reference-images/**/*"],
  },

  // LAN origin for mobile testing in dev — harmless in production.
  allowedDevOrigins: ["10.0.0.73"],

  // Allow next/image optimization on Supabase Storage signed URLs (originals,
  // generations, custom-option references) so we can drop `unoptimized` from
  // <Image> elements that point at Supabase.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/**",
      },
    ],
  },
};

export default nextConfig;
