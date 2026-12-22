"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "next-auth/react";
import { csrfFetch } from "@/lib/csrf-client";
import type { GithubConnectionState } from "@/lib/github-connection";
import type { Dictionary } from "@/lib/i18n";

// Documented prefill for a fine-grained token (docs.github.com, "Managing your personal access tokens").
const TOKEN_PAGE =
  "https://github.com/settings/personal-access-tokens/new?name=FUSE&contents=write&pull_requests=write&workflows=write";

export function GithubActions({
  dict,
  lang,
  state,
  oauthAvailable,
}: {
  dict: Dictionary;
  lang: string;
  state: GithubConnectionState;
  oauthAvailable: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [pat, setPat] = useState("");
  const s = dict.settings;

  async function disconnect() {
    setBusy(true);
    setError(null);
    try {
      const res = await csrfFetch("/api/user/github", { method: "DELETE" });
      if (!res.ok) {
        setError(dict.studio.requestFailed);
        return;
      }
      router.refresh();
    } catch {
      setError(dict.studio.networkError);
    } finally {
      setBusy(false);
    }
  }

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      await signIn("github", { redirectTo: `/${lang}/settings` });
      // A successful OAuth start navigates away; only reset on failure.
      setBusy(false);
    } catch {
      setError(dict.studio.networkError);
      setBusy(false);
    }
  }

  async function saveToken(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pat.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await csrfFetch("/api/user/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pat: pat.trim() }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { code?: string } | null;
        setError(
          data?.code === "TOKEN_INVALID"
            ? dict.dashboard.githubPatInvalid
            : data?.code === "GITHUB_UNREACHABLE"
              ? s.githubPatUnreachable
              : dict.studio.requestFailed,
        );
        return;
      }
      setPat("");
      setReplacing(false);
      router.refresh();
    } catch {
      setError(s.githubPatUnreachable);
    } finally {
      setBusy(false);
    }
  }

  const showForm = state !== "connected" || replacing;

  return (
    <div className="flex w-full flex-col gap-3">
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {showForm && (
        <form onSubmit={saveToken} className="grid gap-2">
          <Label htmlFor="githubSettingsPat" className="text-xs">
            {s.githubPatLabel}
          </Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="githubSettingsPat"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={pat}
              onChange={(e) => setPat(e.target.value)}
              className="min-w-0 flex-1"
            />
            <Button type="submit" size="sm" disabled={busy || !pat.trim()}>
              {busy && <Loader2 className="animate-spin" />}
              {s.githubPatSave}
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">{s.githubPatHint}</p>
          <a
            href={TOKEN_PAGE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1 text-xs font-medium text-foreground underline underline-offset-2 hover:no-underline"
          >
            {s.githubPatCreate} <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        {state === "connected" && !replacing && (
          <Button size="sm" variant="outline" onClick={() => setReplacing(true)} disabled={busy}>
            {s.githubPatReplace}
          </Button>
        )}
        {state !== "connected" && oauthAvailable && (
          <Button size="sm" variant="outline" onClick={connect} disabled={busy}>
            {s.githubConnect}
          </Button>
        )}
        {state !== "none" && (
          <>
            <Button size="sm" variant="outline" onClick={() => setConfirmDisconnect(true)} disabled={busy}>
              {s.githubDisconnect}
            </Button>
            <ConfirmDialog
              open={confirmDisconnect}
              onOpenChange={setConfirmDisconnect}
              title={s.githubDisconnectTitle}
              description={s.githubDisconnectDesc}
              confirmLabel={s.githubDisconnect}
              cancelLabel={s.cancel}
              closeLabel={dict.common.close}
              variant="destructive"
              onConfirm={disconnect}
            />
          </>
        )}
      </div>
    </div>
  );
}
