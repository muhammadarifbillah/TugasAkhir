import { Badge } from "@/components/ui/badge";
import type { Dictionary } from "@/lib/i18n";
import { roleLabel, roleVariant, severityLabel } from "@/lib/admin-labels";
import { severityVariant } from "@/lib/severity";

/** Same status wording the dashboard uses, so admin and user pages agree. */
export function ProjectStatusBadge({ status, dict }: { status: string; dict: Dictionary }) {
  const map = {
    draft: { label: dict.dashboard.statusDraft, variant: "muted" },
    in_progress: { label: dict.dashboard.statusInProgress, variant: "info" },
    completed: { label: dict.dashboard.statusCompleted, variant: "success" },
    in_revision: { label: dict.dashboard.statusInRevision, variant: "warning" },
  } as const;
  const entry = map[status as keyof typeof map];
  return (
    <Badge variant={entry?.variant ?? "outline"}>
      <span className="admin-badge-dot" aria-hidden="true" />
      {entry?.label ?? status}
    </Badge>
  );
}

export function SeverityBadge({ severity, dict }: { severity: string; dict: Dictionary }) {
  return (
    <Badge variant={severityVariant(severity)}>
      <span className="admin-badge-dot" aria-hidden="true" />
      {severityLabel(severity, dict)}
    </Badge>
  );
}

export function RoleBadge({ role, dict }: { role: string; dict: Dictionary }) {
  return <Badge variant={roleVariant(role)}>{roleLabel(role, dict)}</Badge>;
}
