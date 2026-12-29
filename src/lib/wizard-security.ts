/** Step 6 of the resolver: login, data and rules, and the controls that follow from them. */
import { protectedProfile, uneditedProfile, type AuthId, type ProjectSecurity, type SecurityProfile } from "./security-controls";
import type { SecurityOverrides, WizardDefaults } from "./wizard-model";
import type { OptionContext, ReasonCode } from "./wizard-options";
import { pickMany, pickOne, type Keep, type Trail } from "./wizard-resolve";

function resolveAuth(trail: Trail, ctx: OptionContext, chosen: AuthId[] | undefined, keep: Keep): AuthId[] {
  const auth = pickMany(trail, ctx, "security.auth", "auth", chosen, keep);
  if (auth.length < 2 || !auth.includes("none") || auth.join() === keep.auth?.join()) return auth;
  return trail.adjusted("security.auth", auth, auth.filter((a) => a !== "none"), "sensitiveData");
}

/** Without an override a control is on when required or recommended; a required one goes off only by accepting its risk. */
function resolveControls(
  trail: Trail,
  profile: SecurityProfile,
  chosen: Record<string, boolean | "waived"> = {},
  reason: ReasonCode,
  { controlsOff: keepOff = [], controlsOn: keepOn = [], waived: keepWaived = [] }: Keep = {},
): Required<Pick<ProjectSecurity, "controls" | "waived" | "off">> {
  const controls: string[] = [];
  const waived: string[] = [];
  let overridden = false;
  for (const { id, status } of profile.controls) {
    const choice = chosen[id];
    if (choice !== undefined) overridden = true;
    if (choice === "waived" && (status === "required" || keepWaived.includes(id))) waived.push(id);
    else if (choice === false ? status === "required" && !keepOff.includes(id) : choice === true || status !== "optional") controls.push(id);
  }
  controls.push(...keepOn.filter((id) => chosen[id] === true && !controls.includes(id)));
  waived.push(...keepWaived.filter((id) => chosen[id] === "waived" && !waived.includes(id)));
  // A control that was off and left the profile is still off, so it loses nothing.
  const dropped = Object.entries(chosen).filter(([id, choice]) =>
    choice === "waived" ? !waived.includes(id) : choice !== controls.includes(id),
  );
  for (const [id, choice] of dropped) {
    const from = choice === "waived" ? "waived" : choice ? "active" : "inactive";
    trail.adjusted(`security.controls.${id}`, from, controls.includes(id) ? "active" : "inactive", reason);
  }
  trail.meta["security.controls"] = dropped.length > 0 ? { source: "adjusted", reason } : overridden ? { source: "user" } : { source: "auto", reason };
  trail.meta["security.waived"] = waived.length > 0 ? { source: "user" } : { source: "auto" };
  // Also what nothing calls for at the moment, or it would come on by itself once something does again.
  const required = profile.controls.filter((c) => c.status === "required").map((c) => c.id);
  const off = Object.keys(chosen).filter((id) => chosen[id] === false && !controls.includes(id) && !required.includes(id));
  trail.meta["security.off"] = off.length > 0 ? { source: "user" } : { source: "auto" };
  return { controls, waived, off };
}

export function resolveSecurity(
  trail: Trail,
  site: OptionContext,
  o: SecurityOverrides = {},
  keep: Keep = {},
  asStored?: WizardDefaults["asStored"],
): { security: ProjectSecurity; profile: SecurityProfile } {
  // First, as the locks of the login and the regulations and all other suggestions go by them.
  const data = pickMany(trail, site, "security.data", "data", o.data, keep);
  const ctx: OptionContext = { ...site, data };
  const base = {
    level: pickOne(trail, ctx, "security.level", "securityLevel", o.level, keep),
    data,
    auth: resolveAuth(trail, ctx, o.auth, keep),
    regulations: pickMany(trail, ctx, "security.regulations", "regulations", o.regulations, keep),
    ops: pickMany(trail, ctx, "security.ops", "ops", o.ops, keep),
    retention: pickOne(trail, ctx, "security.retention", "retention", o.retention, keep),
  };
  const choices = { ...ctx, security: base };
  const profile = asStored ? uneditedProfile(choices, asStored) : protectedProfile(choices);
  const { off, ...controls } = resolveControls(trail, profile, o.controls, ctx.category ? "features" : "safeDefault", keep);
  return { security: { ...base, ...controls, ...(asStored ? {} : { off }), aiNotes: [...(o.aiNotes ?? [])] }, profile };
}
