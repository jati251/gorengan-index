import React from "react";
import { clsx } from "clsx";

interface SkeletonProps {
  className?: string;
  style?: React.CSSProperties;
}

/** Unified shimmer block for all loading states across the app. */
export function Skeleton({ className, style }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      style={style}
      className={clsx(
        "relative overflow-hidden rounded bg-[#222633] border border-white/[0.04]",
        "before:absolute before:inset-0 before:-translate-x-full",
        "before:animate-[shimmer_1.6s_infinite] motion-reduce:before:animate-none",
        "before:bg-gradient-to-r before:from-transparent before:via-white/[0.08] before:to-transparent",
        className
      )}
    />
  );
}

/** Unified compact inline loading status indicator (replaces ad-hoc spinners/dots/EKG). */
export function LoadingStatus({ label, className }: { label: string; className?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={clsx("inline-flex items-center gap-2 text-xs font-mono text-amber-300", className)}
    >
      <span className="data-state-blocks shrink-0" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>{label}</span>
    </div>
  );
}

interface PanelSkeletonProps {
  cards?: number;
  rows?: number;
  label?: string;
  className?: string;
}

/** Unified panel skeleton matching compact KPI cards + tabular/list rows. */
export function PanelSkeleton({
  cards = 4,
  rows = 4,
  label,
  className,
}: PanelSkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label ?? "Loading panel"}
      className={clsx("desk-panel p-3 space-y-3", className)}
    >
      {label ? (
        <LoadingStatus label={label} />
      ) : (
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-6 w-20" />
        </div>
      )}

      {cards > 0 && (
        <div
          className={clsx(
            "grid gap-2",
            cards <= 2 ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"
          )}
        >
          {Array.from({ length: cards }).map((_, i) => (
            <div
              key={i}
              className="p-2.5 border border-white/[0.06] bg-[#14161c]/70 space-y-2 rounded"
            >
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-2.5 w-20" />
            </div>
          ))}
        </div>
      )}

      {rows > 0 && (
        <div className="space-y-1.5">
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-3 p-2 border border-white/[0.05] bg-[#14161c]/50 rounded"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Skeleton className="h-3.5 w-20 shrink-0" />
                <Skeleton className="h-3 w-36 max-w-full" />
              </div>
              <Skeleton className="h-3.5 w-16 shrink-0" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
