import "@/components/dashboard/dashboard.css";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="dashboard-surface mx-auto max-w-7xl px-4 py-8" role="status" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="fuse-framed-shell mb-6 border-[#7A5A22]/52 bg-[#E0C58E] p-[3px] shadow-[0_2px_4px_rgb(17_34_80/0.08),0_16px_32px_-18px_rgb(17_34_80/0.28)] dark:border-[#F0DCAD]/45 dark:bg-[#E0C58E] dark:p-[2px] dark:shadow-[0_20px_42px_-20px_rgb(10_21_51/0.92)]">
        <div className="fuse-framed-inner flex flex-col gap-4 rounded-[11px] border-[#7A5A22]/40 bg-[#112250] bg-[linear-gradient(135deg,#112250_0%,#1C3163_72%,#3B507D_100%)] px-6 py-6 dark:rounded-[12px] dark:border-[#0A1533]/65 dark:bg-[#112250] dark:bg-[linear-gradient(135deg,#3B507D_0%,#1C3163_48%,#112250_100%)] md:flex-row md:items-center md:justify-between md:px-8">
          <div className="space-y-2">
            <Skeleton className="h-8 w-52 bg-[#FCF9F5]/20" />
            <Skeleton className="h-4 w-80 max-w-full bg-[#FCF9F5]/15" />
          </div>
          <Skeleton className="h-11 w-40 rounded-lg bg-[#E0C58E]/35" />
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="dashboard-stat">
            <div className="dashboard-stat-inner">
              <div className="flex min-h-[3.375rem] items-center justify-between gap-2 border-b-2 border-[#E0C58E] bg-[#3B507D] px-4 py-2.5 dark:border-[#E0C58E] dark:bg-[linear-gradient(90deg,#112250_0%,#3B507D_100%)]">
                <Skeleton className="h-3 w-20 bg-[#FCF9F5]/25" />
                <Skeleton className="size-8 rounded-lg bg-[#E0C58E]/40" />
              </div>
              <div className="flex flex-1 flex-col justify-center px-4 py-4">
                <Skeleton className="h-9 w-14 dark:bg-[#112250]/18" />
              </div>
              <div className="min-h-[2.75rem] border-t border-dotted border-[#3B507D]/30 bg-[#EAE2D7]/55 px-4 py-2 dark:border-[#7A5A22]/40 dark:bg-[#EAE2D7]">
                <Skeleton className="h-3 w-24 dark:bg-[#3B507D]/25" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mb-6 flex flex-col gap-3 rounded-[14px] border-2 border-[#E0C58E] bg-[#FCF9F5] px-4 py-3 shadow-[0_0_0_1px_rgb(122_90_34/0.26),0_12px_24px_-16px_rgb(17_34_80/0.22)] dark:border-[#E0C58E] dark:bg-[#1C3163] md:flex-row md:flex-wrap md:items-center">
        <Skeleton className="h-10 w-full max-w-xs" />
        <Skeleton className="h-10 w-full md:w-56" />
        <Skeleton className="h-10 w-full md:w-56" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="card-elevated flex flex-col gap-3 rounded-[1rem] border-2 border-[#E0C58E] bg-[#FCF9F5] p-3 dark:border-[#E0C58E] dark:bg-[#112250]"
          >
            <div className="rounded-[0.75rem] border border-[#E0C58E]/85 bg-[#FCF9F5] p-2 pt-3.5 dark:border-[#E0C58E] dark:bg-[#F5F0EA]">
              <Skeleton className="aspect-[16/10] w-full rounded-[0.5rem]" />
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
