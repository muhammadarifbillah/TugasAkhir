import { z } from "zod";
import type { BriefAdditions } from "./analysis-seed";
import { editBrief, type EditBriefProject } from "./brief-edit";
import type { BriefFields } from "./brief-patch";
import type { Dictionary } from "./i18n";
import { defaultNeeds, parseNeeds } from "./project-needs";
import { securityProfile, type ProjectSecurity } from "./security-controls";
import { categoryForTemplate } from "./site-categories";
import { PROPOSAL_STEPS, PROPOSAL_TARGETS, briefPlaces, type AnalysisProposal, type ProposalItem } from "./stage-one-check";
import { overridesFromSaved, withOverride } from "./wizard-model";

const itemShape = { id: z.string(), step: z.enum(PROPOSAL_STEPS) };
const proposalSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string(),
  items: z.array(
    z.union([
      z.object({ ...itemShape, target: z.literal("stack"), value: z.record(z.string(), z.unknown()) }),
      z.object({ ...itemShape, target: z.enum(PROPOSAL_TARGETS).exclude(["stack"]), value: z.union([z.string(), z.array(z.string())]) }),
    ]),
  ),
});

/** The stored proposal; null when there is none or it has the format from before a suggestion named its target. */
export function readProposal(raw: unknown): AnalysisProposal | null {
  return proposalSchema.safeParse(raw).data ?? null;
}

/**
 * The accepted suggestions as an edit of the brief as it is stored now, made the way the Edit brief dialog makes it.
 * One that no longer applies, because the user decided it meanwhile, is skipped.
 */
export function acceptProposal(
  project: EditBriefProject,
  proposal: AnalysisProposal,
  accept: readonly string[],
  dict: Dictionary,
): { fields: BriefFields; additions: BriefAdditions; accepted: string[]; skipped: string[] } {
  const { needs, security, offered, take } = briefPlaces(project);
  const category = categoryForTemplate(project.template)?.id ?? null;
  const saved = overridesFromSaved(project, [dict]);
  let chosen = saved;
  const additions: BriefAdditions = { requirements: [], data: [] };
  const roles: string[] = [];
  const customRoles: string[] = [];
  const data: string[] = [...(security?.data ?? [])];
  let stack: Record<string, unknown> | undefined;

  const apply = ({ target, value }: ProposalItem): boolean => {
    if (target === "stack") {
      if (!take(target)) return false;
      stack = { ...(value as Record<string, unknown>), mode: "custom" };
      chosen = withOverride(chosen, "needs.stack", stack);
      return true;
    }
    const texts = [value as string | string[]].flat().filter((text) => take(target, text));
    for (const text of texts) {
      if (target === "requirements" || target === "data") additions[target].push(text);
      else if (target === "dataTags") data.push(text);
      else if (target === "roles") (offered.includes(text) ? roles : customRoles).push(text);
      else chosen = withOverride(chosen, target, text);
    }
    return texts.length > 0;
  };
  const accepted = proposal.items.filter((item) => accept.includes(item.id) && apply(item)).map((item) => item.id);

  if (data.length > (security?.data.length ?? 0)) chosen = withOverride(chosen, "security.data", data);
  if (roles.length + customRoles.length > 0) {
    // Without stored needs the controls were chosen for the suggested roles, so those still count for them.
    chosen = withOverride(chosen, "needs.roles", [...(needs ?? defaultNeeds(category, project.features)).roles, ...roles]);
    chosen = withOverride(chosen, "needs.customRoles", [...(needs?.customRoles ?? []), ...customRoles]);
  }
  const { body } = editBrief(project, saved, chosen, dict);
  const nextSecurity = body.security as ProjectSecurity | undefined;
  const fields: BriefFields = { idea: body.idea, needs: body.needs, security: nextSecurity };
  if (needs === null) {
    // Only what was accepted: the suggestions the dialog would save beside it were never chosen.
    const first = stack || roles.length + customRoles.length > 0 ? parseNeeds({ roles, customRoles, stack: stack ?? { mode: "ai" } }) : null;
    fields.needs = first ?? undefined;
    if (first && nextSecurity) {
      // The server refuses an accepted risk that none of the stored choices requires.
      const profile = securityProfile({ category, features: project.features, roles: first.roles, integrations: first.integrations, security: nextSecurity });
      const required = new Set(profile.controls.filter((c) => c.status === "required").map((c) => c.id));
      fields.security = { ...nextSecurity, waived: nextSecurity.waived.filter((id) => required.has(id)) };
    }
  }
  return { fields, additions, accepted, skipped: [...new Set(accept)].filter((id) => !accepted.includes(id)) };
}
