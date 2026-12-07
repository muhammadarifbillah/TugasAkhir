import type { NextConfig } from "next";

/**
 * Static security headers. The Content-Security-Policy is NOT here: it carries a
 * per-request script nonce and is emitted by `src/proxy.ts` (middleware), which
 * also lets Next.js stamp its inline bootstrap scripts with that nonce.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // A second dev server (e.g. the admin console on another port) must not share
  // the build directory of the first one.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // `npm run typecheck` (tsc --noEmit) is the authoritative type gate and runs
  // before builds; Next's in-build worker duplicates it.
  typescript: { ignoreBuildErrors: true },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
