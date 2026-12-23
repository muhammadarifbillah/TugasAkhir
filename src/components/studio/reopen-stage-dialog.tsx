"use client";

import { Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fmt } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";

/** Confirms reopening a completed stage and lists everything that opens with it. */
export function ReopenStageDialog({
  dict,
  stageName,
  laterStageNames,
  version,
  projectFinished,
  needsRescan,
  open,
  onOpenChange,
  onConfirm,
  onCloseAutoFocus,
  busy,
}: {
  dict: Dictionary;
  stageName: string;
  laterStageNames: string[];
  version: string;
  /** Reopening a finished project sets it back to in progress and releases the database lock. */
  projectFinished?: boolean;
  /** Testing completes again only after a new scan of the fixed code. */
  needsRescan?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  onCloseAutoFocus?: (event: Event) => void;
  busy: boolean;
}) {
  const w = dict.workspace;
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md" role="alertdialog" closeLabel={dict.common.close} onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{fmt(w.reopenDialogTitle, { stage: stageName })}</DialogTitle>
          <DialogDescription>{fmt(w.reopenDialogBody, { stage: stageName })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm text-foreground">
          {laterStageNames.length > 0 && (
            <div>
              <p>{w.reopenDialogLater}</p>
              <ul className="mt-1 list-disc space-y-0.5 ps-5 text-muted-foreground">
                {laterStageNames.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </div>
          )}
          <p>{w.reopenDialogKeep}</p>
          <p>{fmt(w.reopenDialogVersion, { version })}</p>
          {needsRescan && <p>{w.reopenDialogRescan}</p>}
          {projectFinished && <p>{w.reopenDialogFinished}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy} autoFocus>
            {w.reopenCancel}
          </Button>
          <Button onClick={onConfirm} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Undo2 className="size-4" aria-hidden="true" />}
            {fmt(w.reopenConfirm, { stage: stageName })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
