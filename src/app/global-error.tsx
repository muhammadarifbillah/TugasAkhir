"use client";

import {
  FUSE_LENS_BOTTOM,
  FUSE_LENS_CORE,
  FUSE_LENS_LEFT,
  FUSE_LENS_RIGHT,
  FUSE_LENS_TOP,
} from "@/components/brand/fuse-geometry";

/** Last-resort boundary: renders when the root layout itself throws. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <head>
        <style>{`
          :root {
            --ge-bg: #070709;
            --ge-card: #16151a;
            --ge-border: rgba(42, 198, 106, 0.28);
            --ge-ink: #F4F7F5;
            --ge-muted: #A3B0A8;
            --ge-btn-bg: #02D564;
            --ge-btn-ink: #040406;
            --ge-accent: #02D564;
          }
          @media (prefers-color-scheme: light) {
            :root {
              --ge-bg: #EFF5F1;
              --ge-card: #FCFEFD;
              --ge-border: rgba(101, 119, 110, 0.28);
              --ge-ink: #0B140F;
              --ge-muted: #45554C;
              --ge-btn-bg: #047842;
              --ge-btn-ink: #FCFEFD;
              --ge-accent: #047842;
            }
          }
          .ge-body {
            margin: 0;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            box-sizing: border-box;
            font-family: system-ui, -apple-system, sans-serif;
            background: var(--ge-bg);
            color: var(--ge-ink);
          }
          .ge-card {
            position: relative;
            width: 100%;
            max-width: 28rem;
            overflow: hidden;
            border-radius: 24px;
            border: 1px solid var(--ge-border);
            background: var(--ge-card);
            padding: 36px 28px;
            text-align: center;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 12px;
            box-shadow: 0 24px 48px -28px rgba(7, 7, 9, 0.45);
          }
          .ge-ramp {
            position: absolute;
            inset: 0 0 auto 0;
            height: 2px;
            background: linear-gradient(90deg, #16151a, #047842 45%, #02D564 85%, #8DE0B4);
          }
          .ge-btn {
            margin-top: 8px;
            padding: 10px 20px;
            border-radius: 10px;
            border: 1px solid transparent;
            background: var(--ge-btn-bg);
            color: var(--ge-btn-ink);
            font-size: 0.875rem;
            font-weight: 600;
            cursor: pointer;
          }
          .ge-btn:focus-visible {
            outline: 2px solid var(--ge-btn-bg);
            outline-offset: 2px;
          }
        `}</style>
      </head>
      <body className="ge-body">
        <main className="ge-card">
          <div className="ge-ramp" aria-hidden="true" />
          <svg width="44" height="44" viewBox="0 0 100 100" fill="none" aria-hidden="true">
            <path d={FUSE_LENS_TOP} fill="var(--ge-ink)" />
            <path d={FUSE_LENS_BOTTOM} fill="var(--ge-ink)" />
            <path d={FUSE_LENS_LEFT} fill="var(--ge-ink)" />
            <path d={FUSE_LENS_RIGHT} fill="var(--ge-ink)" />
            <path d={FUSE_LENS_CORE} fill="var(--ge-accent)" />
          </svg>
          <h1 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600 }}>Something went wrong</h1>
          <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.5, color: "var(--ge-muted)", maxWidth: "24rem" }}>
            {process.env.NODE_ENV === "development" && error.message ? error.message : "An unexpected error occurred."}
            {error.digest ? ` (ref: ${error.digest})` : ""}
          </p>
          <button type="button" onClick={() => reset()} className="ge-btn">
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
