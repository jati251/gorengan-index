"use client";

import React, { useMemo } from "react";
import { clsx } from "clsx";
import { useQueryClient } from "@tanstack/react-query";
import type { Timeframe } from "@gorengan/shared";
import { useMarketStore } from "@/stores/marketStore";
import { prefetchCandles } from "../api/useCandlesQuery";

const TIMEFRAMES: { label: string; value: Timeframe }[] = [
  { label: "1s", value: "1s" },
  { label: "5s", value: "5s" },
  { label: "15s", value: "15s" },
  { label: "1m", value: "1m" },
  { label: "5m", value: "5m" },
  { label: "15m", value: "15m" },
  { label: "1h", value: "1h" },
  { label: "4h", value: "4h" },
  { label: "1d", value: "1d" },
];

export function TimeframeSelector() {
  const queryClient = useQueryClient();
  const selectedTimeframe = useMarketStore((s) => s.selectedTimeframe);
  const setSelectedTimeframe = useMarketStore((s) => s.setSelectedTimeframe);
  const selectedAssetClass = useMarketStore((s) => s.selectedAssetClass);
  const selectedSymbol = useMarketStore((s) => s.selectedSymbol);

  const isSubMinuteRestricted =
    selectedAssetClass === "fx" ||
    selectedAssetClass === "us_stocks" ||
    selectedAssetClass === "idx_stocks" ||
    !selectedSymbol.endsWith("USDT");

  const availableTimeframes = useMemo(() => {
    if (isSubMinuteRestricted) {
      // Sub-minute resolutions are disabled for Forex & Equities (1m minimum base resolution)
      return TIMEFRAMES.filter((tf) => !["1s", "5s", "15s"].includes(tf.value));
    }
    return TIMEFRAMES;
  }, [isSubMinuteRestricted]);

  return (
    <div className="flex max-w-full items-center gap-0.5 overflow-x-auto bg-slate-950/80 p-0.5 rounded-md border border-slate-700/80 no-scrollbar">
      {availableTimeframes.map((tf) => {
        const isSelected = selectedTimeframe === tf.value;
        const isSubMinute = ["1s", "5s", "15s"].includes(tf.value);

        return (
          <button
            key={tf.value}
            type="button"
            aria-pressed={isSelected}
            onMouseEnter={() => {
              if (!isSelected) {
                prefetchCandles(queryClient, selectedSymbol, tf.value);
              }
            }}
            onFocus={() => {
              if (!isSelected) {
                prefetchCandles(queryClient, selectedSymbol, tf.value);
              }
            }}
            onClick={() => setSelectedTimeframe(tf.value)}
            className={clsx(
              "relative shrink-0 h-6 px-1.5 sm:px-2 text-[11px] font-mono rounded-[2px] transition-colors cursor-pointer select-none border leading-none flex items-center justify-center",
              isSelected
                ? isSubMinute
                  ? "text-emerald-300 font-bold bg-emerald-500/20 border-emerald-400/60 shadow-[1px_1px_0_#05060c]"
                  : "text-slate-950 font-bold bg-amber-400 border-amber-300 shadow-[1px_1px_0_#7a4408]"
                : isSubMinute
                  ? "border-transparent text-emerald-400/75 hover:text-emerald-300 hover:bg-white/[0.04]"
                  : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
            )}
          >
            <span className="relative z-10">{tf.label}</span>
          </button>
        );
      })}
    </div>
  );
}
