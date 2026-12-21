"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Rocket } from "lucide-react";
import {
  GITHUB_CHOICE_DEFAULT,
  GithubChoice,
  type GithubChoiceValue,
  connectProjectRepo,
  wantsGithubConnect,
} from "@/components/new-project/github-choice";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { csrfFetch } from "@/lib/csrf-client";
import type { Dictionary } from "@/lib/i18n";
import { categoryForTemplate } from "@/lib/site-categories";
import { cn } from "@/lib/utils";

const TEMPLATES = [
  { code: "custom", label: "templateCustom", desc: null, req: null },
  { code: "e-commerce", label: "templateEcommerce", desc: "templateEcommerceDesc", req: "templateEcommerceReq" },
  { code: "saas", label: "templateSaas", desc: "templateSaasDesc", req: "templateSaasReq" },
  { code: "rest-api", label: "templateRestApi", desc: "templateRestApiDesc", req: "templateRestApiReq" },
  { code: "lms", label: "templateLms", desc: "templateLmsDesc", req: "templateLmsReq" },
  { code: "marketplace", label: "templateMarketplace", desc: "templateMarketplaceDesc", req: "templateMarketplaceReq" },
  { code: "clinic", label: "templateClinic", desc: "templateClinicDesc", req: "templateClinicReq" },
  { code: "company", label: "templateCompany", desc: "templateCompanyDesc", req: "templateCompanyReq" },
  { code: "news", label: "templateNews", desc: "templateNewsDesc", req: "templateNewsReq" },
] as const;

