"use client";

import React, { useState, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, Star, TrendingUp, TrendingDown, X, SearchX } from "lucide-react";
import { clsx } from "clsx";
import type { MarketSymbol } from "@gorengan/shared";
import { useMarketStore, type MarketCategory } from "@/stores/marketStore";
import { useWatchlistStore } from "@/stores/watchlistStore";
import { prefetchCandles } from "@/features/chart";
import { formatPrice, formatPercent } from "@/utils/formatters";
import { formatFxPrice, isFxSymbol } from "@/features/forex";
import {
  formatEquityPrice,
  getSessionBadgeInfo,
  isUsEquitySymbol,
  isIdxEquitySymbol,
} from "@/features/equities";

import { useTranslation } from "@/features/i18n";
import { useClickOutside } from "@/hooks/useClickOutside";
import {
  deduplicateMarketSymbols,
  matchesMarketCategory,
  filterSymbolsByQuery,
  getSymbolSearchSuggestions,
} from "@/features/markets";

import { Skeleton } from "@/components/ui/skeleton";

interface WatchlistSidebarProps {
  isLoading?: boolean;
  symbols: MarketSymbol[];
  onSelectSymbol?: (symbolId: string) => void;
}

const CATEGORY_ACTIVE_COLORS: Record<string, string> = {
  all: "text-emerald-400",
  crypto: "text-emerald-400",
  fx: "text-blue-400",
  us_stocks: "text-cyan-400",
  idx_stocks: "text-amber-400",
};

function getWatchlistItemClass(isSelected: boolean, isUs: boolean, isId: boolean, isFx: boolean): string {
  if (!isSelected) return "hover:bg-white/[0.035] border-l-2 border-transparent";
  if (isUs) return "bg-cyan-500/[0.12] border-l-2 border-cyan-400 ";
  if (isId) return "bg-amber-500/[0.12] border-l-2 border-amber-400 ";
  if (isFx) return "bg-blue-500/[0.12] border-l-2 border-blue-400 ";
  return "bg-emerald-500/[0.12] border-l-2 border-emerald-400 ";
}

function getWatchlistSymbolColor(isSelected: boolean, isUs: boolean, isId: boolean, isFx: boolean): string {
  if (!isSelected) return "text-slate-200 group-hover:text-white";
  if (isUs) return "text-cyan-400";
  if (isId) return "text-amber-400";
  if (isFx) return "text-blue-400";
  return "text-emerald-400";
}

function getCategoryDotClass(isUs: boolean, isId: boolean, isFx: boolean): { dot: string; label: string } {
  if (isUs) return { dot: "bg-cyan-400", label: "US" };
  if (isId) return { dot: "bg-amber-400", label: "IDX" };
  if (isFx) return { dot: "bg-blue-400", label: "FX" };
  return { dot: "bg-emerald-400", label: "CRYPTO" };
}

function getWatchlistDirectionArrowClass(direction?: "up" | "down" | "neutral"): string {
  if (direction === "up") return "text-emerald-300 opacity-100 scale-100 drop-shadow-[0_0_6px_#3fdf97]";
  if (direction === "down") return "text-rose-300 opacity-100 scale-100 drop-shadow-[0_0_6px_#eb619f]";
  return "opacity-0 scale-50";
}

