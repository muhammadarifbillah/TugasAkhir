"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  FileCode2,
  Files,
  Folder,
  FolderOpen,
  KeyRound,
  Loader2,
  Save,
  Search,
  ShieldAlert,
  TerminalSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FileEditor, inferLanguage } from "@/components/studio/code-editor";
import { buildFileTree, filterFilePaths, parentDirs, type FileTreeNode } from "@/lib/file-tree";

export interface CodeWorkspaceLabels {
  unsaved?: string;
  save?: string;
  saveAll?: string;
  terminal?: string;
  explorer?: string;
  preview?: string;
  saved?: string;
  demo?: string;
  filterFiles?: string;
  filesCount?: string;
}

export interface CodeWorkspaceProps {
  files: Record<string, string>;
  activeFile: string | null;
  onSelectFile: (file: string) => void;
  dirty?: Set<string>;
  flaggedFiles?: ReadonlySet<string>;
  onChange?: (file: string, value: string) => void;
  onSave?: (file: string) => void;
  onSaveAll?: () => void;
  saving?: boolean;
  readOnly?: boolean;
  variant?: "studio" | "popup";
  preview?: React.ReactNode;
  terminal?: React.ReactNode;
  terminalTitle?: string;
  /** Sidebar panel shown by the demo/credentials rail icon. */
  demoPanel?: React.ReactNode;
  demoLabel?: string;
  editorOverride?: React.ReactNode;
  emptyLabel?: string;
  loadingLabel?: string;
  headerActions?: React.ReactNode;
  statusRight?: React.ReactNode;
  labels?: CodeWorkspaceLabels;
  /** 1-based line to scroll to / place the cursor on in the active file. */
  revealLine?: number | null;
  revealKey?: number;
}

const MIN_TERMINAL = 96;
const MAX_TERMINAL = 520;

