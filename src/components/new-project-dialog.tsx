"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Rocket } from "lucide-react";
import { CategoryIcon } from "@/components/site-art/category-icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
      router.push(`/${lang}/studio/${data.project.id}/analysis`);
    } catch {
      setError(dict.dashboard.failedCreateProject);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="card-elevated overflow-hidden rounded-[1.5rem] border-border/25">
      <div className="stage-ramp h-[2px] w-full" aria-hidden="true" />
      <CardContent className="pt-6">
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-[1.35fr_1fr]">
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
            </div>
          </div>
          <p className="-mt-3 text-xs text-muted-foreground">{dict.dashboard.contentLanguageHint}</p>

          <div className="grid gap-2.5">
            <Label id="template-group-label">{dict.dashboard.template}</Label>
            <input type="hidden" name="template" value={template} />
            <div
              role="radiogroup"
              aria-labelledby="template-group-label"
              className="grid grid-cols-2 gap-2 sm:grid-cols-3"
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
                      "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                      active
                        ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary/30"
                        : "border-border/25 bg-muted/35 text-muted-foreground hover:border-border/45 hover:text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-lg",
                        active ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
                      )}
                    >
                      <CategoryIcon id={cat.id} className="size-3.5" />
                    </span>
                    <span className="truncate">{dict.dashboard[t.label]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2">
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

          <div className="grid gap-2">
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
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} size="lg" className="w-full">
            {loading ? <Loader2 className="animate-spin" /> : <Rocket className="size-4" aria-hidden="true" />}
            {dict.dashboard.newProject}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
