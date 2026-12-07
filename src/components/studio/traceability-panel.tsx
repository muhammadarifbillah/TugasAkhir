"use client";

import { useEffect, useState } from "react";
import { ListChecks } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface TraceRowData {
  reqId: string;
  text: string;
  nist: string;
  iso: string[];
  files: string[];
  status: string;
  verifiedAt?: string | null;
}

interface ScanEvidenceData {
  at: string;
  score: number | null;
  findings: number;
  stale?: boolean;
}

interface TraceabilityLabels {
  title: string;
  empty: string;
  verified: string;
  scan: string;
  stale: string;
  findings: string;
  rescan: string;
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
  lang,
  labels,
  onOpenFile,
}: {
  projectId: string;
  lang?: string;
  labels: TraceabilityLabels;
  onOpenFile?: (file: string) => void;
}) {
  const [rows, setRows] = useState<TraceRowData[]>([]);
  const [scan, setScan] = useState<ScanEvidenceData | null>(null);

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
  }, [projectId]);

  return (
    <div className="rounded-xl border border-border/25 bg-card p-4">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-medium">
        <ListChecks className="size-3.5 text-primary" />
        {labels.title}
      </div>

      {scan ? (
        <p
          className={
            scan.stale
              ? "mt-1 text-[11px] text-warning"
              : "mt-1 text-[11px] text-muted-foreground"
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
            <div key={r.reqId} className="rounded-lg border border-border/25 bg-muted/20 p-2.5">
              <div className="mb-1 flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold">{r.reqId}</span>
                <Badge variant={STATUS_VARIANT[r.status] ?? "secondary"}>{r.status}</Badge>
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
              {r.status === "Implemented" && r.verifiedAt ? (
                <p className="mt-1 text-[11px] text-success">
                  {labels.verified.replace("{date}", formatDate(r.verifiedAt, lang))}
                </p>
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
  );
}
