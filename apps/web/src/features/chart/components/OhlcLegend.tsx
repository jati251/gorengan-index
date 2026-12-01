"use client";

import React, { useImperativeHandle, useState, memo } from "react";
import { formatPrice, formatPercent, formatVolume } from "@/utils/formatters";
import { formatFxPrice, isFxSymbol } from "@/features/forex";
import { formatEquityPrice, isIdxEquitySymbol, isUsEquitySymbol } from "@/features/equities";
import type { Time } from "lightweight-charts";

export interface OhlcData {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  time: Time;
}

export interface OhlcLegendHandle {
  setHoveredCandle: (candle: OhlcData | null) => void;
  setLiveCandle: (candle: OhlcData | null) => void;
}

interface OhlcLegendProps {
  initialData: OhlcData | null;
  symbol: string;
  timeframe: string;
  showEma20: boolean;
  showEma50: boolean;
  showVolume: boolean;
  legendRef?: React.Ref<OhlcLegendHandle>;
}

function sameOhlc(a: OhlcData | null, b: OhlcData | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.close === b.close &&
    a.high === b.high &&
    a.low === b.low &&
    a.open === b.open &&
    a.volume === b.volume &&
    a.time === b.time
  );
}

export const OhlcLegend = memo(function OhlcLegend({
  initialData,
  symbol,
  timeframe,
  showEma20,
  showEma50,
  showVolume,
  legendRef,
}: OhlcLegendProps) {
  const [hoveredData, setHoveredData] = useState<OhlcData | null>(null);
  const [liveData, setLiveData] = useState<OhlcData | null>(null);

  useImperativeHandle(
    legendRef,
    () => ({
      setHoveredCandle: (next) => {
        setHoveredData((prev) => (sameOhlc(prev, next) ? prev : next));
      },
      setLiveCandle: (next) => {
        setLiveData((prev) => (sameOhlc(prev, next) ? prev : next));
      },
    }),
    []
  );

  const data = hoveredData ?? liveData ?? initialData;
  if (!data) return null;

  const isUp = data.close >= data.open;
  const changePercent =
    data.open > 0 ? ((data.close - data.open) / data.open) * 100 : 0;

  const isId = isIdxEquitySymbol(symbol);
  const isUs = isUsEquitySymbol(symbol);
  const isFx = !isId && !isUs && isFxSymbol(symbol);

  const formatVal = (val: number) => {
    if (isFx) return formatFxPrice(val, symbol);
    if (isId) return formatEquityPrice(val, symbol, "IDR");
    if (isUs) return formatEquityPrice(val, symbol, "USD");
    return `$${formatPrice(val)}`;
  };

  return (
    <div className="absolute top-2 left-2 right-16 sm:left-3 sm:right-20 z-20 w-fit max-w-[calc(100%-4.75rem)] sm:max-w-[calc(100%-6rem)] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px] sm:text-[11px] pointer-events-none bg-slate-950/90 backdrop-blur-xs px-2 py-1 rounded-[3px] border border-slate-700/80 shadow-lg">
      <div className="flex items-center gap-1.5 font-bold text-slate-200">
        <span>{symbol}</span>
        <span className="text-slate-500 font-normal">[{timeframe}]</span>
        {isFx && (
          <span className="text-[9px] text-cyan-400 font-semibold px-1 py-0.2 rounded bg-cyan-950/60 border border-cyan-800/40">
            MID
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-slate-500">O</span>
        <span className="text-slate-200 font-medium">{formatVal(data.open)}</span>

        <span className="text-slate-500">H</span>
        <span className="text-emerald-400 font-medium">{formatVal(data.high)}</span>

        <span className="text-slate-500">L</span>
        <span className="text-rose-400 font-medium">{formatVal(data.low)}</span>

        <span className="text-slate-500">C</span>
        <span className={isUp ? "text-emerald-400 font-semibold" : "text-rose-400 font-semibold"}>
          {formatVal(data.close)}
        </span>

        {!isFx && (
          <>
            <span className="text-slate-500">Vol</span>
            <span className="text-slate-300 font-medium">{formatVolume(data.volume)}</span>
          </>
        )}

        <span
          className={`font-semibold px-1 rounded text-[10px] ${
            isUp ? "bg-emerald-950/80 text-emerald-400" : "bg-rose-950/80 text-rose-400"
          }`}
        >
          {formatPercent(changePercent)}
        </span>
      </div>

      {/* Active Indicator tags in Legend */}
      <div className="hidden sm:flex items-center gap-2 border-l border-slate-800/80 pl-2">
        {showEma20 && <span className="text-amber-400 font-medium text-[10px]">EMA(20)</span>}
        {showEma50 && <span className="text-[#c3e6eb] font-medium text-[10px]">EMA(50)</span>}
        {!isFx && showVolume && <span className="text-slate-400 font-medium text-[10px]">VOL</span>}
      </div>
    </div>
  );
});
