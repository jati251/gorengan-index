"use client";

import React from "react";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Activity,
  Layers,
} from "lucide-react";
import { clsx } from "clsx";
import { useMarketStore } from "@/stores/marketStore";
import { formatPrice, formatVolume } from "@/utils/formatters";
import { formatFxPrice, isFxSymbol, getFxMetadata, formatPips } from "@/features/forex";
import { formatEquityPrice, isUsEquitySymbol, isIdxEquitySymbol } from "@/features/equities";
import { useTranslation } from "@/features/i18n";
import type { StatCardProps } from "../types";

function StatCard({ label, value, icon, accent = "slate", subtext }: StatCardProps) {
  const accentClasses = {
    emerald: "text-emerald-400 bg-slate-950/60 border-emerald-500/25",
    rose: "text-rose-400 bg-slate-950/60 border-rose-500/25",
    cyan: "text-cyan-400 bg-slate-950/60 border-cyan-500/25",
    amber: "text-amber-400 bg-slate-950/60 border-amber-500/25",
    slate: "text-slate-300 bg-slate-950/60 border-slate-700/70",
  };

  return (
    <div className={clsx("flex items-center gap-2 px-2.5 py-2 rounded-md border font-mono min-w-0", accentClasses[accent])}>
      <div className="shrink-0 opacity-85">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold truncate">
          {label}
        </div>
        <div className="text-sm font-bold tabular-nums truncate text-slate-100">{value}</div>
        {subtext && (
          <div className="text-[10px] text-slate-500 font-mono truncate">{subtext}</div>
        )}
      </div>
    </div>
  );
}

function formatAssetPrice(
  price: number | undefined,
  symbol: string,
  isFx: boolean,
  isId: boolean,
  isUs: boolean,
  fxDecimals?: number
): string {
  if (isFx) return formatFxPrice(price, symbol, fxDecimals);
  if (isId) return formatEquityPrice(price, symbol, "IDR");
  if (isUs) return formatEquityPrice(price, symbol, "USD");
  return `$${formatPrice(price)}`;
}

function getSpreadOrVolatility(
  isFx: boolean,
  ticker: { spreadPips?: number; spread?: number; high24h?: number; low24h?: number } | undefined,
  fxMeta?: { pipSize?: number }
): string {
  if (isFx) {
    if (ticker?.spreadPips != null) return `${ticker.spreadPips} pip`;
    return formatPips(ticker?.spread, fxMeta?.pipSize ?? 0.0001);
  }
  if (ticker?.high24h && ticker?.low24h) {
    return ((ticker.high24h - ticker.low24h) / ticker.low24h * 100).toFixed(2) + "%";
  }
  return "—";
}

const DIRECTION_ACCENTS: Record<string, "emerald" | "rose" | "cyan"> = {
  up: "emerald",
  down: "rose",
};

export function MarketStats() {
  const { dict } = useTranslation();
  const tickers = useMarketStore((s) => s.tickers);
  const selectedSymbol = useMarketStore((s) => s.selectedSymbol);
  const priceDirections = useMarketStore((s) => s.priceDirections);
  const direction = priceDirections[selectedSymbol] || "neutral";
  const ticker = tickers[selectedSymbol];

  const isFx = isFxSymbol(selectedSymbol);
  const fxMeta = getFxMetadata(selectedSymbol);
  const isUs = isUsEquitySymbol(selectedSymbol);
  const isId = isIdxEquitySymbol(selectedSymbol);

  const allTickers = Object.values(tickers);
  const gainersCount = allTickers.filter((t) => (t.changePercent24h ?? 0) > 0).length;
  const losersCount = allTickers.filter((t) => (t.changePercent24h ?? 0) < 0).length;

  const totalActive = gainersCount + losersCount;
  const gainersPercent = totalActive > 0 ? Math.round((gainersCount / totalActive) * 100) : 0;
  const losersPercent = 100 - gainersPercent;

  const priceFormatted = formatAssetPrice(ticker?.price, selectedSymbol, isFx, isId, isUs, fxMeta?.displayDecimals);
  const highFormatted = formatAssetPrice(ticker?.high24h, selectedSymbol, isFx, isId, isUs, fxMeta?.displayDecimals);
  const lowFormatted = formatAssetPrice(ticker?.low24h, selectedSymbol, isFx, isId, isUs, fxMeta?.displayDecimals);
  const spreadVal = getSpreadOrVolatility(isFx, ticker, fxMeta);
  const accent = DIRECTION_ACCENTS[direction] ?? "cyan";

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        <StatCard
          label={dict.marketStats.labels.price}
          value={priceFormatted}
          icon={<DollarSign className="w-3.5 h-3.5" />}
          accent={accent}
          subtext={selectedSymbol}
        />
        <StatCard
          label={isFx ? "Spread" : dict.marketStats.labels.spread24h}
          value={spreadVal}
          icon={<BarChart3 className="w-3.5 h-3.5" />}
          accent="amber"
          subtext={`H: ${highFormatted} / L: ${lowFormatted}`}
        />
        <StatCard
          label={dict.marketStats.labels.gainers}
          value={allTickers.length ? `${gainersCount}` : "—"}
          icon={<TrendingUp className="w-3.5 h-3.5" />}
          accent="emerald"
          subtext={`of ${allTickers.length}`}
        />
        <StatCard
          label={dict.marketStats.labels.losers}
          value={allTickers.length ? `${losersCount}` : "—"}
          icon={<TrendingDown className="w-3.5 h-3.5" />}
          accent="rose"
          subtext={`of ${allTickers.length}`}
        />
        <StatCard
          label={isFx ? "Venue" : dict.marketStats.labels.volume24h}
          value={isFx ? "Interbank" : formatVolume(ticker?.volume24h)}
          icon={<Activity className="w-3.5 h-3.5" />}
          accent="slate"
          subtext={isFx ? "Venues streaming" : selectedSymbol}
        />
        <StatCard
          label={dict.common.allMarkets}
          value={allTickers.length ? `${allTickers.length}` : "—"}
          icon={<Layers className="w-3.5 h-3.5" />}
          accent="slate"
          subtext="Active instruments"
        />
      </div>

      <div className="rounded-md border border-slate-700/70 bg-slate-950/60 p-2.5 font-mono">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 mb-1.5">
          <span>{dict.marketStats.labels.marketBreadth}</span>
          <span className="tabular-nums">{totalActive > 0 ? `${gainersCount} up / ${losersCount} down` : dict.landing.tape.waitingForPrice}</span>
        </div>
        {totalActive > 0 && <div className="flex h-1.5 rounded-full overflow-hidden bg-slate-800" role="img" aria-label={`${gainersPercent}% gainers, ${losersPercent}% losers`}>
          <div className="h-full bg-emerald-400" style={{ width: `${gainersPercent}%` }} />
          <div className="h-full bg-rose-400" style={{ width: `${losersPercent}%` }} />
        </div>}
      </div>
    </div>
  );
}
