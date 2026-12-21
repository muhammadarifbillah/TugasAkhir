import "@/components/dashboard/dashboard.css";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="dashboard-surface mx-auto max-w-7xl px-4 py-8" role="status" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="fuse-hero-banner mb-6 px-6 py-6 md:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-52 bg-[#F4F7F5]/20" />
            <Skeleton className="h-4 w-80 max-w-full bg-[#F4F7F5]/15" />
          </div>
          <Skeleton className="h-11 w-40 rounded-lg bg-[#02D564]/35" />
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="dashboard-stat">
            <div className="dashboard-stat-inner">
              <div className="fuse-card-header flex min-h-[3.375rem] items-center justify-between gap-2 px-4 py-2.5">
                <Skeleton className="h-3 w-20 bg-muted" />
                <Skeleton className="size-8 rounded-lg bg-[var(--accent-soft)]" />
              </div>
              <div className="flex flex-1 flex-col justify-center px-4 py-4">
                <Skeleton className="h-9 w-14 bg-secondary" />
              </div>
              <div className="min-h-[2.75rem] border-t border-dotted px-4 py-2 border-[var(--border-subtle)] bg-[var(--surface-sub)]">
                <Skeleton className="h-3 w-24 bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mb-6 flex flex-col gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-card px-4 py-3 md:flex-row md:flex-wrap md:items-center">
        <Skeleton className="h-10 w-full max-w-xs" />
        <Skeleton className="h-10 w-full md:w-56" />
        <Skeleton className="h-10 w-full md:w-56" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="project-card flex h-full flex-col gap-3"
          >
            <div className="project-card-bezel mb-6">
              <Skeleton className="aspect-[16/10] w-full rounded-[0.5rem]" />
            </div>
            <hr className="border-dotted border-border" aria-hidden="true" />
            <div className="space-y-2 px-1 pt-2">
              <Skeleton className="h-6 w-2/3" />
              <div className="flex gap-2">
                <Skeleton className="h-5 w-16 rounded-md" />
                <Skeleton className="h-5 w-20 rounded-md" />
              </div>
              <Skeleton className="mt-3 h-4 w-44" />
              <div className="flex gap-1.5 pt-2">
                {Array.from({ length: 5 }).map((_, j) => (
                  <Skeleton key={j} className="h-2 flex-1 rounded-full" />
                ))}
              </div>
              <div className="flex justify-end pt-2">
                <Skeleton className="h-11 w-32 rounded-md" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
