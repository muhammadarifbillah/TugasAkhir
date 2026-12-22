import { CategoryIcon } from "@/components/site-art/category-icon";
import { recommendedLayout } from "@/lib/layout-styles";
import { previewRoles } from "@/lib/page-roles";
import type { CategoryId } from "@/lib/site-categories";
import { TEMPLATE_PAGE_IDS } from "@/lib/site-templates";
import { PagePattern, type Paint } from "./page-pattern";

const NEUTRAL: Paint = {
  panel: { background: "var(--surface-card)", border: "1px solid var(--border-subtle)", borderRadius: 4 },
  ink: "var(--border-strong)",
  muted: "var(--border-subtle)",
  accent: "var(--border-strong)",
  media: { background: "var(--surface-inset)", borderRadius: 3 },
  pill: true,
};

/**
 * Card art for a site type without photos: its starting pages as nav tabs over two of its own
 * pages (previewRoles) in the type's recommended layout style, in FUSE neutral tokens.
 */
export function TypeSkeleton({ category }: { category: CategoryId }) {
  const layout = recommendedLayout(category) ?? "auto";
  return (
    <span aria-hidden="true" data-type-skeleton="" className="flex h-full flex-col gap-1.5 p-2.5">
      <span className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1 text-muted-foreground">
        <CategoryIcon id={category} className="size-3.5" />
        <span className="ml-auto flex gap-1">
          {TEMPLATE_PAGE_IDS[category].map((page) => (
            <span key={page} data-skeleton-tab="" className="h-1 w-3 rounded-full bg-[var(--border-subtle)]" />
          ))}
        </span>
      </span>
      <span className="grid min-h-0 flex-1 grid-cols-2 gap-1.5">
        {previewRoles(category).map((role, i) => (
          <span key={i} className="flex min-h-0 flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-sub)] p-1">
            <PagePattern role={role} layout={layout} paint={NEUTRAL} />
          </span>
        ))}
      </span>
    </span>
  );
}
