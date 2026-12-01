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

function getCategoryBadgeInfo(isUs: boolean, isId: boolean, isFx: boolean) {
  if (isUs) return { label: "US", colorClass: "bg-cyan-950/60 text-cyan-400 border-cyan-800/40" };
  if (isId) return { label: "IDX", colorClass: "bg-amber-950/60 text-amber-400 border-amber-800/40" };
  if (isFx) return { label: "FX", colorClass: "bg-blue-950/60 text-blue-400 border-blue-800/40" };
  return { label: "CRYPTO", colorClass: "bg-emerald-950/60 text-emerald-400 border-emerald-800/40" };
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

  const categories: { id: MarketCategory; label: string }[] = useMemo(() => [
    { id: "all", label: dict.watchlist.categories.all },
    { id: "crypto", label: dict.watchlist.categories.crypto },
    { id: "fx", label: dict.watchlist.categories.fx },
    { id: "us_stocks", label: dict.watchlist.categories.us },
    { id: "idx_stocks", label: dict.watchlist.categories.idx },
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
    <div className="terminal-watchlist flex flex-col h-full bg-[#3c3f5f] font-mono select-none overflow-hidden min-h-0">
      {/* 1. Category Switcher (ALL | CRYPTO | FOREX | US | IDX) */}
      <div className="p-2.5 border-b border-slate-700/80 bg-slate-950/30 space-y-2 shrink-0">
        <div className="flex items-center gap-0.5 bg-slate-950 p-0.5 rounded-[4px] border border-slate-700/90 text-[10px]">
          {categories.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySelect(cat.id)}
                className={clsx(
                  "flex-auto py-1.5 px-1.5 rounded-[3px] transition-all cursor-pointer flex items-center justify-center font-bold tracking-tight text-center border",
                  isActive
                    ? clsx(CATEGORY_ACTIVE_COLORS[cat.id] ?? "text-emerald-400", "bg-slate-800 border-slate-600 shadow-[1px_1px_0_#05060c]")
                    : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
                )}
              >
                <span className="flex items-center justify-center whitespace-nowrap text-[10px]">
                  {cat.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input with Suggestion Dropdown */}
        <div ref={searchContainerRef} className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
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
              "w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-[4px] py-1.5 pl-8 text-xs text-slate-100 placeholder-slate-500 focus:outline-hidden transition-all",
              search ? "pr-14" : "pr-2.5"
            )}
          />
          {search && (
            <div className="absolute right-2 top-2 flex items-center gap-1.5">
              <span className="text-[9px] font-mono text-emerald-400/80 bg-emerald-500/10 border border-emerald-500/25 px-1 rounded">
                ↵
              </span>
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearch("");
                  setCommittedSearch("");
                  setIsDropdownOpen(false);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Suggestion Dropdown */}
          {isDropdownOpen && search.trim().length > 0 && (
            <div
              className="ui-pop-in absolute left-0 right-0 top-full mt-1 z-50 bg-[#2a2839] border border-white/[0.14] rounded-lg shadow-2xl backdrop-blur-xl overflow-hidden font-mono text-left"
            >
                <div className="px-2.5 py-1 bg-[#3c3f5f]/90 border-b border-white/[0.08] text-[9px] uppercase tracking-wider text-slate-400 font-semibold flex items-center justify-between">
                  <span>Matching Markets</span>
                  <span>{suggestions.length} results</span>
                </div>
                {suggestions.length === 0 ? (
                  <div className="p-2.5 text-center text-xs text-slate-400 italic">
                    No matching symbol · Press Enter to search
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
                          className="w-full text-left px-2.5 py-1.5 flex items-center justify-between gap-1.5 hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-emerald-300">{sym.id}</div>
                            <div className="text-[10px] text-slate-400 truncate">{sym.name}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={clsx(
                                "text-[10px] px-1 py-0.2 rounded font-semibold tabular-nums",
                                isPositive ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
                              )}
                            >
                              {formatPercent(ticker?.changePercent24h)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
          )}
        </div>

        {/* Watchlist & All Tabs */}
        <div className="grid grid-cols-2 gap-1 bg-slate-950 p-0.5 rounded-[4px] border border-slate-700/90 text-[11px]">
          <button
            type="button"
            onClick={() => setTab("favorites")}
            className={clsx(
              "py-1.5 px-1.5 rounded-[3px] transition-all cursor-pointer flex items-center justify-center gap-1.5 border",
              tab === "favorites"
                ? "bg-slate-800 border-slate-600 text-amber-400 font-bold shadow-[1px_1px_0_#05060c]"
                : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
            )}
          >
            <Star className="w-3 h-3 shrink-0 fill-current text-amber-400" />
            <span className="truncate">{dict.watchlist.tabs.favorites} ({categoryFavorites.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("all")}
            className={clsx(
              "py-1.5 px-1.5 rounded-[3px] transition-all cursor-pointer flex items-center justify-center border",
              tab === "all"
                ? "bg-slate-800 border-slate-600 text-emerald-400 font-bold shadow-[1px_1px_0_#05060c]"
                : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]"
            )}
          >
            <span className="truncate">{dict.watchlist.tabs.all} ({categoryMatchedSymbols.length})</span>
          </button>
        </div>

        {/* Trend Filter (ALL | GAINERS | LOSERS) — stacked label + count for zero collision */}
        <div className="grid grid-cols-3 gap-1 bg-slate-950 p-0.5 rounded-[4px] border border-slate-700/90">
          <button
            type="button"
            onClick={() => setTrendFilter("all")}
            className={clsx(
              "py-1.5 px-1 rounded-[3px] transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 border min-w-0",
              trendFilter === "all"
                ? "bg-slate-800 text-slate-100 border-slate-600 shadow-[1px_1px_0_#05060c]"
                : "text-slate-400 border-transparent hover:text-slate-200 hover:bg-white/[0.04]"
            )}
          >
            <span className="text-[9px] uppercase tracking-wider leading-none font-semibold">{dict.watchlist.trendFilters.all}</span>
            <span className="text-[10.5px] font-bold tabular-nums leading-none">{baseSymbols.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setTrendFilter((prev) => (prev === "gainers" ? "all" : "gainers"))}
            className={clsx(
              "py-1.5 px-1 rounded-[3px] transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 border min-w-0",
              trendFilter === "gainers"
                ? "bg-emerald-500/18 text-emerald-300 border-emerald-500/45 shadow-[1px_1px_0_#05060c]"
                : "text-emerald-400/85 border-transparent hover:text-emerald-300 hover:bg-emerald-500/10"
            )}
          >
            <span className="flex items-center gap-0.5 text-[9px] uppercase tracking-wider leading-none font-semibold">
              <TrendingUp className="w-2.5 h-2.5 shrink-0" />
              {dict.watchlist.trendFilters.gainers}
            </span>
            <span className="text-[10.5px] font-bold tabular-nums leading-none">{gainersCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setTrendFilter((prev) => (prev === "losers" ? "all" : "losers"))}
            className={clsx(
              "py-1.5 px-1 rounded-[3px] transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 border min-w-0",
              trendFilter === "losers"
                ? "bg-rose-500/18 text-rose-300 border-rose-500/45 shadow-[1px_1px_0_#05060c]"
                : "text-rose-400/85 border-transparent hover:text-rose-300 hover:bg-rose-500/10"
            )}
          >
            <span className="flex items-center gap-0.5 text-[9px] uppercase tracking-wider leading-none font-semibold">
              <TrendingDown className="w-2.5 h-2.5 shrink-0" />
              {dict.watchlist.trendFilters.losers}
            </span>
            <span className="text-[10.5px] font-bold tabular-nums leading-none">{losersCount}</span>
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
                    "p-3 flex items-center justify-between cursor-pointer transition-all duration-150 group",
                    getWatchlistItemClass(isSelected, isUs, isId, isFx)
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWatchlist(sym.id);
                      }}
                      aria-label={`${isStarred ? dict.watchlist.favoriteActions.remove : dict.watchlist.favoriteActions.add}: ${sym.id}`}
                      aria-pressed={isStarred}
                      className="cursor-pointer text-slate-400 hover:text-yellow-400 shrink-0 min-w-8 min-h-8 flex items-center justify-center"
                    >
                      <Star
                        className={clsx(
                          "w-3.5 h-3.5 transition-colors",
                          isStarred
                            ? "text-yellow-400 fill-yellow-400"
                            : "text-slate-600 hover:text-slate-400"
                        )}
                      />
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={clsx(
                            "font-semibold text-xs truncate",
                            getWatchlistSymbolColor(isSelected, isUs, isId, isFx)
                          )}
                        >
                          {sym.id}
                        </span>

                        {/* Category badge in ALL mode */}
                        {selectedCategory === "all" && (() => {
                          const catBadge = getCategoryBadgeInfo(isUs, isId, isFx);
                          return (
                            <span
                              className={clsx(
                                "text-[8px] font-bold px-1 py-0.2 rounded border",
                                catBadge.colorClass
                              )}
                            >
                              {catBadge.label}
                            </span>
                          );
                        })()}

                        {sym.isTokenizedMetal && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-yellow-950/70 text-yellow-400 border border-yellow-800/40">
                            GOLD
                          </span>
                        )}

                        {badgeInfo && (
                          <span
                            className={clsx(
                              "text-[8px] font-bold px-1 py-0.2 rounded border tracking-wider",
                              badgeInfo.colorClass
                            )}
                          >
                            {badgeInfo.label}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 block leading-tight truncate">
                        {sym.name}
                      </span>
                    </div>
                  </div>

                  {/* Price & Direction Flash */}
                  <div className="text-right shrink-0 pl-2">
                    <div
                      data-direction={direction}
                      className={clsx(
                        "text-xs font-semibold tabular-nums px-1.5 py-0.5 border rounded flex items-center justify-end gap-1 font-mono transition-colors duration-200",
                        direction === "up" && "price-glow-up",
                        direction === "down" && "price-glow-down",
                        direction === "neutral" && "text-slate-200 bg-transparent border-transparent"
                      )}
                    >
                      <span>{formattedPrice}</span>
                      <span
                        aria-hidden="true"
                        className={clsx(
                          "w-2.5 h-2.5 inline-flex items-center justify-center shrink-0 text-[8px] font-black leading-none transition-all duration-300",
                          getWatchlistDirectionArrowClass(direction)
                        )}
                      >
                        {direction === "down" ? "▼" : "▲"}
                      </span>
                    </div>

                    <div
                      className={clsx(
                        "text-[10px] font-medium flex items-center justify-end gap-0.5 mt-0.5 px-1 py-0.2 rounded border transition-colors",
                        isPositive
                          ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                          : "text-rose-400 bg-rose-500/10 border-rose-500/20"
                      )}
                    >
                      {isPositive ? (
                        <TrendingUp className="w-2.5 h-2.5" />
                      ) : (
                        <TrendingDown className="w-2.5 h-2.5" />
                      )}
                      <span>{formatPercent(ticker?.changePercent24h)}</span>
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
