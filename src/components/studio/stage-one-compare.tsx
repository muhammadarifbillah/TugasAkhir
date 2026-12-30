import { ChevronDown } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";

/** What the brief is for and what Stage 1 is for, side by side; folded once the brief is used. */
export function StageOneCompare({ dict, folded }: { dict: Dictionary; folded: boolean }) {
  const c = dict.studio.compare;
  const cell = "border-t border-[var(--border-subtle)] px-3 py-2 text-start align-top";
  const table = (
    <div className="@container">
      <table className="hidden w-full table-fixed border-collapse text-xs leading-relaxed @lg:table">
        <thead className="text-foreground">
          <tr>
            <td className="w-1/4 px-3 py-2" />
            <th scope="col" className="px-3 py-2 text-start font-semibold">{c.brief}</th>
            <th scope="col" className="px-3 py-2 text-start font-semibold">{c.stage}</th>
          </tr>
        </thead>
        <tbody>
          {c.rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className={`${cell} font-medium text-muted-foreground`}>{row.label}</th>
              <td className={`${cell} text-foreground`}>{row.brief}</td>
              <td className={`${cell} text-foreground`}>{row.stage}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* Three columns do not fit here. */}
      <ul className="grid gap-3 text-xs leading-relaxed @lg:hidden">
        {c.rows.map((row) => (
          <li key={row.label} className="grid gap-1 border-t border-[var(--border-subtle)] pt-3 first:border-0 first:pt-0">
            <span className="font-medium text-muted-foreground">{row.label}</span>
            <span className="text-foreground"><strong className="font-semibold">{c.brief}:</strong> {row.brief}</span>
            <span className="text-foreground"><strong className="font-semibold">{c.stage}:</strong> {row.stage}</span>
          </li>
        ))}
      </ul>
    </div>
  );
  if (!folded)
    return (
      <div className="grid gap-2 border-t border-[var(--border-subtle)] p-4">
        <h4 className="text-xs font-semibold text-foreground">{c.title}</h4>
        {table}
      </div>
    );
  return (
    <details className="group/compare border-t border-[var(--border-subtle)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-xs font-medium text-foreground hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        {c.title}
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open/compare:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <div className="px-4 pb-4">{table}</div>
    </details>
  );
}
