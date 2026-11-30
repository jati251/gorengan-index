"use client";

import React, { useMemo } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { clsx } from "clsx";
import { useMarketStore } from "@/stores/marketStore";
import {
  formatPrice,
  formatPercent,
  formatVolume,
  getDeviceTimezoneOffset,
} from "@/utils/formatters";
import { formatFxPrice, formatPips, isFxSymbol, getFxMetadata } from "@/features/forex";
import {
  formatEquityPrice,
  formatEquityVolume,
  getSessionBadgeInfo,
  isUsEquitySymbol,
  isIdxEquitySymbol,
  getEquityMetadata,
} from "@/features/equities";
import { TimeframeSelector } from "./TimeframeSelector";
import { useTranslation } from "@/features/i18n";

interface AssetBadgesProps {
  isUs: boolean;
  isId: boolean;
  isFx: boolean;
  eqMeta?: { exchange?: string };
  fxMeta?: { venueLabel?: string };
  tickerProvider?: string;
  equityBadgeInfo: { label: string; colorClass: string } | null;
}

function AssetBadges({
  isUs,
  isId,
  isFx,
  eqMeta,
  fxMeta,
  tickerProvider,
  equityBadgeInfo,
}: AssetBadgesProps) {
  if (isUs) {
    return (
      <>
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cyan-950/70 text-cyan-400 border border-cyan-800/50">
          US
        </span>
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800/80 text-cyan-300 border border-slate-700/50">
          {eqMeta?.exchange ?? "NASDAQ"}
        </span>
        {equityBadgeInfo && (
          <span className={clsx("text-[9px] font-bold px-1.5 py-0.5 rounded border tracking-wider", equityBadgeInfo.colorClass)}>
            {equityBadgeInfo.label}
          </span>
        )}
      </>
    );
  }

  if (isId) {
    return (
      <>
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-950/70 text-amber-400 border border-amber-800/50">
          IDX
        </span>
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800/80 text-amber-300 border border-slate-700/50">
          JAKARTA
        </span>
        {equityBadgeInfo && (
          <span className={clsx("text-[9px] font-bold px-1.5 py-0.5 rounded border tracking-wider", equityBadgeInfo.colorClass)}>
            {equityBadgeInfo.label}
          </span>
        )}
      </>
    );
  }

  if (isFx) {
    return (
      <>
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-950/70 text-blue-400 border border-blue-800/50">
          FOREX
        </span>
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800/80 text-cyan-400 border border-slate-700/50">
          MID
        </span>
        <span className="hidden sm:inline-flex text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
          {fxMeta?.venueLabel ?? tickerProvider ?? "Interbank"}
        </span>
      </>
    );
  }

  return (
    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800/80 text-emerald-400 border border-slate-700/50">
      SPOT
    </span>
  );
}

function getDirectionIndicatorClass(direction?: "up" | "down" | "neutral"): string {
  if (direction === "up") return "text-emerald-300 opacity-100 scale-100 drop-shadow-[0_0_6px_#3fdf97]";
  if (direction === "down") return "text-rose-300 opacity-100 scale-100 drop-shadow-[0_0_6px_#eb619f]";
  return "opacity-0 scale-50";
}

interface DynamicStatsHeaderProps {
  isEquity: boolean;
  isFx: boolean;
  isId: boolean;
  selectedSymbol: string;
  ticker?: {
    previousClose?: number;
    open24h?: number;
    high24h?: number;
    low24h?: number;
    volume24h?: number;
    sessionSegment?: string;
    bid?: number;
    ask?: number;
    sessionState?: string;
  };
  fxMeta?: { displayDecimals?: number };
  spreadDisplay: string;
  dict: ReturnType<typeof useTranslation>["dict"];
}

