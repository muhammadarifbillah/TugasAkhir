"use client";

import dynamic from "next/dynamic";

/** Three.js stays out of the landing's first bundle; it loads when the sandbox's 3D tab is opened. */
export const LazySecurityScanner3D = dynamic(
  () => import("./lorong/scanner-3d").then((m) => m.SecurityScanner3D),
  { ssr: false },
);
