import { ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProviderEntry } from "@/lib/ai/provider-catalog";
import type { Dictionary } from "@/lib/i18n";

/** Short steps for the chosen provider; shows only what the catalog actually knows. */
export function ProviderSetupCard({
  entry,
  providerName,
  dict,
  baseUrl,
  onBaseUrlChange,
}: {
  entry: ProviderEntry;
  providerName: string;
  dict: Dictionary;
  baseUrl: string;
  onBaseUrlChange: (value: string) => void;
}) {
  const s = dict.settings;
  const named = (text: string) => text.replace("{provider}", providerName);
  const steps = !entry.keyRequired
    ? [s.setupKeyless]
    : entry.baseUrlEditable
      ? [s.setupStepBaseUrl, s.setupStepCustomKey]
      : entry.docsUrl
        ? [named(s.setupStepOpenPage), s.setupStepCopy, s.setupStepPaste]
        : [named(s.setupStepDashboard), s.setupStepPaste];

  return (
    <div className="flex flex-col gap-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-secondary/40 p-3 text-xs">
      <p className="font-medium text-foreground">{named(s.setupTitle)}</p>
      <ol className="list-decimal space-y-1 ps-4 text-muted-foreground">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {entry.keyRequired && entry.docsUrl && (
        <a
          href={entry.docsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:underline"
        >
          {s.getApiKey}
          <ExternalLink className="size-3" aria-hidden="true" />
          <span className="sr-only">{s.opensNewTab}</span>
        </a>
      )}
      {entry.keyHint && (
        <p className="text-muted-foreground">
          {s.keyFormatExample.split("{hint}")[0]}
          <code className="font-mono text-foreground">{entry.keyHint}</code>
        </p>
      )}
      {entry.baseUrlEditable && (
        <div className="grid gap-1.5">
          <Label htmlFor="keyBaseUrl">{s.baseUrl}</Label>
          <Input
            id="keyBaseUrl"
            name="baseUrl"
            type="url"
            inputMode="url"
            autoComplete="off"
            required
            value={baseUrl}
            onChange={(e) => onBaseUrlChange(e.target.value)}
            placeholder={s.phBaseUrl}
            aria-describedby="keyBaseUrlNote"
          />
          <p id="keyBaseUrlNote" className="text-muted-foreground">{s.baseUrlNote}</p>
        </div>
      )}
    </div>
  );
}
