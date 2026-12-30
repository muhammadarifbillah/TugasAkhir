import { Zap } from "lucide-react";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { optionCopy, ownEntry, type OptionGroup } from "@/lib/wizard-options";

const SHOWN = 3;

/** What the chosen options change in the project, in plain words under their cards. */
export function ChoiceEffects({ dict, group, values }: { dict: Dictionary; group: OptionGroup; values: readonly string[] }) {
  const { choice } = dict.wizard;
  const effects = values.flatMap((value) => {
    const text = ownEntry(ownEntry(choice.optionImpact, group), value) as string | undefined;
    return text ? [{ value, name: optionCopy(dict, group, value).name, text }] : [];
  });
  if (effects.length === 0) return null;
  const line = ({ value, name, text }: (typeof effects)[number]) => (
    <li key={value} className="leading-relaxed">
      {values.length > 1 && <span className="font-medium">{name}: </span>}
      {text}
    </li>
  );
  return (
    <div data-effects={group} className="grid gap-1 rounded-lg border-l-2 border-[var(--accent-mid)] bg-[var(--surface-sub)] px-3 py-2 text-xs text-foreground">
      <p className="flex items-center gap-1.5 font-semibold">
        <Zap className="size-3.5 text-[var(--accent-mid)]" aria-hidden="true" /> {choice.effectTitle}
      </p>
      <ul className="grid gap-1">{effects.slice(0, SHOWN).map(line)}</ul>
      {effects.length > SHOWN && (
        <details>
          <summary className="w-fit cursor-pointer rounded-md py-1 font-medium text-[var(--accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {fmt(choice.effectMore, { n: effects.length - SHOWN })}
          </summary>
          <ul className="grid gap-1">{effects.slice(SHOWN).map(line)}</ul>
        </details>
      )}
    </div>
  );
}
