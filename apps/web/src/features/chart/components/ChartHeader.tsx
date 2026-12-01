"use client";

import React, { useMemo } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { clsx } from "clsx";
import { useMarketStore } from "@/stores/marketStore";
import {
  formatPrice,
  formatPercent,
  formatVolume,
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
      <div className="chart-header-stats items-center gap-3 text-[11px] text-slate-400 border-l border-slate-700/70 pl-3">
        <div>
          <span className="text-slate-500">H </span>
          <span className="text-slate-200 font-medium tabular-nums">
            {formatEquityPrice(ticker?.high24h, selectedSymbol, isId ? "IDR" : "USD")}
          </span>
        </div>
        <div>
          <span className="text-slate-500">L </span>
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
      </div>
    );
  }

  if (isFx) {
    return (
      <div className="chart-header-stats items-center gap-3 text-[11px] text-slate-400 border-l border-slate-700/70 pl-3">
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
      </div>
    );
  }

  return (
    <div className="chart-header-stats items-center gap-3 text-[11px] text-slate-400 border-l border-slate-700/70 pl-3">
      <div>
        <span className="text-slate-500">H </span>
        <span className="text-slate-200 font-medium tabular-nums">
          ${formatPrice(ticker?.high24h)}
        </span>
      </div>
      <div>
        <span className="text-slate-500">L </span>
        <span className="text-slate-200 font-medium tabular-nums">
          ${formatPrice(ticker?.low24h)}
        </span>
      </div>
      <div>
        <span className="text-slate-500">Vol </span>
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
    <div className="chart-header-bar flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5 px-2.5 py-1.5 bg-slate-900 border-b border-slate-700/70 font-mono select-none">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        {/* Symbol badge & provenance */}
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] sm:text-sm font-bold text-slate-100 tracking-tight">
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

        {/* Live Price + 24h Delta */}
        <div className="flex items-center gap-1.5">
          <div
            data-direction={direction || "neutral"}
            className="flex items-center gap-0.5 font-mono transition-colors duration-200"
          >
            <span
              className={clsx(
                "text-base sm:text-[17px] font-bold tabular-nums tracking-tight transition-colors duration-200",
                direction === "up" && "text-emerald-300",
                direction === "down" && "text-rose-300",
                (!direction || direction === "neutral") && "text-slate-100"
              )}
            >
              {formattedPrice}
            </span>
            <span
              aria-hidden="true"
              className={clsx(
                "w-2.5 h-2.5 inline-flex items-center justify-center shrink-0 text-[9px] font-black leading-none transition-all duration-300",
                getDirectionIndicatorClass(direction)
              )}
            >
              {direction === "down" ? "▼" : "▲"}
            </span>
          </div>

          <span
            className={clsx(
              "text-[11px] font-semibold px-1.5 py-0.5 rounded border transition-colors duration-200 flex items-center gap-1 leading-none",
              !hasChange
                ? "text-slate-400 border-slate-700/70"
                : isPositive
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                  : "bg-rose-500/10 text-rose-400 border-rose-500/25"
            )}
          >
            {!hasChange ? null : isPositive ? (
              <TrendingUp className="w-2.5 h-2.5 text-emerald-400" />
            ) : (
              <TrendingDown className="w-2.5 h-2.5 text-rose-400" />
            )}
            <span className="tabular-nums">{formatPercent(ticker?.changePercent24h)}</span>
          </span>
        </div>

        {/* Dynamic Asset-Specific Stats Header (shown via container query) */}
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

      {/* Controls: Slim EMA Toggles + Resolution Selector */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-0.5 bg-slate-950/80 p-0.5 rounded-md border border-slate-700/80 text-[10.5px]">
          <button
            type="button"
            aria-pressed={showEma20}
            aria-label="Toggle EMA 20"
            title="EMA 20"
            onClick={toggleEma20}
            className={clsx(
              "h-6 px-1.5 rounded-[2px] transition-colors cursor-pointer font-medium flex items-center gap-1 border leading-none",
              showEma20
                ? "bg-amber-500/18 text-amber-300 border-amber-400/60 font-semibold shadow-[1px_1px_0_#05060c]"
                : "border-transparent text-slate-400 hover:text-slate-200"
            )}
          >
            <span className="w-1.5 h-1.5 rounded-none bg-amber-400" aria-hidden="true" />
            <span>E20</span>
          </button>
          <button
            type="button"
            aria-pressed={showEma50}
            aria-label="Toggle EMA 50"
            title="EMA 50"
            onClick={toggleEma50}
            className={clsx(
              "h-6 px-1.5 rounded-[2px] transition-colors cursor-pointer font-medium flex items-center gap-1 border leading-none",
              showEma50
                ? "bg-cyan-500/18 text-cyan-300 border-cyan-400/60 font-semibold shadow-[1px_1px_0_#05060c]"
                : "border-transparent text-slate-400 hover:text-slate-200"
            )}
          >
            <span className="w-1.5 h-1.5 rounded-none bg-cyan-400" aria-hidden="true" />
            <span>E50</span>
          </button>
        </div>

        <TimeframeSelector />
      </div>
    </div>
  );
}