export function NewProjectDialog({
  dict,
  lang,
  preferredLanguage,
}: {
  dict: Dictionary;
  lang: string;
  preferredLanguage: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [template, setTemplate] = useState("custom");
  const [outputLanguage, setOutputLanguage] = useState(preferredLanguage === "id" ? "id" : "en");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [uiPreferences, setUiPreferences] = useState("");
  const [pat, setPat] = useState("");
  const [githubChoice, setGithubChoice] = useState<GithubChoiceValue>(GITHUB_CHOICE_DEFAULT);
  const [githubWarning, setGithubWarning] = useState<{ projectId: string; message: string } | null>(null);

  function changeTemplate(code: string) {
    setTemplate(code);
    const preset = TEMPLATES.find((t) => t.code === code);
    setDescription(preset?.desc ? dict.dashboard[preset.desc] : "");
    setRequirements(preset?.req ? dict.dashboard[preset.req] : "");
    setError(null);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Read the form before any await: React clears e.currentTarget once the handler yields.
    const form = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);

    // Validate the optional token before creating the project so a bad token
    // cannot leave a project behind without the repo push it was meant for.
    if (pat.trim()) {
      try {
        const gh = await csrfFetch("/api/user/github", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pat: pat.trim() }),
        });
        if (!gh.ok) {
          setError(dict.dashboard.githubPatInvalid);
          setLoading(false);
          return;
        }
      } catch {
        setError(dict.dashboard.githubPatInvalid);
        setLoading(false);
        return;
      }
    }

    try {
      const res = await csrfFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          description: description.trim() || form.get("description"),
          template,
          scopeRequirements: requirements.trim() || form.get("scopeRequirements"),
          uiPreferences: uiPreferences.trim(),
          outputLanguage,
        }),
      });
      const data = (await res.json()) as { project?: { id: string }; error?: string };
      if (!res.ok || !data.project) {
        setError(data.error ?? dict.dashboard.failedCreateProject);
        return;
      }
      // The project already exists here: a GitHub failure only warns, it never undoes the project.
      if (wantsGithubConnect(githubChoice)) {
        const githubError = await connectProjectRepo(data.project.id, githubChoice);
        if (githubError) {
          setGithubWarning({
            projectId: data.project.id,
            message: dict.dashboard.githubRepoFailed.replace("{error}", githubError),
          });
          return;
        }
      }
      router.push(`/${lang}/studio/${data.project.id}/analysis`);
    } catch {
      setError(dict.dashboard.failedCreateProject);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fuse-framed-shell">
      <div className="fuse-framed-inner p-6 sm:p-8">
        <form onSubmit={onSubmit} className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-[1.35fr_1fr] sm:items-start">
            <div className="grid gap-2">
              <Label htmlFor="name">{dict.dashboard.name}</Label>
              <Input id="name" name="name" required maxLength={120} placeholder={dict.dashboard.phName} />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="outputLanguage">{dict.dashboard.contentLanguage}</Label>
              <Select name="outputLanguage" value={outputLanguage} onValueChange={setOutputLanguage}>
                <SelectTrigger id="outputLanguage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(dict.dashboard.languages).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs leading-relaxed text-muted-foreground">{dict.dashboard.contentLanguageHint}</p>
            </div>
          </div>

          <div className="grid gap-2.5">
            <Label id="template-group-label">{dict.dashboard.template}</Label>
            <input type="hidden" name="template" value={template} />
            <div
              role="radiogroup"
              aria-labelledby="template-group-label"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              {TEMPLATES.map((t) => {
                const active = template === t.code;
                const cat = categoryForTemplate(t.code);
                return (
                  <button
                    key={t.code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => changeTemplate(t.code)}
                    className={cn(
                      "group relative flex items-start gap-3 rounded-xl border p-3.5 text-left transition-[border-color,background-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      t.code === "custom" && "sm:col-span-2",
                      active
                        ? "border-[var(--accent-mid)] bg-[var(--accent-soft)] ring-1 ring-inset ring-[var(--accent-ring)] shadow-[0_10px_24px_-16px_var(--fuse-glow)]"
                        : "border-[var(--border-subtle)] bg-[var(--surface-inset)] shadow-[var(--fuse-sheen,none)] hover:border-[var(--border-strong)] hover:bg-secondary/65 hover:shadow-[var(--fuse-shadow-soft)]",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                        active
                          ? "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(244_247_252/0.3)]"
                          : "border border-[var(--border-subtle)] bg-card text-muted-foreground group-hover:text-foreground",
                      )}
                    >
                      <CategoryIcon id={cat?.id ?? null} className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 pr-5">
                      <span className="block text-[13px] font-semibold leading-snug text-foreground">
                        {dict.dashboard[t.label]}
                      </span>
                      <span className="mt-0.5 block line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
                        {t.desc ? dict.dashboard[t.desc] : dict.dashboard.phDescription}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute right-3.5 top-3.5 flex size-4 items-center justify-center rounded-full border transition-colors",
                        active ? "border-[var(--accent-mid)]" : "border-[var(--border-strong)]",
                      )}
                    >
                      {active && <span className="size-2 rounded-full bg-primary" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2 border-t border-[var(--border-subtle)] pt-5">
            <Label htmlFor="description">{dict.dashboard.description}</Label>
            <Textarea
              id="description"
              name="description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={dict.dashboard.phDescription}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="uiPreferences">{dict.dashboard.uiPreferences}</Label>
            <Textarea
              id="uiPreferences"
              name="uiPreferences"
              rows={2}
              value={uiPreferences}
              onChange={(e) => setUiPreferences(e.target.value)}
              placeholder={dict.dashboard.phUiPreferences}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="scopeRequirements">{dict.dashboard.requirements}</Label>
            <Textarea
              id="scopeRequirements"
              name="scopeRequirements"
              rows={4}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder={dict.dashboard.phRequirements}
            />
          </div>

          <div className="grid gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-sub)]/60 p-4">
            <p className="text-xs font-semibold">{dict.dashboard.githubConnectTitle}</p>
            <Input
              id="githubPat"
              type="password"
              autoComplete="off"
              value={pat}
              onChange={(e) => setPat(e.target.value)}
              aria-label={dict.dashboard.githubPat}
            />
            <p className="text-[11px] text-muted-foreground">{dict.dashboard.githubPatHint}</p>
            <div className="border-t border-[var(--border-subtle)] pt-3">
              <GithubChoice dict={dict} value={githubChoice} onChange={setGithubChoice} />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          {githubWarning ? (
            <div className="grid gap-3">
              <p role="alert" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
                {githubWarning.message}
              </p>
              <Button
                type="button"
                size="lg"
                className="w-full"
                onClick={() => router.push(`/${lang}/studio/${githubWarning.projectId}/analysis`)}
              >
                {dict.dashboard.githubRepoContinue}
              </Button>
            </div>
          ) : (
            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? <Loader2 className="animate-spin" /> : <Rocket className="size-4" aria-hidden="true" />}
              {dict.dashboard.newProject}
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}
