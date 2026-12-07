"use client";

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
            --ge-bg: #0A1533;
            --ge-card: #112250;
            --ge-border: rgba(224, 197, 142, 0.28);
            --ge-ink: #F5F0EA;
            --ge-muted: #B9C3D8;
            --ge-btn-bg: #E0C58E;
            --ge-btn-ink: #0A1533;
            --ge-prism-nw: #F0DCAD;
            --ge-prism-mid: #E0C58E;
            --ge-prism-se: #3B507D;
            --ge-core: #0A1533;
          }
          @media (prefers-color-scheme: light) {
            :root {
              --ge-bg: #F5F0EA;
              --ge-card: #FCF9F5;
              --ge-border: rgba(103, 119, 155, 0.24);
              --ge-ink: #0A1533;
              --ge-muted: #3B507D;
              --ge-btn-bg: #112250;
              --ge-btn-ink: #FCF9F5;
              --ge-prism-nw: #E0C58E;
              --ge-prism-mid: #3B507D;
              --ge-prism-se: #0A1533;
              --ge-core: #FCF9F5;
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
            box-shadow: 0 24px 48px -28px rgba(10, 21, 51, 0.45);
          }
          .ge-ramp {
            position: absolute;
            inset: 0 0 auto 0;
            height: 2px;
            background: linear-gradient(90deg, #112250, #3B507D 45%, #E0C58E 80%, #F0DCAD);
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
          <svg width="36" height="36" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M16 2 L24 10 L16 14 L8 10 Z" fill="var(--ge-prism-nw)" />
            <path d="M24 10 L30 16 L24 22 L16 14 Z" fill="var(--ge-prism-mid)" />
            <path d="M16 18 L24 22 L16 30 L8 22 Z" fill="var(--ge-prism-se)" />
            <path d="M8 10 L16 14 L8 22 L2 16 Z" fill="var(--ge-prism-mid)" />
            <circle cx="16" cy="16" r="3" fill="var(--ge-core)" />
          </svg>
          <h1 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600 }}>Something went wrong</h1>
          <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.5, color: "var(--ge-muted)", maxWidth: "24rem" }}>
            {error.message || "An unexpected error occurred."}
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
