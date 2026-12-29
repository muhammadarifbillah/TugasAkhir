import { MessageCircleQuestion } from "lucide-react";
import { StudioEmptyChamber } from "@/components/studio/studio-empty-chamber";
import type { Dictionary } from "@/lib/i18n";

/** The chat of a used brief before anything is said: what it is for, and questions to start from. */
export function StageOneChatEmpty({ dict, title, onAsk }: { dict: Dictionary; title: string; /** Puts a question in the composer; without it none can be sent now. */ onAsk?: (question: string) => void }) {
  const c = dict.studio.stageOneChat;
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4">
      <StudioEmptyChamber icon={MessageCircleQuestion} title={title} description={c.empty} compact />
      {onAsk && (
        <div className="w-full space-y-2 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{c.examplesTitle}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {c.examples.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => onAsk(question)}
                className="min-h-8 rounded-full border border-[var(--border-strong)] bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-[var(--accent-mid)] hover:bg-secondary hover:text-[var(--accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {question}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