export function WatchlistSidebar({ symbols, onSelectSymbol, isLoading = false }: WatchlistSidebarProps) {
  const { dict, interpolate, locale } = useTranslation();
  const [search, setSearch] = useState("");
  const [committedSearch, setCommittedSearch] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<"favorites" | "all">("all");
  const [trendFilter, setTrendFilter] = useState<"all" | "gainers" | "losers">("all");

  const categories: { id: MarketCategory; label: string; shortLabel: string }[] = useMemo(() => [
    { id: "all", label: dict.watchlist.categories.all, shortLabel: dict.watchlist.categories.all },
    { id: "crypto", label: dict.watchlist.categories.crypto, shortLabel: "CRY" },
    { id: "fx", label: dict.watchlist.categories.fx, shortLabel: "FX" },
    { id: "us_stocks", label: dict.watchlist.categories.us, shortLabel: dict.watchlist.categories.us },
    { id: "idx_stocks", label: dict.watchlist.categories.idx, shortLabel: dict.watchlist.categories.idx },
  ], [dict]);

  const queryClient = useQueryClient();
  const tickers = useMarketStore((s) => s.tickers);
  const priceDirections = useMarketStore((s) => s.priceDirections);
  const selectedSymbol = useMarketStore((s) => s.selectedSymbol);
  const selectedTimeframe = useMarketStore((s) => s.selectedTimeframe);

  // Close suggestion dropdown on click outside
  useClickOutside(searchContainerRef, () => setIsDropdownOpen(false), isDropdownOpen);

  // Guarantee absolute uniqueness of symbols by ID to protect React reconciliation keys
  const uniqueSymbols = useMemo(() => deduplicateMarketSymbols(symbols), [symbols]);

  // Compute search suggestions across all symbols
  const suggestions = useMemo(
    () => getSymbolSearchSuggestions(uniqueSymbols, search, 6),
    [uniqueSymbols, search]
  );
  const setSelectedSymbol = useMarketStore((s) => s.setSelectedSymbol);
  const selectedCategory = useMarketStore((s) => s.selectedCategory);
  const setSelectedCategory = useMarketStore((s) => s.setSelectedCategory);

  const watchlist = useWatchlistStore((s) => s.watchlist);
  const watchlistSet = useMemo(() => new Set(watchlist), [watchlist]);
  const toggleWatchlist = useWatchlistStore((s) => s.toggleWatchlist);

  // 1. Filter symbols by category and search query (live search supported)
  const categoryMatchedSymbols = useMemo(() => {
    const matched = uniqueSymbols.filter((sym) => matchesMarketCategory(sym, selectedCategory));
    return filterSymbolsByQuery(matched, search.trim() || committedSearch.trim());
  }, [uniqueSymbols, search, committedSearch, selectedCategory]);

  // 2. Favorites subset for this active category/search
  const categoryFavorites = useMemo(() => {
    return categoryMatchedSymbols.filter((sym) => watchlistSet.has(sym.id));
  }, [categoryMatchedSymbols, watchlistSet]);

  // 3. Current active base list before trend filter (searching always searches all category symbols)
  const activeSearch = search.trim() || committedSearch.trim();
  const isSearching = activeSearch.length > 0;
  const baseSymbols = (tab === "favorites" && !isSearching) ? categoryFavorites : categoryMatchedSymbols;

  // 4. Trend counts (Gainers vs Losers)
  const { gainersCount, losersCount } = useMemo(() => {
    let g = 0;
    let l = 0;
    for (const sym of baseSymbols) {
      const chg = tickers[sym.id]?.changePercent24h ?? 0;
      if (chg > 0) g++;
      else if (chg < 0) l++;
    }
    return { gainersCount: g, losersCount: l };
  }, [baseSymbols, tickers]);

  // 5. Final displayed symbols with Gainers/Losers filtering and momentum sorting
  const displayedSymbols = useMemo(() => {
    if (trendFilter === "gainers") {
      return baseSymbols
        .filter((sym) => (tickers[sym.id]?.changePercent24h ?? 0) > 0)
        .sort((a, b) => {
          const chgA = tickers[a.id]?.changePercent24h ?? 0;
          const chgB = tickers[b.id]?.changePercent24h ?? 0;
          return chgB - chgA || a.id.localeCompare(b.id);
        });
    }
    if (trendFilter === "losers") {
      return baseSymbols
        .filter((sym) => (tickers[sym.id]?.changePercent24h ?? 0) < 0)
        .sort((a, b) => {
          const chgA = tickers[a.id]?.changePercent24h ?? 0;
          const chgB = tickers[b.id]?.changePercent24h ?? 0;
          return chgA - chgB || a.id.localeCompare(b.id);
        });
    }
    return baseSymbols;
  }, [baseSymbols, trendFilter, tickers]);

  const searchPlaceholder = useMemo(() => {
    switch (selectedCategory) {
      case "us_stocks":
        return `${dict.watchlist.categories.us}...`;
      case "idx_stocks":
        return `${dict.watchlist.categories.idx}...`;
      case "fx":
        return `${dict.watchlist.categories.fx}...`;
      case "crypto":
        return `${dict.watchlist.categories.crypto}...`;
      default:
        return dict.watchlist.searchPlaceholder;
    }
  }, [selectedCategory, dict]);

  const handleCategorySelect = (categoryId: MarketCategory) => {
    setSelectedCategory(categoryId);
    setSearch("");
    setCommittedSearch("");
    setIsDropdownOpen(false);
    setTrendFilter("all");
    setTab("all");
  };

  return (
    <div className="terminal-watchlist flex flex-col h-full bg-slate-900 font-mono select-none overflow-hidden min-h-0">
      {/* Compact 3-tier header (~100px total) */}
      <div className="p-2 border-b border-slate-700/70 bg-slate-900 space-y-1.5 shrink-0">
        {/* 1. Category Switcher (ALL | CRY | FX | US | IDX) */}
        <div className="grid grid-cols-5 gap-0.5 bg-slate-950 p-0.5 rounded-md border border-slate-700/80 text-[10px]">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                title={cat.label}
                onClick={() => handleCategorySelect(cat.id)}
                className={clsx(
                  "h-6 px-1 rounded transition-colors cursor-pointer flex items-center justify-center font-semibold tracking-tight border",
                  isActive
                    ? clsx(CATEGORY_ACTIVE_COLORS[cat.id] ?? "text-emerald-400", "bg-slate-800 border-slate-600/80")
                    : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
                )}
              >
                <span className="whitespace-nowrap text-[10px] leading-none">
                  {cat.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* 2. Search Input + Inline Favorites Toggle */}
        <div className="flex items-center gap-1">
          <div ref={searchContainerRef} className="relative flex-1 min-w-0">
            <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setIsDropdownOpen(true);
              }}
              onFocus={() => {
                if (search.trim().length > 0) setIsDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setCommittedSearch(search.trim());
                  setIsDropdownOpen(false);
                } else if (e.key === "Escape" && isDropdownOpen) {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDropdownOpen(false);
                }
              }}
              className={clsx(
                "w-full h-7 bg-slate-950 border border-slate-700/80 focus:border-amber-400/80 rounded-md pl-7 text-[11px] text-slate-100 placeholder-slate-500 focus:outline-hidden transition-colors",
                search ? "pr-6" : "pr-2"
              )}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearch("");
                  setCommittedSearch("");
                  setIsDropdownOpen(false);
                }}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
                title="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}

            {/* Suggestion Dropdown */}
            {isDropdownOpen && search.trim().length > 0 && (
              <div
                className="ui-pop-in absolute left-0 right-0 top-full mt-1 z-50 bg-slate-900 border border-slate-700 rounded-md shadow-2xl overflow-hidden font-mono text-left"
              >
                <div className="px-2 py-1 bg-slate-800/80 border-b border-slate-700/70 text-[9px] uppercase tracking-wider text-slate-400 font-semibold flex items-center justify-between">
                  <span>Matching</span>
                  <span>{suggestions.length}</span>
                </div>
                {suggestions.length === 0 ? (
                  <div className="p-2 text-center text-[11px] text-slate-400">
                    No match · Enter to filter
                  </div>
                ) : (
                  <div className="max-h-[220px] overflow-y-auto divide-y divide-white/[0.04]">
                    {suggestions.map((sym) => {
                      const ticker = tickers[sym.id];
                      const isPositive = (ticker?.changePercent24h ?? 0) >= 0;
                      return (
                        <button
                          key={sym.id}
                          type="button"
                          onClick={() => {
                            setSelectedSymbol(sym.id);
                            onSelectSymbol?.(sym.id);
                            setIsDropdownOpen(false);
                            setSearch("");
                            setCommittedSearch("");
                          }}
                          className="w-full text-left px-2 py-1.5 flex items-center justify-between gap-1.5 hover:bg-white/[0.05] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[11px] text-slate-100 truncate">{sym.id}</div>
                            {sym.name !== sym.id && (
                              <div className="text-[10px] text-slate-400 truncate">{sym.name}</div>
                            )}
                          </div>
                          <span
                            className={clsx(
                              "text-[10px] font-semibold tabular-nums shrink-0",
                              isPositive ? "text-emerald-400" : "text-rose-400"
                            )}
                          >
                            {formatPercent(ticker?.changePercent24h)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            aria-pressed={tab === "favorites"}
            title={`${dict.watchlist.tabs.favorites} (${categoryFavorites.length})`}
            onClick={() => setTab((prev) => (prev === "favorites" ? "all" : "favorites"))}
            className={clsx(
              "h-7 px-2 rounded-md border text-[10px] font-semibold transition-colors cursor-pointer flex items-center gap-1 shrink-0",
              tab === "favorites"
                ? "bg-amber-500/15 border-amber-500/45 text-amber-300"
                : "bg-slate-950 border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-600"
            )}
          >
            <Star className={clsx("w-3 h-3 shrink-0", tab === "favorites" ? "fill-amber-400 text-amber-400" : "text-slate-400")} />
            <span className="tabular-nums">{categoryFavorites.length}</span>
          </button>
        </div>

        {/* 3. Single-Row Trend Filter (All | ▲ Up | ▼ Down) */}
        <div className="grid grid-cols-3 gap-0.5 bg-slate-950 p-0.5 rounded-md border border-slate-700/80 text-[10px]">
          <button
            type="button"
            onClick={() => setTrendFilter("all")}
            className={clsx(
              "h-6 px-1 rounded transition-colors cursor-pointer flex items-center justify-center gap-1 border min-w-0",
              trendFilter === "all"
                ? "bg-slate-800 text-slate-100 border-slate-600/80 font-semibold"
                : "text-slate-400 border-transparent hover:text-slate-200 hover:bg-white/[0.04]"
            )}
          >
            <span className="truncate">{dict.watchlist.trendFilters.all}</span>
            <span className="tabular-nums text-slate-300">{baseSymbols.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setTrendFilter((prev) => (prev === "gainers" ? "all" : "gainers"))}
            title={dict.watchlist.trendFilters.gainers}
            className={clsx(
              "h-6 px-1 rounded transition-colors cursor-pointer flex items-center justify-center gap-1 border min-w-0",
              trendFilter === "gainers"
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/45 font-semibold"
                : "text-emerald-400/85 border-transparent hover:text-emerald-300 hover:bg-emerald-500/10"
            )}
          >
            <TrendingUp className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{gainersCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setTrendFilter((prev) => (prev === "losers" ? "all" : "losers"))}
            title={dict.watchlist.trendFilters.losers}
            className={clsx(
              "h-6 px-1 rounded transition-colors cursor-pointer flex items-center justify-center gap-1 border min-w-0",
              trendFilter === "losers"
                ? "bg-rose-500/15 text-rose-300 border-rose-500/45 font-semibold"
                : "text-rose-400/85 border-transparent hover:text-rose-300 hover:bg-rose-500/10"
            )}
          >
            <TrendingDown className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{losersCount}</span>
          </button>
        </div>
      </div>

      {/* Symbol List — Rendered cleanly without AnimatePresence layout shifts */}
      <div className="flex-1 overflow-y-auto divide-y divide-white/[0.04] no-scrollbar min-h-0">
        {isLoading && !symbols.length ? (
          <div role="status" aria-busy="true" aria-label="Loading watchlist" className="divide-y divide-white/[0.04]">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-2 px-2.5 py-2.5">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <Skeleton className="h-3.5 w-16" />
                  <Skeleton className="h-2.5 w-24" />
                </div>
                <div className="space-y-1.5 shrink-0 text-right">
                  <Skeleton className="h-3.5 w-14 ml-auto" />
                  <Skeleton className="h-2.5 w-10 ml-auto" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedSymbols.length === 0 ? (
          tab === "favorites" ? (
            <div className="p-6 text-center text-xs flex flex-col items-center justify-center gap-2 text-slate-400">
              <Star className="w-8 h-8 text-yellow-400/25 stroke-1" />
              <p className="font-semibold text-slate-300">
                {dict.watchlist.emptyFavorites.title}
              </p>
              <p className="text-[11px] text-slate-500 max-w-[200px]">
                {dict.watchlist.emptyFavorites.desc}
              </p>
              {categoryMatchedSymbols.length > 0 && (
                <button
                  onClick={() => setTab("all")}
                  className="mt-1 px-3 py-1 bg-white/[0.06] hover:bg-white/[0.1] text-emerald-400 rounded-md text-[11px] font-semibold transition-colors cursor-pointer border border-white/[0.09]"
                >
                  {dict.watchlist.tabs.all} ({categoryMatchedSymbols.length})
                </button>
              )}
            </div>
          ) : (
            <div className="p-6 text-center text-xs flex flex-col items-center justify-center gap-2 text-slate-400 font-mono">
              <SearchX className="w-8 h-8 text-slate-500 mb-1" />
              <p className="font-semibold text-slate-300">
                {trendFilter !== "all"
                  ? `No ${trendFilter.toUpperCase()} in this category`
                  : dict.watchlist.emptySearch.title}
              </p>
              <p className="text-[11px] text-slate-500 max-w-[200px]">
                {trendFilter !== "all"
                  ? `No markets matching ${trendFilter} right now.`
                  : activeSearch
                  ? interpolate(dict.watchlist.emptySearch.desc, { query: activeSearch })
                  : dict.marketTable.empty.desc}
              </p>
              {trendFilter !== "all" ? (
                <button
                  type="button"
                  onClick={() => setTrendFilter("all")}
                  className="mt-1 px-3 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-md text-[11px] font-semibold transition-colors cursor-pointer border border-emerald-500/25"
                >
                  Show All ({baseSymbols.length}) Markets
                </button>
              ) : activeSearch ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCommittedSearch("");
                  }}
                  className="mt-1 px-3 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-md text-[11px] font-semibold transition-colors cursor-pointer border border-emerald-500/25"
                >
                  Clear Search
                </button>
              ) : null}
            </div>
          )
        ) : (
          <div>
            {displayedSymbols.map((sym) => {
              const ticker = tickers[sym.id];
              const direction = priceDirections[sym.id] || "neutral";
              const isSelected = selectedSymbol === sym.id;
              const isStarred = watchlistSet.has(sym.id);
              const isPositive = (ticker?.changePercent24h ?? 0) >= 0;
              const isFx = sym.assetClass === "fx" || isFxSymbol(sym.id);
              const isUs = sym.assetClass === "us_stocks" || isUsEquitySymbol(sym.id);
              const isId = sym.assetClass === "idx_stocks" || isIdxEquitySymbol(sym.id);

              let formattedPrice = `$${formatPrice(ticker?.price)}`;
              if (isFx) {
                formattedPrice = formatFxPrice(ticker?.price, sym.id, sym.displayDecimals);
              } else if (isId) {
                formattedPrice = formatEquityPrice(ticker?.price, sym.id, "IDR");
              } else if (isUs) {
                formattedPrice = formatEquityPrice(ticker?.price, sym.id, "USD");
              }

              const badgeInfo =
                isUs || isId
                  ? getSessionBadgeInfo(ticker?.sessionState, ticker?.dataQuality, isUs, locale)
                  : null;

              return (
                <div
                  key={sym.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Show ${sym.name} chart`}
                  onMouseEnter={() => {
                    if (!isSelected) {
                      const targetTf =
                        (isFx || isUs || isId) &&
                        (selectedTimeframe === "1s" || selectedTimeframe === "5s" || selectedTimeframe === "15s")
                          ? "1m"
                          : selectedTimeframe;
                      prefetchCandles(queryClient, sym.id, targetTf);
                    }
                  }}
                  onClick={() => {
                    setSelectedSymbol(sym.id);
                    onSelectSymbol?.(sym.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedSymbol(sym.id);
                      onSelectSymbol?.(sym.id);
                    }
                  }}
                  className={clsx(
                    "px-2 py-1.5 flex items-center justify-between gap-1.5 cursor-pointer transition-colors duration-150 group",
                    getWatchlistItemClass(isSelected, isUs, isId, isFx)
                  )}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWatchlist(sym.id);
                      }}
                      aria-label={`${isStarred ? dict.watchlist.favoriteActions.remove : dict.watchlist.favoriteActions.add}: ${sym.id}`}
                      aria-pressed={isStarred}
                      className="cursor-pointer shrink-0 w-5 h-6 flex items-center justify-center rounded hover:bg-white/[0.06]"
                    >
                      <Star
                        className={clsx(
                          "w-3 h-3 transition-colors",
                          isStarred
                            ? "text-amber-400 fill-amber-400"
                            : "text-slate-600 opacity-60 group-hover:opacity-100 hover:text-slate-300"
                        )}
                      />
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {selectedCategory === "all" && (() => {
                          const catDot = getCategoryDotClass(isUs, isId, isFx);
                          return (
                            <span
                              title={catDot.label}
                              className={clsx("w-1.5 h-1.5 rounded-none shrink-0", catDot.dot)}
                            />
                          );
                        })()}
                        <span
                          className={clsx(
                            "font-semibold text-[11.5px] leading-tight truncate",
                            getWatchlistSymbolColor(isSelected, isUs, isId, isFx)
                          )}
                        >
                          {sym.id}
                        </span>
                        {sym.isTokenizedMetal && (
                          <span className="text-[8px] px-1 rounded bg-amber-950/70 text-amber-400 border border-amber-800/40 shrink-0">
                            AU
                          </span>
                        )}
                      </div>
                      {(sym.name && sym.name !== sym.id) || badgeInfo ? (
                        <div className="flex items-center gap-1 mt-0.5 min-w-0">
                          {sym.name && sym.name !== sym.id && (
                            <span className="text-[10px] text-slate-400 block leading-none truncate">
                              {sym.name}
                            </span>
                          )}
                          {badgeInfo && (
                            <span
                              className={clsx(
                                "text-[8px] font-semibold px-1 rounded border leading-tight shrink-0",
                                badgeInfo.colorClass
                              )}
                            >
                              {badgeInfo.label}
                            </span>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Price & Compact Percent */}
                  <div className="text-right shrink-0 pl-1">
                    <div
                      data-direction={direction}
                      className={clsx(
                        "text-[11.5px] font-semibold tabular-nums flex items-center justify-end gap-0.5 leading-tight font-mono transition-colors duration-200",
                        direction === "up" && "text-emerald-300",
                        direction === "down" && "text-rose-300",
                        direction === "neutral" && "text-slate-100"
                      )}
                    >
                      <span>{formattedPrice}</span>
                      <span
                        aria-hidden="true"
                        className={clsx(
                          "w-2 inline-flex items-center justify-center shrink-0 text-[7px] font-black leading-none transition-all duration-300",
                          getWatchlistDirectionArrowClass(direction)
                        )}
                      >
                        {direction === "down" ? "▼" : "▲"}
                      </span>
                    </div>

                    <div
                      className={clsx(
                        "text-[10px] font-medium tabular-nums leading-tight mt-0.5",
                        isPositive ? "text-emerald-400" : "text-rose-400"
                      )}
                    >
                      {formatPercent(ticker?.changePercent24h)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