function FileTreeBranch({
  nodes,
  depth,
  activeFile,
  dirty,
  flaggedFiles,
  collapsedDirs,
  forceExpandAll,
  onToggleDir,
  onSelectFile,
}: {
  nodes: FileTreeNode[];
  depth: number;
  activeFile: string | null;
  dirty?: Set<string>;
  flaggedFiles?: ReadonlySet<string>;
  collapsedDirs: Set<string>;
  forceExpandAll: boolean;
  onToggleDir: (dirPath: string) => void;
  onSelectFile: (filePath: string) => void;
}) {
  return (
    <ul className="space-y-0.5">
      {nodes.map((node) => {
        const padLeft = 6 + depth * 12;
        if (node.type === "dir") {
          const isOpen = forceExpandAll || !collapsedDirs.has(node.path);
          return (
            <li key={node.path}>
              <button
                type="button"
                onClick={() => onToggleDir(node.path)}
                style={{ paddingLeft: `${padLeft}px` }}
                className="flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left font-mono text-xs text-muted-foreground transition-colors hover:bg-secondary/65 hover:text-foreground"
              >
                {isOpen ? (
                  <ChevronDown className="size-3 shrink-0 opacity-75" aria-hidden="true" />
                ) : (
                  <ChevronRight className="size-3 shrink-0 opacity-75" aria-hidden="true" />
                )}
                {isOpen ? (
                  <FolderOpen className="size-3.5 shrink-0 text-[var(--accent-mid)]" aria-hidden="true" />
                ) : (
                  <Folder className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <span className="truncate">{node.name}</span>
              </button>
              {isOpen && node.children && node.children.length > 0 && (
                <FileTreeBranch
                  nodes={node.children}
                  depth={depth + 1}
                  activeFile={activeFile}
                  dirty={dirty}
                  flaggedFiles={flaggedFiles}
                  collapsedDirs={collapsedDirs}
                  forceExpandAll={forceExpandAll}
                  onToggleDir={onToggleDir}
                  onSelectFile={onSelectFile}
                />
              )}
            </li>
          );
        }

        const isActive = activeFile === node.path;
        const isDirty = Boolean(dirty?.has(node.path));
        const isFlagged = Boolean(flaggedFiles?.has(node.path));
        return (
          <li key={node.path}>
            <button
              type="button"
              title={node.path}
              onClick={() => onSelectFile(node.path)}
              style={{ paddingLeft: `${padLeft + 14}px` }}
              className={`flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left font-mono text-xs transition-colors ${
                isActive
                  ? "bg-[var(--accent-soft)] font-medium text-[var(--accent-ink)]"
                  : "text-muted-foreground hover:bg-secondary/65 hover:text-foreground"
              }`}
            >
              <FileCode2
                className={`size-3.5 shrink-0 ${isActive ? "text-[var(--accent-mid)]" : "opacity-70"}`}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate">{node.name}</span>
              {isFlagged && (
                <ShieldAlert className="size-3 shrink-0 text-danger" aria-hidden="true" />
              )}
              {isDirty && (
                <span className="size-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function CodeWorkspace({
  files,
  activeFile,
  onSelectFile,
  dirty,
  flaggedFiles,
  onChange,
  onSave,
  onSaveAll,
  saving,
  readOnly,
  variant = "studio",
  preview,
  terminal,
  terminalTitle,
  demoPanel,
  demoLabel,
  editorOverride,
  emptyLabel,
  loadingLabel,
  headerActions,
  statusRight,
  labels,
  revealLine,
  revealKey,
}: CodeWorkspaceProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sortedFiles = useMemo(() => Object.keys(files).sort(), [files]);
  const hasPreview = preview !== undefined && preview !== null;
  const [view, setView] = useState<"preview" | "file">(hasPreview ? "preview" : "file");
  const [sidePanel, setSidePanel] = useState<"explorer" | "demo" | null>(
    variant === "popup" || Object.keys(files).length >= 4 ? "explorer" : null,
  );
  const [fileQuery, setFileQuery] = useState("");
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(() => new Set());
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [terminalHeight, setTerminalHeight] = useState(180);
  const dragRef = useRef<{ y: number; h: number } | null>(null);

  const dirtyCount = dirty ? dirty.size : 0;

  const filteredFiles = useMemo(
    () => filterFilePaths(sortedFiles, fileQuery),
    [sortedFiles, fileQuery],
  );
  const fileTree = useMemo(() => buildFileTree(filteredFiles), [filteredFiles]);
  const forceExpandAll = fileQuery.trim().length > 0;

  const selectFile = useCallback(
    (file: string) => {
      setView("file");
      const parents = parentDirs(file);
      if (parents.length > 0) {
        setCollapsedDirs((prev) => {
          if (parents.every((p) => !prev.has(p))) return prev;
          const next = new Set(prev);
          for (const p of parents) next.delete(p);
          return next;
        });
      }
      onSelectFile(file);
    },
    [onSelectFile],
  );

  const toggleDir = useCallback((dirPath: string) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      // Only while focus is inside this workspace (editor, tabs, explorer), so a
      // second mounted workspace or an unrelated input never triggers a save.
      if (!rootRef.current?.contains(document.activeElement)) return;
      e.preventDefault();
      if (e.shiftKey) onSaveAll?.();
      else if (activeFile && dirty?.has(activeFile)) onSave?.(activeFile);
    },
    [activeFile, dirty, onSave, onSaveAll],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Warn before a full page unload while there are unsaved edits.
  useEffect(() => {
    if (dirtyCount === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirtyCount]);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      setTerminalHeight(Math.min(MAX_TERMINAL, Math.max(MIN_TERMINAL, d.h + (d.y - e.clientY))));
    };
    const up = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  const content =
    view === "preview" && hasPreview ? (
      preview
    ) : editorOverride ? (
      editorOverride
    ) : activeFile && files[activeFile] !== undefined ? (
      <FileEditor
        value={files[activeFile]}
        language={inferLanguage(activeFile)}
        readOnly={readOnly}
        onChange={readOnly ? undefined : (value) => onChange?.(activeFile, value)}
        loadingLabel={loadingLabel}
        revealLine={revealLine}
        revealKey={revealKey}
      />
    ) : (
      <div className="flex h-full items-center justify-center p-6 text-center text-xs text-muted-foreground">
        {emptyLabel}
      </div>
    );

  const tabClass = (active: boolean) =>
    `flex shrink-0 items-center gap-1.5 rounded-t-md border-x border-t-2 px-2.5 py-1.5 font-mono text-xs transition-colors ${
      active
        ? "border-t-[var(--accent-mid)] font-semibold border-x-[var(--border-subtle)] bg-background text-[var(--accent-ink)]"
        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/65"
    }`;

  const activeLineCount =
    activeFile && files[activeFile] !== undefined ? files[activeFile].split("\n").length : null;
  const activeLang = activeFile ? inferLanguage(activeFile) : null;
  const countLabel = labels?.filesCount
    ? labels.filesCount.replace("{count}", String(sortedFiles.length))
    : String(sortedFiles.length);

  return (
    <div ref={rootRef} className="flex h-full min-h-0 flex-col bg-background">
      {/* Tab bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-b px-2 pt-1.5 pb-0 border-[var(--border-subtle)] bg-card">
        {sortedFiles.length > 0 && (
          <button
            type="button"
            onClick={() => setSidePanel((p) => (p === "explorer" ? null : "explorer"))}
            aria-expanded={sidePanel === "explorer"}
            title={labels?.explorer ?? "Explorer"}
            className={`mb-1 flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              sidePanel === "explorer"
                ? "border-[var(--accent-ring)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                : "border-[var(--border-subtle)] bg-[var(--surface-inset)] text-muted-foreground hover:text-foreground"
            }`}
          >
            <Files className="size-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">{labels?.explorer ?? "Explorer"}</span>
            <span className="font-mono text-[10px] tabular-nums opacity-80">{sortedFiles.length}</span>
          </button>
        )}
        {hasPreview && (
          <button type="button" onClick={() => setView("preview")} className={tabClass(view === "preview")}>
            <Eye className="size-3.5" />
            {labels?.preview ?? "Preview"}
          </button>
        )}
        {sortedFiles.map((file) => {
          const isActive = view === "file" && activeFile === file;
          const isFlagged = Boolean(flaggedFiles?.has(file));
          return (
            <button key={file} type="button" onClick={() => selectFile(file)} className={tabClass(isActive)}>
              <FileCode2
                className={`size-3.5 shrink-0 ${isActive ? "text-[var(--accent-mid)]" : "opacity-65"}`}
                aria-hidden="true"
              />
              <span className="truncate max-w-[220px]">{file}</span>
              {isFlagged && <ShieldAlert className="size-3 shrink-0 text-danger" aria-hidden="true" />}
              {dirty?.has(file) && <span className="size-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />}
            </button>
          );
        })}
        {sortedFiles.length === 0 && !hasPreview && (
          <span className="px-2 py-1 text-xs text-muted-foreground">{emptyLabel}</span>
        )}
        {headerActions && <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-2">{headerActions}</div>}
      </div>

      <div className="flex min-h-0 flex-1">
        {variant === "popup" && (
          <div className="flex w-10 shrink-0 flex-col items-center gap-1 border-r py-2 bg-background">
            <button
              type="button"
              title={labels?.explorer ?? "Explorer"}
              onClick={() => setSidePanel((p) => (p === "explorer" ? null : "explorer"))}
              className={`flex size-8 items-center justify-center rounded-md ${sidePanel === "explorer" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted"}`}
            >
              <Files className="size-4" />
            </button>
            {demoPanel && (
              <button
                type="button"
                title={demoLabel ?? labels?.demo ?? "Demo account"}
                onClick={() => setSidePanel((p) => (p === "demo" ? null : "demo"))}
                className={`flex size-8 items-center justify-center rounded-md ${sidePanel === "demo" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted"}`}
              >
                <KeyRound className="size-4" />
              </button>
            )}
            {terminal && (
              <button
                type="button"
                title={labels?.terminal ?? "Terminal"}
                onClick={() => setTerminalOpen((v) => !v)}
                className={`flex size-8 items-center justify-center rounded-md ${terminalOpen ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted"}`}
              >
                <TerminalSquare className="size-4" />
              </button>
            )}
          </div>
        )}

        {sidePanel === "explorer" && (
          <div className="flex w-52 shrink-0 flex-col overflow-hidden border-r border-[var(--border-subtle)] bg-background md:w-56">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              <span className="truncate">{labels?.explorer ?? "Explorer"}</span>
              <span className="font-mono text-[10px] tabular-nums">{countLabel}</span>
            </div>
            {sortedFiles.length >= 5 && (
              <div className="border-b border-[var(--border-subtle)] p-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <input
                    type="search"
                    value={fileQuery}
                    onChange={(e) => setFileQuery(e.target.value)}
                    placeholder={labels?.filterFiles ?? "Filter files..."}
                    aria-label={labels?.filterFiles ?? "Filter files..."}
                    className="h-7 w-full rounded-md border border-[var(--border-strong)] bg-[var(--surface-inset)] pl-6 pr-2 text-[11px] text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {fileTree.length > 0 ? (
                <FileTreeBranch
                  nodes={fileTree}
                  depth={0}
                  activeFile={activeFile}
                  dirty={dirty}
                  flaggedFiles={flaggedFiles}
                  collapsedDirs={collapsedDirs}
                  forceExpandAll={forceExpandAll}
                  onToggleDir={toggleDir}
                  onSelectFile={selectFile}
                />
              ) : (
                <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                  {emptyLabel ?? "—"}
                </p>
              )}
            </div>
          </div>
        )}

        {sidePanel === "demo" && demoPanel && (
          <div className="w-56 shrink-0 overflow-y-auto border-r p-2 bg-background">{demoPanel}</div>
        )}

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 bg-[var(--surface-editor)]">{content}</div>

          {terminal && terminalOpen && (
            <>
              <div
                onPointerDown={(e) => {
                  dragRef.current = { y: e.clientY, h: terminalHeight };
                }}
                className="h-1 shrink-0 cursor-row-resize bg-border/35 transition-colors hover:bg-primary/60"
              />
              <div style={{ height: terminalHeight }} className="shrink-0 overflow-auto border-t bg-muted/30">
                <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <span>{terminalTitle ?? labels?.terminal ?? "Terminal"}</span>
                  <button type="button" onClick={() => setTerminalOpen(false)} aria-label="Hide terminal">
                    <ChevronDown className="size-3.5" />
                  </button>
                </div>
                <div className="p-2">{terminal}</div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between gap-2 border-t px-3 py-1 text-[11px] text-muted-foreground border-[var(--border-subtle)] bg-background">
        <div className="flex min-w-0 items-center gap-2.5">
          {dirtyCount > 0 ? (
            <span className="text-warning">
              {dirtyCount} {labels?.unsaved ?? "unsaved"}
            </span>
          ) : (
            <span className="flex items-center gap-1">
              <Check className="size-3 text-success" />
              {labels?.saved ?? "Saved"}
            </span>
          )}
          {activeLang && (
            <span className="hidden rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider sm:inline-block border-[var(--border-subtle)] bg-card text-[var(--accent-ink)]">
              {activeLang}
            </span>
          )}
          {activeLineCount !== null && (
            <span className="hidden font-mono text-[10.5px] tabular-nums sm:inline">
              {activeLineCount}L
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {terminal && (
            <button
              type="button"
              onClick={() => setTerminalOpen((v) => !v)}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-muted"
            >
              {terminalOpen ? <ChevronDown className="size-3" /> : <ChevronUp className="size-3" />}
              {labels?.terminal ?? "Terminal"}
            </button>
          )}
          {!readOnly && onSave && (
            <Button
              size="sm"
              variant="outline"
              className="h-6 px-2 text-[11px]"
              disabled={!activeFile || !dirty?.has(activeFile) || saving}
              onClick={() => activeFile && onSave(activeFile)}
            >
              {saving ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
              {labels?.save ?? "Save"}
            </Button>
          )}
          {!readOnly && onSaveAll && (
            <Button
              size="sm"
              className="h-6 px-2 text-[11px]"
              disabled={dirtyCount === 0 || saving}
              onClick={onSaveAll}
            >
              {labels?.saveAll ?? "Save All"}
            </Button>
          )}
          {statusRight}
        </div>
      </div>
    </div>
  );
}
