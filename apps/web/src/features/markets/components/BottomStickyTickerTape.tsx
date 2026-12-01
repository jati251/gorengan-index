"use client";

import React, { useEffect, useState, useMemo } from "react";
import { clsx } from "clsx";
import { ChevronUp, X } from "lucide-react";
import { useMarketStore, type PriceDirection } from "@/stores/marketStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { formatPrice, formatPercent } from "@/utils/formatters";
import { formatFxPrice, isFxSymbol } from "@/features/forex";
import { formatEquityPrice, isUsEquitySymbol, isIdxEquitySymbol } from "@/features/equities";
import { DEFAULT_SYMBOLS, type MarketSymbol, type MarketTicker } from "@gorengan/shared";

interface TapeItemProps {
  symbol: MarketSymbol;
  ticker?: MarketTicker;
  direction: PriceDirection;
  selected: boolean;
  copy: number;
  onSelect: (symbol: string) => void;
}

function formatTapeSymbol(symbolId: string): string {
  if (symbolId.endsWith("-USDT")) return symbolId.slice(0, -5);
  if (symbolId.startsWith("US:") || symbolId.startsWith("ID:")) return symbolId.slice(3);
  return symbolId;
}

function getTapeDotClass(isUs: boolean, isId: boolean, isFx: boolean): string {
  if (isUs) return "bg-cyan-400";
  if (isId) return "bg-amber-400";
  if (isFx) return "bg-blue-400";
  return "bg-emerald-400";
}

function formatTapePrice(
  price: number | undefined,
  symbolId: string,
  isFx: boolean,
  isId: boolean,
  isUs: boolean
): string {
  if (price == null || !Number.isFinite(price) || price <= 0) return "--";
  if (isFx) return formatFxPrice(price, symbolId);
  if (isId) return formatEquityPrice(price, symbolId, "IDR");
  if (isUs) return formatEquityPrice(price, symbolId, "USD");
  return `$${formatPrice(price)}`;
}

function getTapeDirectionColor(direction?: "up" | "down" | "neutral"): string {
  if (direction === "up") return "text-emerald-300";
  if (direction === "down") return "text-rose-300";
  return "text-slate-100";
}

const TapeItem = React.memo(function TapeItem({
  symbol,
  ticker,
  direction,
  selected,
  copy,
  onSelect,
}: TapeItemProps) {
  const isPositive = (ticker?.changePercent24h ?? 0) >= 0;
  const isFx = isFxSymbol(symbol.id);
  const isUs = isUsEquitySymbol(symbol.id);
  const isId = isIdxEquitySymbol(symbol.id);

  const priceFormatted = formatTapePrice(ticker?.price, symbol.id, isFx, isId, isUs);
  const displaySymbol = formatTapeSymbol(symbol.id);

  return (
    <button
      type="button"
      tabIndex={copy === 0 ? 0 : -1}
      onClick={() => onSelect(symbol.id)}
      className={clsx(
        "relative flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] cursor-pointer shrink-0 border font-mono transition-colors duration-150 whitespace-nowrap",
        selected
          ? "bg-amber-500/12 border-amber-500/40 text-amber-300"
          : "bg-transparent hover:bg-white/[0.05] border-transparent hover:border-slate-700/80 text-slate-300"
      )}
      title={`Select ${symbol.id}`}
    >
      <span className={clsx("w-1.5 h-1.5 rounded-none shrink-0", getTapeDotClass(isUs, isId, isFx))} aria-hidden="true" />
      <span className="font-semibold text-slate-200">{displaySymbol}</span>
      <span className={clsx("font-medium tabular-nums transition-colors duration-150", getTapeDirectionColor(direction))}>
        {priceFormatted}
      </span>
      <span
        className={clsx(
          "font-semibold tabular-nums text-[10px]",
          isPositive ? "text-emerald-400" : "text-rose-400"
        )}
      >
        {ticker ? formatPercent(ticker.changePercent24h) : "0.00%"}
      </span>
    </button>
  );
});

