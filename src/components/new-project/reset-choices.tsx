import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { resolveWizard, wizardDetail, type WizardOverrides } from "@/lib/wizard-model";

const RESET_SECTIONS = ["design", "ux", "needs", "security"];

/** Every choice another site type took out of steps 3 to 6, by name. Folded: there can be many. */
export function ResetChoices({ dict, before }: { dict: Dictionary; before: WizardOverrides }) {
  const rows = wizardDetail(resolveWizard(before, dict), dict)
    .filter(({ id }) => RESET_SECTIONS.includes(id))
    .flatMap((section) => section.rows)
    .filter(({ source }) => source !== "auto");
  return (
    <details id="type-reset-list" className="text-xs">
      <summary className="w-fit cursor-pointer rounded-md px-1 py-1.5 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {fmt(dict.wizard.typeResetList, { n: rows.length })}
      </summary>
      <ul tabIndex={0} aria-labelledby="type-reset" className="grid max-h-32 gap-0.5 overflow-y-auto rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        {rows.map(({ key, label, value }) => (
          <li key={key} className="wrap-anywhere">{`${label}: ${value}`}</li>
        ))}
      </ul>
    </details>
  );
}
