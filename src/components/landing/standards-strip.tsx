import { CountUp } from "@/components/landing/count-up";

/**
 * Dual-mode architectural telemetry dock: Museum Porcelain & Limestone in Light Mode,
 * Machined Obsidian & Graphite in Dark Mode, accented with precision horology corner ticks.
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
      <div
        className={`fuse-instrument grid overflow-hidden rounded-[1.5rem] border border-[#3B507D]/28 shadow-[var(--fuse-shadow-soft)] dark:border-[#67779B]/26 ${
          facts ? "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : ""
        }`}
      >
        <div className="relative flex flex-col justify-center gap-3 bg-[#FCF9F5] px-6 py-6 text-[#112250] dark:bg-[#112250] dark:text-[#F5F0EA]">
          <div
            className="absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,#112250,#3B507D,#E0C58E)] dark:bg-[linear-gradient(90deg,#E0C58E,#3B507D,transparent)]"
            aria-hidden="true"
          />
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#3B507D] dark:text-[#B9C3D8]">{label}</p>
          <ul className="flex flex-wrap gap-2">
            {items.map((it, i) => (
              <li
                key={it}
                className={`rounded-lg border px-3.5 py-1.5 font-mono text-xs ${
                  i === 0
                    ? "border-[#E0C58E]/60 bg-[#112250] font-semibold text-[#E0C58E] dark:border-[#E0C58E]/55 dark:bg-[#1C3163] dark:text-[#F0DCAD]"
                    : "border-[#3B507D]/30 bg-[#F5F0EA] text-[#112250] dark:border-[#67779B]/32 dark:bg-[#1C3163] dark:text-[#F5F0EA]"
                }`}
              >
                {it}
              </li>
            ))}
          </ul>
        </div>
        {facts && (
          <ul className="grid grid-cols-2 divide-x divide-y divide-[#3B507D]/18 border-t border-[#3B507D]/20 bg-[#EAE2D7]/80 text-[#112250] sm:grid-cols-4 sm:divide-y-0 lg:border-l lg:border-t-0 dark:divide-[#67779B]/28 dark:border-[#E0C58E]/24 dark:bg-[#0A1533] dark:text-[#F5F0EA]">
            {facts.map((f) => (
              <li key={f.label} className="flex flex-col justify-center px-5 py-5">
                <CountUp
                  value={f.value}
                  className="font-wide text-3xl tabular-nums text-[#112250] dark:text-[#F0DCAD]"
                />
                <span className="mt-1 block text-xs text-[#3B507D] dark:text-[#B9C3D8]">{f.label}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