export function BottomStickyTickerTape() {
  const [market, setMarket] = useState(() => {
    const state = useMarketStore.getState();
    return { tickers: state.tickers, priceDirections: state.priceDirections };
  });
  const { tickers, priceDirections } = market;
  const selectedSymbol = useMarketStore((s) => s.selectedSymbol);
  const setSelectedSymbol = useMarketStore((s) => s.setSelectedSymbol);
  const showTickerTape = useWorkspaceStore((s) => s.showTickerTape);
  const toggleTickerTape = useWorkspaceStore((s) => s.toggleTickerTape);
  const [isPaused, setIsPaused] = useState(false);

  // Throttle store updates to 250ms and pause while tab is backgrounded
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const syncLatest = () => {
      const latest = useMarketStore.getState();
      setMarket({ tickers: latest.tickers, priceDirections: latest.priceDirections });
    };
    const unsubscribe = useMarketStore.subscribe((state, previous) => {
      if (document.hidden) return;
      if (state.tickers === previous.tickers && state.priceDirections === previous.priceDirections) return;
      if (timer) return;
      timer = setTimeout(() => {
        if (!document.hidden) syncLatest();
        timer = undefined;
      }, 250);
    });
    const onVisibility = () => {
      if (!document.hidden) syncLatest();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Curate 40 prominent items across crypto, forex, US, and IDX equities
  const symbols = useMemo(() => {
    const TAPE_TOP_IDS = new Set([
      "BTC-USDT", "ETH-USDT", "SOL-USDT", "BNB-USDT", "XRP-USDT", "DOGE-USDT",
      "ADA-USDT", "AVAX-USDT", "LINK-USDT", "SUI-USDT", "NEAR-USDT", "PEPE-USDT",
      "SHIB-USDT", "DOT-USDT", "LTC-USDT", "PAXG-USDT",
      "EUR-USD", "GBP-USD", "USD-JPY", "AUD-USD", "USD-CAD", "USD-CHF", "USD-IDR", "EUR-JPY",
      "US:AAPL", "US:NVDA", "US:MSFT", "US:AMZN", "US:GOOGL", "US:META", "US:TSLA", "US:AMD",
      "ID:BBCA", "ID:BBRI", "ID:BMRI", "ID:BBNI", "ID:ASII", "ID:TLKM", "ID:ICBP", "ID:AMMN",
    ]);
    const curated = DEFAULT_SYMBOLS.filter((sym) => TAPE_TOP_IDS.has(sym.id));
    return curated.length > 0 ? curated : DEFAULT_SYMBOLS.slice(0, 40);
  }, []);

  if (!showTickerTape) {
    return (
      <button
        type="button"
        onClick={toggleTickerTape}
        aria-label="Show ticker tape"
        className="ticker-restore-pill hidden md:inline-flex items-center gap-1 fixed bottom-2 right-3 z-40 px-2 py-1 rounded-md border border-slate-700/80 bg-slate-900/95 text-[10px] font-mono text-slate-400 hover:text-amber-300 hover:border-amber-500/40 transition-colors cursor-pointer"
      >
        <ChevronUp className="w-3 h-3" aria-hidden="true" />
        <span>Ticker</span>
      </button>
    );
  }

  return (
    <div
      aria-label="Real-time Market Ticker Tape"
      className="ticker-tape-bar fixed bottom-0 left-0 right-0 z-40 h-[30px] bg-slate-950/95 backdrop-blur-sm border-t border-slate-700/70 hidden md:flex items-center font-mono select-none overflow-hidden transform-gpu [transform:translateZ(0)]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="relative flex-1 w-full overflow-hidden h-full flex items-center">
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-10 bg-gradient-to-r from-slate-950 via-slate-950/80 to-transparent z-10" />

        <div
          className={clsx("tape-marquee-track", isPaused && "is-paused")}
          style={{
            WebkitBackfaceVisibility: "hidden",
            backfaceVisibility: "hidden",
          }}
        >
          {([0, 1] as const).map((copy) => (
            <div
              key={copy}
              aria-hidden={copy === 1 ? true : undefined}
              className="flex shrink-0 items-center gap-1 pr-1 divide-x divide-slate-800/80"
            >
              {symbols.map((sym) => (
                <TapeItem
                  key={sym.id}
                  symbol={sym}
                  ticker={tickers[sym.id]}
                  direction={priceDirections[sym.id] || "neutral"}
                  selected={sym.id === selectedSymbol}
                  copy={copy}
                  onSelect={setSelectedSymbol}
                />
              ))}
            </div>
          ))}
        </div>

        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-slate-950 via-slate-950/80 to-transparent z-10" />
      </div>

      <button
        type="button"
        onClick={toggleTickerTape}
        aria-label="Hide ticker tape"
        title="Hide ticker tape"
        className="relative z-20 h-full px-2 border-l border-slate-700/70 bg-slate-950 text-slate-500 hover:text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer flex items-center justify-center shrink-0"
      >
        <X className="w-3 h-3" aria-hidden="true" />
      </button>
    </div>
  );
}
