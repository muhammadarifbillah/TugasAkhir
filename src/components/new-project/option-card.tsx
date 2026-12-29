import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { releasable } from "./double-press";

export type ChoiceBadge = "required" | "optional" | "recommended" | "auto";

const BADGE_COPY = { required: "required", optional: "optional", recommended: "recommended", auto: "automatic" } as const;

export function ChoiceBadgeTag({ dict, badge, id }: { dict: Dictionary; badge: ChoiceBadge; id?: string }): ReactNode {
  return (
    <span
      id={id}
      className={cn(
        "rounded-full border px-1.5 text-[10.5px] font-medium",
        badge === "required" || badge === "recommended"
          ? "border-[var(--accent-ring)] text-foreground"
          : "border-[var(--border-subtle)] text-muted-foreground",
      )}
    >
      {dict.wizard.choice[BADGE_COPY[badge]]}
    </span>
  );
}

/** One option as a card: a native radio or checkbox with its text and drawing in the label, and the info button beside it. */
export function ChoiceCard({
  dict,
  id,
  name,
  type,
  value,
  checked,
  disabled,
  required,
  label,
  description,
  badge,
  reason,
  note,
  disabledReason,
  preview,
  info,
  compact,
  clamp,
  onChange,
  onRelease,
  className,
}: {
  dict: Dictionary;
  /** Unique on the page; the ids of the texts derive from it. */
  id: string;
  name: string;
  type: "radio" | "checkbox";
  value?: string;
  checked: boolean;
  disabled?: boolean;
  /** The group needs an answer; only a radio passes this on to the browser. */
  required?: boolean;
  label: string;
  description?: string;
  badge?: ChoiceBadge;
  /** Why the option is suggested or was filled in. */
  reason?: string;
  /** What speaks against the option, which can be picked all the same. */
  note?: string;
  /** Why the option cannot be picked; shown only while disabled. */
  disabledReason?: string;
  /** Decorative: an OptionPreview. */
  preview?: ReactNode;
  /** An InfoButton; it sits outside the label so that opening it never changes the choice. */
  info?: ReactNode;
  /** In a narrow container two cards share a row: the input and info button get their own line, the text the full width. */
  compact?: boolean;
  /** In a narrow container the description stops after two lines; its explanation must carry the full text. */
  clamp?: boolean;
  onChange: (checked: boolean) => void;
  /** After a double click on the card while it was chosen. Without it each click counts, as natively. */
  onRelease?: (() => void) | false;
  className?: string;
}): ReactNode {
  // On a checkbox the browser would demand this very box, while a required group only needs one of them.
  const mustPick = (type === "radio" && required) || undefined;
  const blocked = disabled ? disabledReason : undefined;
  const describedBy = [badge && `${id}-badge`, description && `${id}-desc`, reason && `${id}-reason`, note && `${id}-note`, blocked && `${id}-blocked`].filter(Boolean).join(" ");
  return (
    <div
      data-choice-card
      data-state={checked ? "checked" : "unchecked"}
      className={cn(
        "group/choice relative min-w-0 rounded-xl border transition-[border-color,background-color] duration-150 motion-reduce:transition-none",
        checked
          ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)]"
          : cn("border-[var(--border-subtle)] bg-[var(--surface-inset)]", !disabled && "hover:border-[var(--border-strong)] hover:bg-secondary/65"),
        className,
      )}
    >
      <label
        htmlFor={id}
        {...releasable(checked, onRelease)}
        className={cn(
          "flex h-full min-h-11 touch-manipulation flex-col gap-2.5 rounded-xl p-3 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring",
          compact && "@max-sm:gap-2 @max-sm:p-2",
          disabled ? "cursor-not-allowed" : "cursor-pointer",
        )}
      >
        <span className={cn("flex items-start gap-2.5", info && "pr-8", compact && "@max-sm:flex-col @max-sm:gap-1 @max-sm:pr-0")}>
          <input
            id={id}
            name={name}
            type={type}
            value={value}
            checked={checked}
            disabled={disabled}
            required={mustPick}
            aria-required={mustPick}
            aria-labelledby={`${id}-label`}
            aria-describedby={describedBy || undefined}
            onChange={(e) => onChange(e.target.checked)}
            // As tall as the info button across from it.
            className={cn("mt-0.5 size-4 shrink-0 accent-primary focus-visible:outline-none", compact && "@max-sm:my-2")}
          />
          <span className={cn("grid min-w-0 gap-0.5", compact && "@max-sm:w-full @max-sm:break-words")}>
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span id={`${id}-label`} className="text-[13px] font-semibold leading-snug text-foreground">{label}</span>
              {badge && <ChoiceBadgeTag dict={dict} badge={badge} id={`${id}-badge`} />}
            </span>
            {description && (
              <span id={`${id}-desc`} className={cn("text-[11.5px] leading-relaxed text-muted-foreground", clamp && "@max-sm:line-clamp-2")}>{description}</span>
            )}
            {reason && <span id={`${id}-reason`} className="text-[11px] leading-snug text-[var(--accent-ink)]">{reason}</span>}
            {note && (
              <span id={`${id}-note`} className="flex items-start gap-1 text-[11px] leading-snug text-info">
                <CircleAlert className="mt-px size-3 shrink-0" aria-hidden="true" />
                <span className="min-w-0">{note}</span>
              </span>
            )}
            {blocked && <span id={`${id}-blocked`} className="text-[11.5px] font-medium leading-snug text-foreground">{blocked}</span>}
          </span>
        </span>
        {preview && <span className={cn("mt-auto block", disabled && "opacity-50")}>{preview}</span>}
      </label>
      {info && <span className="absolute right-2 top-2">{info}</span>}
    </div>
  );
}
