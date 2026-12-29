import type { Dictionary } from "./i18n";
import type { ProposalItem } from "./stage-one-check";
import { fieldLabel } from "./wizard-detail";
import { optionCopy } from "./wizard-options";

/** What a suggested change says, in the words of the interface. */
export function proposalText({ target, value }: ProposalItem, dict: Dictionary): string {
  if (typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value).map(([field, v]) => `${fieldLabel(dict, `needs.stack.${field}`)}: ${v}`).join(" · ");
  }
  const name = (text: string) =>
    target === "roles" ? optionCopy(dict, "roles", text).name : target === "dataTags" ? optionCopy(dict, "data", text).name : text;
  const text = [value].flat().map(name).join(", ");
  return target.startsWith("idea.") ? `${fieldLabel(dict, target)}: ${text}` : text;
}
