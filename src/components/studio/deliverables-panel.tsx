"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GitBranch,
  Loader2,
  Rocket,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { csrfFetch } from "@/lib/csrf-client";
import { connectErrorText } from "@/lib/github-push-error";
import { connectAutoPreset, type GithubSync } from "@/lib/github-sync";
import type { Dictionary } from "@/lib/i18n";
import { GithubSyncStatus } from "./github-sync-status";

const noopSubscribe = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export function DeliverablesPanel({
  projectId,
  version,
  codeArtifacts,
  badgePublic,
  githubRepo,
  githubSync,
  stageLabel,
  projectStatus,
  completedStages,
  totalStages,
  dict,
  lang,
}: {
  projectId: string;
  version: string;
  codeArtifacts: Record<string, string> | null;
  badgePublic: boolean;
  githubRepo: string | null;
  githubSync: GithubSync;
  stageLabel: (code: string) => string;
  projectStatus: string;
  completedStages: number;
  totalStages: number;
  dict: Dictionary;
  lang: string;
}) {
  const router = useRouter();
  const [repoName, setRepoName] = useState("");
  const [existingRepoUrl, setExistingRepoUrl] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [commitMessage, setCommitMessage] = useState("");
  const [connectedRepo, setConnectedRepo] = useState(githubRepo);
  /** The stored auto-save state, as the server last reported it. */
  const [sync, setSync] = useState<GithubSync>(githubSync);
  // Under the connect notice: an explicit off stays off; nothing stored means on.
  const [connectAuto, setConnectAuto] = useState(connectAutoPreset(githubSync));
  const [connecting, setConnecting] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [pushed, setPushed] = useState<{ repoUrl: string; prUrl?: string } | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [github, setGithub] = useState<{ connected: boolean; username: string | null } | null>(null);

  const [badgeCopied, setBadgeCopied] = useState(false);
  const [badgeOn, setBadgeOn] = useState(badgePublic);
  const [badgeSaving, setBadgeSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/user/github");
        if (!res.ok) return;
        const data = (await res.json()) as { connected?: boolean; username?: string | null };
        if (!cancelled) setGithub({ connected: Boolean(data.connected), username: data.username ?? null });
      } catch {
        // Status is advisory; a failed lookup just hides it.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fileCount = codeArtifacts ? Object.keys(codeArtifacts).length : 0;
  const projectDone = projectStatus === "completed";
  const allDone = completedStages === totalStages;

  // Each row: full-width button, label flexes, file-type badge pinned right.
  const downloads: { key: string; label: string; badge: string; run: () => void; hint?: string; requiresComplete?: boolean }[] = [
    { key: "zip", label: dict.deliverables.downloadZip, badge: ".zip", run: downloadZip },
    { key: "sbom", label: dict.deliverables.downloadSbom, badge: "SBOM", run: downloadSbom, hint: dict.deliverables.sbomHint },
    { key: "manual-pdf", label: dict.deliverables.downloadManual, badge: dict.deliverables.asPdf, run: () => download("manual", "pdf"), requiresComplete: true },
    { key: "manual-md", label: dict.deliverables.downloadManual, badge: dict.deliverables.asMarkdown, run: () => download("manual", "md"), requiresComplete: true },
    { key: "iso-pdf", label: dict.deliverables.downloadIso, badge: dict.deliverables.asPdf, run: () => download("iso", "pdf"), requiresComplete: true },
    { key: "iso-md", label: dict.deliverables.downloadIso, badge: dict.deliverables.asMarkdown, run: () => download("iso", "md"), requiresComplete: true },
    { key: "traceability-md", label: dict.deliverables.downloadTraceability, badge: dict.deliverables.asMarkdown, run: () => download("traceability", "md"), requiresComplete: true },
  ];

  const origin = useSyncExternalStore(noopSubscribe, getClientOrigin, getServerOrigin);
  const badgeUrl = `${origin}/api/badge/${projectId}`;
  const badgeMarkdown = `[![FUSE](https://img.shields.io/badge/FUSE-NIST%20SP%20800--218-111723)](${badgeUrl})`;

  async function connectRepo() {
    const url = existingRepoUrl.trim();
    if (!url && !repoName.trim()) return;
    setConnecting(true);
    setError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/github`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The answer of the checkbox right under the auto-save notice.
        body: JSON.stringify(
          url
            ? { existingRepoUrl: url, visibility, autoSave: connectAuto }
            : { repoName: repoName.trim(), visibility, autoSave: connectAuto },
        ),
      });
      const data = (await res.json()) as { githubRepo?: string; githubSync?: GithubSync; error?: string; code?: string };
      if (!res.ok || !data.githubRepo) {
        setError(connectErrorText(data.code, dict) ?? data.error ?? dict.studio.requestFailed);
      } else {
        setConnectedRepo(data.githubRepo);
        setSync(data.githubSync ?? {});
      }
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setConnecting(false);
    }
  }

  async function disconnectRepo() {
    setConnecting(true);
    setError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}/github`, { method: "DELETE" });
      const data = (await res.json().catch(() => null)) as { githubSync?: GithubSync; code?: string } | null;
      if (res.ok) {
        setConnectedRepo(null);
        // Preset the connect checkbox from what is stored now, not from what was there at mount.
        setSync(data?.githubSync ?? {});
        setConnectAuto(connectAutoPreset(data?.githubSync ?? {}));
      } else {
        setError(data?.code === "REPO_CHANGED" ? dict.deliverables.syncRepoChanged : dict.studio.requestFailed);
      }
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setConnecting(false);
    }
  }

  async function push() {
    // With a connected repo the server pushes to it (work branch + PR); no target is sent.
    const usingExisting = !connectedRepo && existingRepoUrl.trim().length > 0;
    if (!connectedRepo && !usingExisting && !repoName.trim()) return;
    setPushing(true);
    setError(null);
    setPushed(null);
    try {
      const res = await csrfFetch("/api/github/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          repoName: repoName.trim() || "fuse-website",
          visibility,
          commitMessage,
          existingRepoUrl: usingExisting ? existingRepoUrl.trim() : undefined,
        }),
      });
      const data = (await res.json()) as {
        repoUrl?: string;
        prUrl?: string;
        githubRepo?: string | null;
        githubSync?: GithubSync;
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        setError(
          data.code === "REPO_NOT_FOUND"
            ? dict.deliverables.errRepoNotFound
            : data.code === "REPO_EMPTY"
              ? dict.deliverables.errRepoEmpty
              : (data.error ?? dict.deliverables.errPushPat),
        );
      } else if (data.repoUrl) {
        setPushed({ repoUrl: data.repoUrl, prUrl: data.prUrl });
        // The server saves the first pushed repo (new or typed); mirror what it stored so the next push goes through its PR.
        if (data.githubRepo !== undefined) setConnectedRepo(data.githubRepo);
        if (data.githubSync) setSync(data.githubSync);
      }
    } catch {
      setError(dict.deliverables.errPush);
    } finally {
      setPushing(false);
    }
  }

  async function downloadBlob(url: string, filename: string, key: string) {
    setDownloading(key);
    setError(null);
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? dict.studio.requestFailed);
        return;
      }
      const blob = await res.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      link.click();
      URL.revokeObjectURL(link.href);
      // The ZIP and the documents record a deliverable, which can complete the Handover "export" step.
      router.refresh();
    } catch {
      setError(dict.studio.requestFailed);
    } finally {
      setDownloading(null);
    }
  }

  function downloadZip() {
    if (fileCount === 0) return;
    void downloadBlob(`/api/export/zip?projectId=${projectId}`, `fuse-${projectId}.zip`, "zip");
  }

  function downloadSbom() {
    void downloadBlob(
      `/api/export/sbom?projectId=${projectId}`,
      `sbom-${projectId}.json`,
      "sbom",
    );
  }

  function download(kind: "manual" | "iso" | "traceability" | "development", format: "pdf" | "md") {
    const name =
      kind === "manual"
        ? "MANUAL-BOOK"
        : kind === "iso"
          ? "ISO-27001-COMPLIANCE"
          : kind === "development"
            ? "DEVELOPMENT-BOOK"
            : "TRACEABILITY-MATRIX";
    void downloadBlob(
      `/api/export/doc?projectId=${projectId}&type=${kind}&format=${format}`,
      `${name}.${format}`,
      `${kind}-${format}`,
    );
  }

  async function toggleBadge() {
    const next = !badgeOn;
    setBadgeSaving(true);
    setError(null);
    try {
      const res = await csrfFetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ badgePublic: next }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error ?? dict.studio.requestFailed);
        return;
      }
      setBadgeOn(next);
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setBadgeSaving(false);
    }
  }

  async function copyBadge() {
    try {
      await navigator.clipboard.writeText(badgeMarkdown);
      setBadgeCopied(true);
      setTimeout(() => setBadgeCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      {projectDone ? (
        <div
          className={`rounded-xl border p-3.5 text-sm ${allDone ? "border-success/30 bg-success/5" : "border-[var(--border-strong)] bg-[var(--surface-inset)]"}`}
        >
          {/* A rescan can reopen problems on a finished project; no congratulation and no success colour then. */}
          {allDone && <p className="font-medium">{dict.deliverables.congrats}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            {dict.deliverables.filesReady.replace("{count}", String(fileCount)).replace("{version}", version)}
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-2 rounded-xl border border-warning/35 bg-warning/5 p-3.5 text-xs text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            {dict.deliverables.incompleteNotice.replace("{completed}", String(completedStages)).replace("{total}", String(totalStages))}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <Card className="rounded-xl border-[var(--border-subtle)] transition-colors duration-150 hover:border-[var(--border-strong)]">
            <CardHeader className="fuse-card-header p-3">
              <CardTitle className="text-xs font-semibold uppercase tracking-[0.1em] text-foreground">{dict.deliverables.downloadsTitle}</CardTitle>
              <CardDescription className="text-[11px] text-muted-foreground">{dict.deliverables.downloadsDesc}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 p-3.5">
              {downloads.map(({ key, label, badge, run, hint, requiresComplete }) => (
                <Button
                  key={key}
                  variant="outline"
                  className="h-auto w-full justify-start gap-2.5 whitespace-normal py-2.5 text-start border-[var(--border-subtle)] bg-[var(--surface-inset)] shadow-[var(--fuse-sheen,none)] transition-[border-color,background-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-[var(--accent-mid)] hover:bg-card hover:shadow-[var(--fuse-shadow-soft)] motion-reduce:hover:translate-y-0"
                  onClick={run}
                  disabled={downloading !== null || fileCount === 0 || (Boolean(requiresComplete) && !projectDone)}
                >
                  {downloading === key ? <Loader2 className="animate-spin text-[var(--accent-mid)]" /> : <Download className="text-[var(--accent-mid)]" />}
                  <span className="min-w-0 flex-1">
                    {label}
                    {hint ? (
                      <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">
                        {hint}
                      </span>
                    ) : null}
                  </span>
                  <Badge variant="secondary" className="shrink-0 border border-[var(--border-strong)] bg-secondary text-[var(--accent-ink)]">
                    {badge}
                  </Badge>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-xl border-[var(--border-subtle)] transition-colors duration-150 hover:border-[var(--border-strong)]">
            <CardHeader className="fuse-card-header p-3">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-foreground">
                <FileText className="size-4 text-primary" /> {dict.deliverables.developmentBook}
              </CardTitle>
              <CardDescription className="text-[11px] text-muted-foreground">{dict.deliverables.developmentBookDesc}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 p-3.5">
              {(
                [
                  { format: "md" as const, badge: dict.deliverables.asMarkdown },
                  { format: "pdf" as const, badge: dict.deliverables.asPdf },
                ]
              ).map(({ format, badge }) => (
                <Button
                  key={format}
                  variant="outline"
                  className="h-auto w-full justify-start gap-2.5 whitespace-normal py-2.5 text-start border-[var(--border-subtle)] bg-[var(--surface-inset)] shadow-[var(--fuse-sheen,none)] transition-[border-color,background-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-[var(--accent-mid)] hover:bg-card hover:shadow-[var(--fuse-shadow-soft)] motion-reduce:hover:translate-y-0"
                  onClick={() => download("development", format)}
                  disabled={downloading !== null || fileCount === 0 || !projectDone}
                >
                  {downloading === `development-${format}` ? (
                    <Loader2 className="animate-spin text-[var(--accent-mid)]" />
                  ) : (
                    <Download className="text-[var(--accent-mid)]" />
                  )}
                  <span className="min-w-0 flex-1">{dict.deliverables.developmentBook}</span>
                  <Badge variant="secondary" className="shrink-0 border border-[var(--border-strong)] bg-secondary text-[var(--accent-ink)]">
                    {badge}
                  </Badge>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-xl border-[var(--border-subtle)] transition-colors duration-150 hover:border-[var(--border-strong)]">
            <CardHeader className="fuse-card-header p-3">
              <CardTitle className="text-xs font-semibold uppercase tracking-[0.1em] text-foreground">{dict.deliverables.badge}</CardTitle>
              <CardDescription className="text-[11px] text-muted-foreground">{dict.deliverables.badgeHint}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 p-3.5">
              <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2 shadow-[var(--fuse-sheen,none)]">
                <label className="flex flex-1 cursor-pointer items-center gap-2 text-xs">
                  <input
                    id="badgePublic"
                    name="badgePublic"
                    aria-label={dict.deliverables.badge}
                    type="checkbox"
                    checked={badgeOn}
                    onChange={toggleBadge}
                    disabled={badgeSaving || !projectDone}
                    className="size-3.5 accent-primary"
                  />
                  {dict.deliverables.badgePublic}
                </label>
                {badgeSaving && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
              </div>
              {badgeOn && projectDone && (
                <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2">
                  <code className="min-w-0 flex-1 overflow-x-auto font-mono text-[11px]">{badgeMarkdown}</code>
                  <Button size="sm" variant="outline" onClick={copyBadge}>
                    {badgeCopied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                    {badgeCopied ? dict.deliverables.ok : dict.deliverables.copy}
                  </Button>
                  <span role="status" className="sr-only">{badgeCopied ? dict.deliverables.badgeCopied : ""}</span>
                </div>
              )}
              {!projectDone && (
                <p className="text-[11px] text-muted-foreground">{dict.deliverables.badgeLocked}</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="rounded-xl border-[var(--border-subtle)] transition-colors duration-150 hover:border-[var(--border-strong)]">
            <CardHeader className="fuse-card-header p-3">
              <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-foreground">
                <Rocket className="size-4 text-primary" /> {dict.deliverables.pushGithub}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 p-3.5">
              {connectedRepo ? (
                <div className="flex items-start gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 shadow-[var(--fuse-sheen,none)]">
                  <GitBranch className="mt-0.5 size-4 shrink-0 text-[var(--accent-mid)]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">
                      {dict.deliverables.repoConnectedTo.split("{repo}")[0]}
                      <a href={connectedRepo} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">
                        {connectedRepo.replace(/^https:\/\/github\.com\//, "")}
                      </a>
                      {dict.deliverables.repoConnectedTo.split("{repo}")[1]}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{dict.deliverables.repoConnectedHint}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={disconnectRepo} disabled={connecting || pushing}>
                    {dict.deliverables.disconnectRepo}
                  </Button>
                </div>
              ) : null}
              {connectedRepo ? (
                <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 shadow-[var(--fuse-sheen,none)]">
                  {/* Remount when the stored answer changes, so the switch starts from what the server holds. */}
                  <GithubSyncStatus
                    key={`${connectedRepo}|${String(sync.auto)}`}
                    projectId={projectId}
                    repo={connectedRepo}
                    sync={sync}
                    onChange={setSync}
                    stageLabel={stageLabel}
                    dict={dict}
                  />
                </div>
              ) : (
              <>
              <div className="grid gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 shadow-[var(--fuse-sheen,none)]">
                <div className="grid gap-2">
                  <Label htmlFor="repo" className="text-xs">{dict.deliverables.repoName}</Label>
                  <Input id="repo" value={repoName} onChange={(e) => setRepoName(e.target.value)} placeholder={dict.deliverables.phRepoName} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="existingRepo" className="text-xs">{dict.deliverables.existingRepo}</Label>
                  <Input
                    id="existingRepo"
                    value={existingRepoUrl}
                    onChange={(e) => setExistingRepoUrl(e.target.value)}
                    placeholder={dict.deliverables.phExistingRepo}
                  />
                  <p className="text-[11px] text-muted-foreground">{dict.deliverables.existingRepoHint}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="visibility">{dict.deliverables.visibility}</Label>
                  <Select name="visibility" value={visibility} onValueChange={(v) => setVisibility(v as "private" | "public")}>
                    <SelectTrigger id="visibility"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="private">{dict.deliverables.private}</SelectItem>
                      <SelectItem value="public">{dict.deliverables.public}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  variant="outline"
                  onClick={connectRepo}
                  disabled={connecting || pushing || (!existingRepoUrl.trim() && !repoName.trim())}
                >
                  {connecting ? <Loader2 className="animate-spin" /> : <GitBranch className="size-4" />}
                  {dict.deliverables.connectRepo}
                </Button>
                <p className="text-[11px] text-muted-foreground">{dict.deliverables.autoSaveConnectNote}</p>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    id="githubAutoSaveConnect"
                    type="checkbox"
                    checked={connectAuto}
                    onChange={(e) => setConnectAuto(e.target.checked)}
                    className="size-3.5 accent-primary"
                  />
                  {dict.dashboard.githubAutoSave}
                </label>
              </div>
              </>
              )}
              <div className="grid gap-2">
                <Label htmlFor="msg">{dict.deliverables.commitMessage}</Label>
                <Input id="msg" value={commitMessage} onChange={(e) => setCommitMessage(e.target.value)} placeholder={dict.deliverables.phCommit} />
              </div>

              <div className="grid gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 shadow-[var(--fuse-sheen,none)]">
                {github?.connected ? (
                  <p className="text-[11px] text-muted-foreground">
                    {dict.deliverables.githubConnectedAs.replace("{username}", github.username ?? "")}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    {github?.username
                      ? dict.deliverables.githubNeedsToken.replace("{username}", github.username)
                      : dict.deliverables.githubNotConnected}{" "}
                    <a href={`/${lang}/settings`} className="underline underline-offset-2">
                      {dict.deliverables.githubManage}
                    </a>
                  </p>
                )}
              </div>

              {pushed && (
                <div className="flex items-center gap-2 rounded-md border bg-success/10 px-3 py-2 text-xs text-success">
                  <Check className="size-4 shrink-0" />
                  <div className="flex min-w-0 flex-col gap-1">
                    <a href={pushed.repoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
                      {pushed.repoUrl} <ExternalLink className="size-3" />
                    </a>
                    {pushed.prUrl && (
                      <a href={pushed.prUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
                        {dict.deliverables.prOpened}: {pushed.prUrl} <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}
              {error && <InlineAlert message={error} onDismiss={() => setError(null)} />}

              <Button
                onClick={push}
                disabled={pushing || connecting || (!connectedRepo && !existingRepoUrl.trim() && !repoName.trim())}
                className="w-full"
              >
                {pushing ? <Loader2 className="animate-spin" /> : <GitBranch className="size-4" />}
                {dict.deliverables.push}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