function DynamicStatsHeader({
  isEquity,
  isFx,
  isId,
  selectedSymbol,
  ticker,
  fxMeta,
  spreadDisplay,
  dict,
}: DynamicStatsHeaderProps) {
  if (isEquity) {
    return (
      <div className="hidden xl:flex items-center gap-4 text-xs text-slate-400 border-l border-slate-800/80 pl-4">
        <div>
          <span className="text-slate-500">{dict.chart.metrics.prevClose} </span>
          <span className="text-slate-200 font-medium tabular-nums">
            {formatEquityPrice(ticker?.previousClose ?? ticker?.open24h, selectedSymbol, isId ? "IDR" : "USD")}
          </span>
        </div>
        <div>
          <span className="text-slate-500">{dict.chart.metrics.dayHigh} </span>
          <span className="text-slate-200 font-medium tabular-nums">
            {formatEquityPrice(ticker?.high24h, selectedSymbol, isId ? "IDR" : "USD")}
          </span>
        </div>
        <div>
          <span className="text-slate-500">{dict.chart.metrics.dayLow} </span>
          <span className="text-slate-200 font-medium tabular-nums">
            {formatEquityPrice(ticker?.low24h, selectedSymbol, isId ? "IDR" : "USD")}
          </span>
        </div>
        <div>
          <span className="text-slate-500">{dict.chart.metrics.vol} </span>
          <span className="text-slate-200 font-medium tabular-nums">
            {formatEquityVolume(ticker?.volume24h)}
          </span>
        </div>
        {ticker?.sessionSegment && (
          <div className="flex items-center gap-1.5 pl-1">
            <span className="text-[10px] text-cyan-400 font-semibold px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-800/40 uppercase">
              {ticker.sessionSegment}
            </span>
          </div>
        )}
      </div>
    );
  }

  if (isFx) {
    return (
      <div className="hidden xl:flex items-center gap-4 text-xs text-slate-400 border-l border-slate-800/80 pl-4">
        <div>
          <span className="text-slate-500">{dict.chart.metrics.bid} </span>
          <span className="text-slate-200 font-medium tabular-nums">
            {formatFxPrice(ticker?.bid, selectedSymbol, fxMeta?.displayDecimals)}
          </span>
        </div>
        <div>
          <span className="text-slate-500">{dict.chart.metrics.ask} </span>
          <span className="text-slate-200 font-medium tabular-nums">
            {formatFxPrice(ticker?.ask, selectedSymbol, fxMeta?.displayDecimals)}
          </span>
        </div>
        <div>
          <span className="text-slate-500">{dict.chart.metrics.spread} </span>
          <span className="text-amber-400 font-semibold tabular-nums">
            {spreadDisplay}
          </span>
        </div>
        <div className="flex items-center gap-1.5 pl-1">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[10px] text-emerald-400 uppercase font-bold tracking-wider">
            {ticker?.sessionState ?? "LIVE"}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="hidden xl:flex items-center gap-4 text-xs text-slate-400 border-l border-slate-800/80 pl-4">
      <div>
        <span className="text-slate-500">{dict.chart.metrics.high24h} </span>
        <span className="text-slate-200 font-medium tabular-nums">
          ${formatPrice(ticker?.high24h)}
        </span>
      </div>
      <div>
        <span className="text-slate-500">{dict.chart.metrics.low24h} </span>
        <span className="text-slate-200 font-medium tabular-nums">
          ${formatPrice(ticker?.low24h)}
        </span>
      </div>
      <div>
        <span className="text-slate-500">{dict.marketTable.columns.volume24h}: </span>
        <span className="text-slate-200 font-medium tabular-nums">
          {formatVolume(ticker?.volume24h)}
        </span>
      </div>
    </div>
  );
}

export function ChartHeader() {
  const { dict, locale } = useTranslation();
  const selectedSymbol = useMarketStore((s) => s.selectedSymbol);
  const ticker = useMarketStore((s) => s.tickers[s.selectedSymbol]);
  const direction = useMarketStore((s) => s.priceDirections[s.selectedSymbol]);
  const selectedAssetClass = useMarketStore((s) => s.selectedAssetClass);

  const showEma20 = useMarketStore((s) => s.showEma20);
  const showEma50 = useMarketStore((s) => s.showEma50);
  const toggleEma20 = useMarketStore((s) => s.toggleEma20);
  const toggleEma50 = useMarketStore((s) => s.toggleEma50);

  const isUs = selectedAssetClass === "us_stocks" || isUsEquitySymbol(selectedSymbol);
  const isId = selectedAssetClass === "idx_stocks" || isIdxEquitySymbol(selectedSymbol);
  const isEquity = isUs || isId;
  const isFx = !isEquity && (selectedAssetClass === "fx" || isFxSymbol(selectedSymbol));

  const fxMeta = useMemo(() => (isFx ? getFxMetadata(selectedSymbol) : undefined), [selectedSymbol, isFx]);
  const eqMeta = useMemo(() => (isEquity ? getEquityMetadata(selectedSymbol) : undefined), [selectedSymbol, isEquity]);

  const hasChange = Number.isFinite(ticker?.changePercent24h);
  const isPositive = (ticker?.changePercent24h ?? 0) >= 0;

  // Format price appropriately depending on asset class
  let formattedPrice = `$${formatPrice(ticker?.price)}`;
  if (isFx) {
    formattedPrice = formatFxPrice(ticker?.price, selectedSymbol, fxMeta?.displayDecimals);
  } else if (isId) {
    formattedPrice = formatEquityPrice(ticker?.price, selectedSymbol, "IDR");
  } else if (isUs) {
    formattedPrice = formatEquityPrice(ticker?.price, selectedSymbol, "USD");
  }

  const pipSize = fxMeta?.pipSize ?? 0.0001;
  const spreadDisplay = ticker?.spreadPips != null
    ? `${ticker.spreadPips} pip`
    : formatPips(ticker?.spread, pipSize);

  const equityBadgeInfo = isEquity
    ? getSessionBadgeInfo(ticker?.sessionState, ticker?.dataQuality, isUs, locale)
    : null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-[#3c3f5f] border-b border-[#55607e] font-mono select-none">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {/* Symbol badge & provenance */}
        <div className="flex items-center gap-1.5">
          <span className="text-sm sm:text-base font-bold text-slate-100 tracking-tight">
            {selectedSymbol}
          </span>
          <AssetBadges
            isUs={isUs}
            isId={isId}
            isFx={isFx}
            eqMeta={eqMeta}
            fxMeta={fxMeta}
            tickerProvider={ticker?.provider}
            equityBadgeInfo={equityBadgeInfo}
          />
        </div>

        {/* Animated Live Price */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div
            data-direction={direction || "neutral"}
            className={clsx(
              "flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 rounded-lg border font-mono transition-all duration-300",
              direction === "up" && "cyber-glow-up",
              direction === "down" && "cyber-glow-down",
              (!direction || direction === "neutral") &&
                "bg-white/[0.03] border-white/[0.08] text-slate-100"
            )}
          >
            <span
              className={clsx(
                "text-lg sm:text-xl font-bold tabular-nums tracking-tight transition-colors duration-200",
                direction === "up" && "text-emerald-300 drop-shadow-[0_0_8px_rgba(63,223,151,0.95)]",
                direction === "down" && "text-rose-300 drop-shadow-[0_0_8px_rgba(235,97,159,0.95)]",
                (!direction || direction === "neutral") && "text-slate-100"
              )}
            >
              {formattedPrice}
            </span>
            <span
              aria-hidden="true"
              className={clsx(
                "w-3 h-3 inline-flex items-center justify-center shrink-0 text-[10px] font-black leading-none transition-all duration-300",
                getDirectionIndicatorClass(direction)
              )}
            >
              {direction === "down" ? "▼" : "▲"}
            </span>
          </div>

          <span
            className={clsx(
              "text-xs font-semibold px-1.5 sm:px-2 py-0.5 rounded-md border transition-all duration-200 flex items-center gap-1",
              !hasChange ? "text-slate-400 border-slate-700" : isPositive
                ? "bg-emerald-950/60 text-emerald-400 border-emerald-800/40 "
                : "bg-rose-950/60 text-rose-400 border-rose-800/40 "
            )}
          >
            {!hasChange ? null : isPositive ? (
              <TrendingUp className="w-3 h-3 text-emerald-400" />
            ) : (
              <TrendingDown className="w-3 h-3 text-rose-400" />
            )}
            <span>{formatPercent(ticker?.changePercent24h)}</span>
          </span>
        </div>

        {/* Dynamic Asset-Specific Stats Header */}
        <DynamicStatsHeader
          isEquity={isEquity}
          isFx={isFx}
          isId={isId}
          selectedSymbol={selectedSymbol}
          ticker={ticker}
          fxMeta={fxMeta}
          spreadDisplay={spreadDisplay}
          dict={dict}
        />
      </div>

      {/* Controls: Indicators + Resolution Selector + Timezone Pill */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {/* Indicator Toggles */}
        <div className="flex items-center gap-1 bg-[#2a2839] p-1 rounded-md border border-slate-800/80 text-[11px]">
          <button
            type="button"
            aria-pressed={showEma20}
            onClick={toggleEma20}
            className={clsx(
              "px-2 py-0.5 rounded transition-all cursor-pointer font-medium",
              showEma20
                ? "bg-[#f4c41b]/20 text-[#f4c41b] border border-[#f4c41b]/40 font-bold"
                : "text-slate-500 hover:text-slate-300"
            )}
          >
            EMA 20
          </button>
          <button
            type="button"
            aria-pressed={showEma50}
            onClick={toggleEma50}
            className={clsx(
              "px-2 py-0.5 rounded transition-all cursor-pointer font-medium",
              showEma50
                ? "bg-[#c3e6eb]/20 text-[#c3e6eb] border border-[#c3e6eb]/40 font-bold"
                : "text-slate-500 hover:text-slate-300"
            )}
          >
            EMA 50
          </button>
        </div>

        {/* Timeframe Selector */}
        <TimeframeSelector />

        {/* Local Device Timezone Pill */}
        <span
          suppressHydrationWarning
          className="hidden sm:inline-flex items-center text-[10px] text-slate-400 bg-slate-900/80 px-2 py-1 rounded border border-slate-800/80 font-mono"
        >
          {getDeviceTimezoneOffset()}
        </span>
      </div>
    </div>
  );
}
