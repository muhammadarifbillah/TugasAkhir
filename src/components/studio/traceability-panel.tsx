"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ListChecks, Wand2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FixPatchDialog } from "@/components/studio/fix-patch-dialog";
import type { Dictionary } from "@/lib/i18n";

interface TraceRowData {
  reqId: string;
  text: string;
  nist: string;
  iso: string[];
  files: string[];
  status: string;
  requirementId: string | null;
  verified: boolean;
}

interface ScanEvidenceData {
  at: string;
  score: number | null;
  findings: number;
  stale?: boolean;
}

export type TraceStatus = "Implemented" | "Partial" | "Gap" | "Issue";

export function traceStatusText(status: string, labels: Partial<Record<TraceStatus, string>>): string {
  return labels[status as TraceStatus] ?? status;
}

interface TraceabilityLabels {
  title: string;
  empty: string;
  verified: string;
  scan: string;
  stale: string;
  findings: string;
  rescan: string;
  fixRequirement: string;
  status: Record<TraceStatus, string>;
}

function formatDate(iso: string, lang?: string): string {
  return new Date(iso).toLocaleDateString(lang);
}

const STATUS_VARIANT: Record<string, "success" | "warning" | "info" | "danger"> = {
  Implemented: "success",
  Partial: "warning",
  Gap: "info",
  Issue: "danger",
};

export function TraceabilityPanel({
  projectId,
  projectStageId,
  lang,
  labels,
  dict,
  onOpenFile,
  readOnly,
  onStageLocked,
}: {
  projectId: string;
  projectStageId: string;
  lang?: string;
  labels: TraceabilityLabels;
  dict: Dictionary;
  onOpenFile?: (file: string) => void;
  /** Completed stage: hide the fix action. */
  readOnly?: boolean;
  onStageLocked?: () => void;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<TraceRowData[]>([]);
  const [scan, setScan] = useState<ScanEvidenceData | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [justFixed, setJustFixed] = useState(false);
  const [fixTarget, setFixTarget] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/traceability`);
        if (!res.ok) return;
        const data = (await res.json()) as { rows?: TraceRowData[]; scan?: ScanEvidenceData | null };
        if (!cancelled) {
          setRows(Array.isArray(data.rows) ? data.rows : []);
          setScan(data.scan ?? null);
        }
      } catch {
        // A failed background load should not block the panel.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, reloadKey]);

  return (
    <div className="card-elevated overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-card">
      <div className="fuse-card-header flex items-center gap-1.5 px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em]">
        <ListChecks className="size-3.5 text-primary" />
        {labels.title}
      </div>

      <div className="p-4">
        {scan ? (
          <p
            className={
              scan.stale
                ? "text-[11px] text-warning"
                : "text-[11px] text-muted-foreground"
            }
          >
            {scan.stale
              ? labels.stale
              : labels.scan.replace("{date}", formatDate(scan.at, lang))}{" "}
            · {labels.findings.replace("{count}", String(scan.findings))}
          </p>
        ) : null}

        {rows.length === 0 ? (
          <p className="mt-2 rounded-md border border-dashed p-3 text-center text-[11px] text-muted-foreground">
            {labels.empty}
          </p>
        ) : (
          <div className="mt-2 flex flex-col gap-2">
            {rows.map((r) => (
              <div key={r.reqId} className="rounded-lg border p-2.5 border-[var(--border-subtle)] bg-[var(--surface-sub)]">
                <div className="mb-1 flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-semibold">{r.reqId}</span>
                  <Badge variant={STATUS_VARIANT[r.status] ?? "secondary"}>{traceStatusText(r.status, labels.status)}</Badge>
                  {r.verified && scan ? (
                    <Badge variant="success">
                      {labels.verified.replace("{date}", formatDate(scan.at, lang))}
                    </Badge>
                  ) : null}
                  <span className="ml-auto font-mono text-[11px] text-muted-foreground">{r.nist}</span>
                </div>
                <p className="text-[11px]">{r.text}</p>
                {r.iso.length > 0 && (
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{r.iso.join(", ")}</p>
                )}
                {r.files.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {r.files.map((file) => (
                      <button
                        key={file}
                        type="button"
                        onClick={() => onOpenFile?.(file)}
                        className="truncate rounded border border-border/35 bg-card px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground hover:border-primary/50 hover:text-foreground"
                      >
                        {file}
                      </button>
                    ))}
                  </div>
                )}
                {!readOnly && r.requirementId && (r.status !== "Implemented" || !r.verified) ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mt-1 h-7 px-2 text-[11px]"
                    onClick={() => {
                      if (!r.requirementId) return;
                      setJustFixed(false);
                      setFixTarget({ id: r.requirementId, title: `${r.reqId} ${r.text}` });
                    }}
                  >
                    <Wand2 className="size-3" /> {labels.fixRequirement}
                  </Button>
                ) : null}
                {r.status === "Issue" ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {scan ? `${labels.findings.replace("{count}", String(scan.findings))}. ` : ""}
                    {labels.rescan}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
      {justFixed ? (
        <p className="mt-2 text-[11px] text-success">{dict.studio.fixApplied}</p>
      ) : null}
      {fixTarget ? (
        <FixPatchDialog
          projectId={projectId}
          projectStageId={projectStageId}
          target={{ kind: "requirement", id: fixTarget.id, title: fixTarget.title }}
          dict={dict}
          onClose={() => setFixTarget(null)}
          onStageLocked={() => {
            setFixTarget(null);
            onStageLocked?.();
          }}
          onApplied={() => {
            setFixTarget(null);
            setJustFixed(true);
            setReloadKey((k) => k + 1);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
