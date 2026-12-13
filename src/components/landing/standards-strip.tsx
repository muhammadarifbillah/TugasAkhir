import { CountUp } from "@/components/landing/count-up";

/**
 * Dual-mode architectural telemetry dock: Double-rule Creamy Pearl / Deep Night Blue shell
 * with a Sovereign Deep Night Blue + Warm Gold telemetry panel.
 */
export function StandardsStrip({
  label,
  items,
  facts,
}: {
  label: string;
  items: string[];
  facts?: { label: string; value: number }[];
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4">
      <div className="fuse-framed-shell">
        <div className={`fuse-framed-inner grid ${facts ? "lg:grid-cols-[minmax(0,1.34fr)_minmax(0,1fr)]" : ""}`}>
          <div className="flex flex-col justify-center gap-3 bg-[#FCF9F5] px-6 py-5 text-[#112250] dark:bg-[linear-gradient(160deg,#112250_0%,#0A1533_100%)] dark:text-[#FCF9F5]">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7A5A22] dark:text-[#F0DCAD]">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0 fill-none stroke-current" strokeWidth="1.6">
                <path d="M12 2V22M2 12H22M5 5L19 19M19 5L5 19" />
              </svg>
              {label}
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {items.map((it, i) => (
                <li
                  key={it}
                  className={`whitespace-nowrap rounded-md border px-2.5 py-1 font-mono text-[11px] ${
                    i === 0
                      ? "border-[#7A5A22]/50 bg-[#112250] font-semibold text-[#E0C58E] dark:border-[#F0DCAD]/80 dark:bg-[#E0C58E] dark:text-[#0A1533]"
                      : "border-[#3B507D]/32 bg-[#EAE2D7] text-[#112250] dark:border-[#E0C58E]/42 dark:bg-[#1C3163] dark:text-[#F5F0EA]"
                  }`}
                >
                  {it}
                </li>
              ))}
            </ul>
          </div>
          {facts && (
            <ul className="grid grid-cols-2 divide-x divide-y divide-[#E0C58E]/22 border-t border-[#E0C58E]/25 bg-[#112250] text-[#F5F0EA] sm:grid-cols-4 sm:divide-y-0 lg:border-l lg:border-t-0 dark:divide-[#E0C58E]/32 dark:border-[#E0C58E] dark:bg-[linear-gradient(135deg,#3B507D_0%,#1C3163_48%,#112250_100%)] dark:text-[#FCF9F5]">
              {facts.map((f) => (
                <li key={f.label} className="flex flex-col justify-center px-4 py-5">
                  <CountUp
                    value={f.value}
                    className="font-wide text-3xl tabular-nums text-[#E0C58E] dark:text-[#F0DCAD]"
                  />
                  <span className="mt-1 block text-xs text-[#B9C3D8] dark:text-[#F5F0EA]">{f.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
