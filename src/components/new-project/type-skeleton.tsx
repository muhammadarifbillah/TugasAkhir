import { CategoryIcon } from "@/components/site-art/category-icon";
import type { CategoryId } from "@/lib/site-categories";
import { TEMPLATE_PAGE_IDS } from "@/lib/site-templates";

/** Card art for a site type without photos: its starting pages as nav tabs over a page skeleton, in FUSE neutral tokens. */
export function TypeSkeleton({ category }: { category: CategoryId }) {
  return (
    <span aria-hidden="true" data-type-skeleton="" className="flex h-full flex-col gap-1.5 p-2.5">
      <span className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5">
        <span className="h-1.5 w-6 rounded-full bg-[var(--border-strong)]" />
        <span className="ml-auto flex gap-1">
          {TEMPLATE_PAGE_IDS[category].map((page) => (
            <span key={page} data-skeleton-tab="" className="h-1 w-3 rounded-full bg-[var(--border-subtle)]" />
          ))}
        </span>
      </span>
      <span className="flex flex-1 items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2">
        <span className="flex flex-1 flex-col gap-1">
          <span className="h-1.5 w-4/5 rounded-full bg-[var(--border-strong)]" />
          <span className="h-1.5 w-3/5 rounded-full bg-[var(--border-strong)]" />
          <span className="h-1 w-11/12 rounded-full bg-[var(--border-subtle)]" />
        </span>
        <span className="flex aspect-square h-full max-h-12 items-center justify-center rounded-md bg-[var(--surface-inset)] text-muted-foreground">
          <CategoryIcon id={category} className="size-5" />
        </span>
      </span>
      <span className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex flex-col gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5">
            <span className="h-1 w-4/5 rounded-full bg-[var(--border-strong)]" />
            <span className="h-1 w-1/2 rounded-full bg-[var(--border-subtle)]" />
          </span>
        ))}
      </span>
    </span>
  );
}
