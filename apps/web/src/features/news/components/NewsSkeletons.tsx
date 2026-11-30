import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton for the news feed panel (matches responsive 1/2-col grid). */
export function NewsFeedSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading news feed" className="grid grid-cols-1 xl:grid-cols-2 gap-px bg-white/[0.06]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex flex-col gap-1.5 px-2.5 py-2 bg-[#1a1d24]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-2.5 w-14" />
              <Skeleton className="h-2.5 w-10" />
            </div>
            <Skeleton className="h-2.5 w-10" />
          </div>
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3 w-3/4" />
          <div className="flex items-center gap-1.5">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-10" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Skeleton for the sentiment gauge. */
export function SentimentSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading sentiment" className="flex flex-col gap-1.5 p-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-3.5 w-3.5" />
          <Skeleton className="h-3 w-28" />
        </div>
        <Skeleton className="h-4 w-16" />
      </div>
      <Skeleton className="h-2 w-full rounded-full" />
      <div className="flex justify-between">
        <Skeleton className="h-2 w-16" />
        <Skeleton className="h-2 w-12" />
        <Skeleton className="h-2 w-20" />
      </div>
    </div>
  );
}
