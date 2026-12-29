import { z } from "zod";
import type { BriefAdditions } from "./analysis-seed";
import { editBrief, type EditBriefProject } from "./brief-edit";
import type { BriefFields } from "./brief-patch";
import type { Dictionary } from "./i18n";
import { defaultNeeds, parseNeeds, type ProjectNeeds } from "./project-needs";
import { protectedProfile, type ProjectSecurity } from "./security-controls";
import { categoryForTemplate } from "./site-categories";
import { PROPOSAL_STEPS, PROPOSAL_TARGETS, briefPlaces, type AnalysisProposal, type ProposalItem } from "./stage-one-check";
import { overridesFromSaved, withOverride } from "./wizard-model";

const itemShape = { id: z.string(), step: z.enum(PROPOSAL_STEPS), repeats: z.number().optional() };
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
 * The accepted suggestions as an edit of the brief as it is stored now, made the way the Edit brief dialog makes it, except
 * that it only adds: every control stays on, also one the rules no longer list. One that no longer applies, because the user
 * decided it meanwhile, is skipped. `releasedRisks` are controls whose accepted risk could not be stored again, because
 * nothing requires them any more: they stay off without one.
 */
export function acceptProposal(
  project: EditBriefProject,
  proposal: AnalysisProposal,
  accept: readonly string[],
  dict: Dictionary,
): { fields: BriefFields; additions: BriefAdditions; accepted: string[]; skipped: string[]; releasedRisks: string[] } {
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
  let nextNeeds = body.needs as ProjectNeeds | undefined;
  if (needs === null) {
    // Only what was accepted: the suggestions the dialog would save beside it were never chosen.
    const first = stack || roles.length + customRoles.length > 0;
    nextNeeds = (first && parseNeeds({ roles, customRoles, stack: stack ?? { mode: "ai" } })) || undefined;
  }

  // A new role can rule "No login" out; how people log in then stays the user's to choose, in the Edit brief dialog.
  let nextSecurity = body.security && security ? { ...(body.security as ProjectSecurity), auth: security.auth } : undefined;
  let releasedRisks: string[] = [];
  if (security && nextSecurity) {
    const controls = [...new Set([...nextSecurity.controls, ...security.controls])].filter((id) => !security.waived.includes(id));
    if (controls.length > security.controls.length || data.length > security.data.length) {
      const now = nextNeeds ?? needs;
      const profile = protectedProfile({ category, features: project.features, ...(now ? { roles: now.roles, integrations: now.integrations } : {}), security: nextSecurity });
      const required = new Set(profile.controls.filter((c) => c.status === "required").map((c) => c.id));
      // The server stores an accepted risk only for a control that is required.
      releasedRisks = security.waived.filter((id) => !required.has(id));
      nextSecurity = { ...nextSecurity, controls, waived: security.waived.filter((id) => required.has(id)) };
    } else {
      // The dialog would only have taken controls away.
      nextSecurity = undefined;
    }
  }
  return {
    fields: { idea: body.idea, needs: nextNeeds, security: nextSecurity },
    additions,
    accepted,
    skipped: [...new Set(accept)].filter((id) => !accepted.includes(id)),
    releasedRisks,
  };
}
