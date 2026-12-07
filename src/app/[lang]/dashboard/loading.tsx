import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="dashboard-surface mx-auto max-w-7xl px-4 py-8" role="status" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="fuse-atelier-deck mb-6 overflow-hidden rounded-[1.5rem] border">
        <div className="flex flex-col gap-4 px-6 py-6 md:flex-row md:items-center md:justify-between md:px-8">
          <div className="space-y-2">
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <Skeleton className="h-11 w-40 rounded-lg" />
        </div>
        <div className="stage-ramp h-[2px] w-full" aria-hidden="true" />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card-elevated flex flex-col gap-4 rounded-[1.25rem] border border-[#67779B]/22 p-4">
            <Skeleton className="ml-auto size-11 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-14" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>

      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#67779B]/22 bg-[#EAE2D7] px-4 py-3 dark:bg-[#112250] md:flex-row md:flex-wrap md:items-center">
        <Skeleton className="h-10 w-full max-w-xs" />
        <Skeleton className="h-10 w-full md:w-56" />
        <Skeleton className="h-10 w-full md:w-56" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card-elevated flex flex-col gap-3 rounded-[1.75rem] border border-[#67779B]/22 p-3">
            <div className="rounded-[1.25rem] bg-muted/60 p-2 pt-3.5">
              <Skeleton className="aspect-[16/10] w-full rounded-[0.875rem]" />
            </div>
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
