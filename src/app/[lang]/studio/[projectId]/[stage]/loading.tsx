import { Skeleton } from "@/components/ui/skeleton";

export default function StudioLoading() {
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col" role="status" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="flex items-center justify-between gap-3 border-b border-border/20 bg-background/90 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-5 w-14 rounded-md" />
        </div>
        <div className="hidden items-center gap-1.5 md:flex">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-24 rounded-md" />
          ))}
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(18rem,20rem)_minmax(0,1fr)] xl:grid-cols-[minmax(19rem,20rem)_minmax(0,1fr)_minmax(18rem,20rem)]">
        <div className="hidden flex-col gap-3 border-e bg-[#EAE2D7]/55 p-4 dark:bg-[#0A1533] md:flex">
          <Skeleton className="h-4 w-28" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
        <div className="flex flex-col gap-4 bg-[#FCF9F5] p-4 dark:bg-[#112250]">
          <Skeleton className="h-8 w-48 rounded-lg" />
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="mt-auto h-24 w-full rounded-xl" />
        </div>
        <div className="hidden flex-col gap-3 border-s bg-[#EAE2D7]/55 p-4 dark:bg-[#0A1533] xl:flex">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-28 w-full rounded-xl" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
