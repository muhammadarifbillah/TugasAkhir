import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FUSE: AI code ships only with a witness",
    short_name: "FUSE",
    description:
      "An AI website studio with five server-enforced stages. Every stage is mapped to ISO/IEC 27001:2022, with NIST SP 800-218 as a supplement.",
    start_url: "/en",
    display: "standalone",
    background_color: "#070709",
    theme_color: "#070709",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/brand/fuse-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/fuse-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
