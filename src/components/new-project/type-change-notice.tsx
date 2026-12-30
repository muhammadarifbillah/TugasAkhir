import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import { fieldValue, unusualText } from "@/lib/wizard-detail";
import { adjustmentText, type ResolvedWizard } from "@/lib/wizard-model";
import type { TypeChange } from "@/lib/wizard-type";

/** What another site type, or taking it back, took from the choices, with the way back. Always mounted, so that it is announced. */
export function TypeChangeNotice({
  dict,
  closeLabel,
  resolved,
  change,
  undone,
  onUndo,
  onDismiss,
}: {
  dict: Dictionary;
  closeLabel: string;
  resolved: ResolvedWizard;
  change: TypeChange | null;
  /** The change was just taken back. */
  undone: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  const w = dict.wizard;
  const { dropped = [], kept = [], count = 0, rolesCleared = null, securityCleared = false, isBack = false, featuresCleared } = change ?? {};
  const [first, rolesText, securityText] =
    featuresCleared !== undefined ? [`${fmt(w.choice.cleared, { group: w.summaryType })}.`, w.typeReleasedRoles, w.typeReleasedSecurity]
    : isBack ? [w.typeBack, w.typeRolesEmpty, w.typeSecurityEmpty]
    : [w.typeReset, w.typeRolesCleared, w.typeSecurityCleared];
  const roles = rolesCleared?.map((role) => fieldValue(dict, resolved.category, "needs.roles", role)).join(", ");
  const text = change
    ? [
        first,
        featuresCleared && w.typeReleasedFeatures,
        count > 0 && fmt(w.typeDropped, { n: count }),
        kept.length > 0 && `${unusualText(dict, resolved, kept)}.`,
        roles && fmt(rolesText, { names: roles }),
        securityCleared && securityText,
      ].filter(Boolean).join(" ")
    : undone
      ? (resolved.template ? w.typeRestored : w.typeRestoredNone)
      : "";
  return (
    <div className={change ? "grid gap-1 rounded-lg border border-[var(--accent-ring)] bg-[var(--accent-soft)] py-1 pl-3 pr-1 text-xs" : "sr-only"}>
      <div className="flex items-center gap-2">
        <p id="type-reset" role="status" className="min-w-0 flex-1 leading-snug">{text}</p>
        {change && (
          <>
            <Button type="button" id="type-reset-undo" variant="outline" size="sm" onClick={onUndo}>
              {w.typeResetUndo}
            </Button>
            <Button type="button" id="type-reset-dismiss" variant="ghost" size="sm" className="px-2" aria-label={`${closeLabel}: ${first}`} onClick={onDismiss}>
              <X className="size-4" aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
      {dropped.length > 0 && (
        // Folded: there can be many, and on a phone the notice stays in view.
        <details id="type-reset-list">
          <summary className="w-fit cursor-pointer rounded-md py-1.5 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {fmt(w.typeResetList, { n: count })}
          </summary>
          <ul tabIndex={0} aria-labelledby="type-reset" className="grid max-h-32 gap-0.5 overflow-y-auto rounded-md pb-1 pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            {dropped.map((a) => (
              <li key={a.path} className="leading-relaxed wrap-anywhere">{adjustmentText(a, resolved, dict)}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
