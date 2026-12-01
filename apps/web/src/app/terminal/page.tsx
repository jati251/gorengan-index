"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Calculator,
  CandlestickChart,
  ChartNoAxesCombined,
  ChevronDown,
  Focus,
  Layers3,
  LayoutGrid,
  Newspaper,
  PanelLeft,
  PanelRight,
  PieChart,
  Plus,
  Radar,
  Search,
  X,
} from "lucide-react";
import { MarketHeaderTicker, MarketStats, BottomStickyTickerTape, useResolvedSymbols, useMarketsQuery } from "@/features/markets";
import { ChartHeader, ChartSkeleton } from "@/features/chart";
import { WatchlistSidebar } from "@/features/watchlist";
import { ExchangeRateReference } from "@/features/analysis/components/CalculatorPanel";
import { MarketBreadthBar, MarketPulse, MarketPulseInline } from "@/features/analysis/components/MarketPulse";
import { PanelSkeleton } from "@/components/ui/skeleton";
import { ShareButton } from "@/components/ShareButton";
import { useTerminalWebSocket } from "@/hooks/useTerminalWebSocket";
import { useMarketStore } from "@/stores/marketStore";
import {
  useWorkspaceStore,
  widgetKinds,
  type OverviewDeckTab,
  type RightRailTab,
  type WidgetKind,
} from "@/stores/workspaceStore";
import { useTranslation } from "@/features/i18n";

const PanelFallback = () => <PanelSkeleton cards={4} rows={4} />;

const TradingViewChart = dynamic(
  () => import("@/features/chart/components/TradingViewChart").then((m) => m.TradingViewChart),
  { ssr: false, loading: () => <ChartSkeleton /> }
);
const MarketOverviewTable = dynamic(
  () => import("@/features/markets/components/MarketOverviewTable").then((m) => m.MarketOverviewTable),
  { loading: PanelFallback }
);
const OrderBook = dynamic(
  () => import("@/features/orderbook").then((m) => m.OrderBook),
  { loading: PanelFallback }
);
const NewsFeed = dynamic(
  () => import("@/features/news").then((m) => m.NewsFeed),
  { loading: PanelFallback }
);
const SentimentGauge = dynamic(
  () => import("@/features/news").then((m) => m.SentimentGauge),
  { loading: PanelFallback }
);
const CalculatorPanel = dynamic(
  () => import("@/features/analysis/components/CalculatorPanel").then((m) => m.CalculatorPanel),
  { loading: PanelFallback }
);
const AnalysisPanel = dynamic(
  () => import("@/features/analysis/components/AnalysisPanel").then((m) => m.AnalysisPanel),
  { loading: PanelFallback }
);
const CryptoIntelPanel = dynamic(
  () => import("@/features/analysis/components/CryptoIntelPanel").then((m) => m.CryptoIntelPanel),
  { loading: PanelFallback }
);
const WhaleRadarPanel = dynamic(
  () => import("@/features/whale").then((m) => m.WhaleRadarPanel),
  { loading: PanelFallback }
);
const MarketComposition = dynamic(
  () => import("@/features/analysis/components/MarketComposition").then((m) => m.MarketComposition),
  { loading: PanelFallback }
);
const MarketMovers = dynamic(
  () => import("@/features/analysis/components/MarketPulse").then((m) => m.MarketMovers),
  { loading: PanelFallback }
);

const widgetIcons = {
  whaleRadar: Radar,
  cryptoIntel: Activity,
  calculator: Calculator,
  overview: LayoutGrid,
  chart: CandlestickChart,
  analysis: Activity,
  prediction: ChartNoAxesCombined,
  composition: PieChart,
  markets: BarChart3,
  orderbook: Layers3,
  pulse: Activity,
  news: Newspaper,
};
const symbolAwareTabs = new Set<WidgetKind>(["overview", "chart", "analysis", "prediction", "orderbook", "pulse", "cryptoIntel"]);

function useMediaQuery(query: string, serverFallback: boolean): boolean {
  return useSyncExternalStore(
    (callback) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    () => window.matchMedia(query).matches,
    () => serverFallback
  );
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export default function TerminalPage() {
  const { dict, locale } = useTranslation();
  const id = locale === "id";
  const isCompact = useMediaQuery("(max-width: 1199px)", true);
  const isWideDesktop = useMediaQuery("(min-width: 1440px)", false);
  const { symbols, symbolIds, isLoading, isError, refetch: refetchSymbols } = useResolvedSymbols();
  useMarketsQuery();
  useTerminalWebSocket(symbolIds, { isThrottled: true, throttleMs: isCompact ? 250 : 100 });
  const symbol = useMarketStore((state) => state.selectedSymbol);
  const {
    tabs,
    active,
    focus,
    leftRailOpen,
    rightRailOpen,
    rightRailTab,
    overviewDeckTab,
    showTickerTape,
    open,
    close,
    toggleFocus,
    toggleLeftRail,
    toggleRightRail,
    setRightRailTab,
    setOverviewDeckTab,
  } = useWorkspaceStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const symbolDialog = useRef<HTMLDialogElement>(null);
  const contextDrawer = useRef<HTMLDialogElement>(null);
  const tabList = useRef<HTMLDivElement>(null);

  const showLeftInline = !isCompact && !focus && leftRailOpen;
  const showRightInline = isWideDesktop && !focus && rightRailOpen;

  useEffect(() => {
    void useWorkspaceStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    const el = tabList.current?.querySelector<HTMLButtonElement>(`#workspace-tab-${active}`);
    if (el && tabList.current) {
      const container = tabList.current;
      const left = el.offsetLeft - container.offsetLeft - 16;
      container.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
    }
  }, [active, isCompact]);

  useEffect(() => {
    if (!menuOpen) return;
    const outside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        addRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (symbolDialog.current?.open) {
          symbolDialog.current.close();
        } else {
          symbolDialog.current?.showModal();
        }
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || isEditableElement(event.target)) return;
      if (event.key === "[") {
        event.preventDefault();
        if (window.matchMedia("(max-width: 1199px)").matches) {
          if (symbolDialog.current?.open) symbolDialog.current.close();
          else symbolDialog.current?.showModal();
        } else {
          useWorkspaceStore.getState().toggleLeftRail();
        }
      } else if (event.key === "]") {
        event.preventDefault();
        if (window.matchMedia("(min-width: 1440px)").matches) {
          useWorkspaceStore.getState().toggleRightRail();
        } else if (contextDrawer.current?.open) {
          contextDrawer.current.close();
        } else {
          contextDrawer.current?.showModal();
        }
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  const labels: Record<WidgetKind, string> = {
    whaleRadar: id ? "Radar Paus" : "Whale Radar",
    cryptoIntel: "Crypto Intel",
    ...(id
      ? {
          calculator: "Kalkulator",
          overview: "Ringkasan",
          chart: "Chart",
          analysis: "Analisa",
          prediction: "Prediksi",
          composition: "Komposisi",
          markets: "Pasar",
          orderbook: "Order Book",
          pulse: "Statistik",
          news: "Berita",
        }
      : {
          calculator: "Calculator",
          overview: "Overview",
          chart: "Chart",
          analysis: "Analysis",
          prediction: "Prediction",
          composition: "Composition",
          markets: "Markets",
          orderbook: "Order Book",
          pulse: "Statistics",
          news: "News",
        }),
  };

  const openChart = () => {
    open("chart");
    symbolDialog.current?.close();
    contextDrawer.current?.close();
  };

  const handleSymbolPick = () => {
    symbolDialog.current?.close();
    if (!symbolAwareTabs.has(useWorkspaceStore.getState().active)) {
      open("chart");
    }
  };

  const handleDialogBackdropClick = (
    event: React.MouseEvent<HTMLDialogElement>,
    dialogRef: React.RefObject<HTMLDialogElement | null>
  ) => {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const isInsideDialog =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!isInsideDialog) {
      dialog.close();
    }
  };

  const handleWatchlistToggle = () => {
    if (isCompact) {
      if (symbolDialog.current?.open) symbolDialog.current.close();
      else symbolDialog.current?.showModal();
    } else {
      toggleLeftRail();
    }
  };

  const handleContextToggle = () => {
    if (isWideDesktop) {
      toggleRightRail();
    } else if (contextDrawer.current?.open) {
      contextDrawer.current.close();
    } else {
      contextDrawer.current?.showModal();
    }
  };

  const switchTab = (kind: WidgetKind) => {
    open(kind);
    setMenuOpen(false);
  };

  const onTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, kind: WidgetKind) => {
    const index = tabs.indexOf(kind);
    const next =
      event.key === "ArrowRight"
        ? tabs[(index + 1) % tabs.length]
        : event.key === "ArrowLeft"
          ? tabs[(index - 1 + tabs.length) % tabs.length]
          : event.key === "Home"
            ? tabs[0]
            : event.key === "End"
              ? tabs[tabs.length - 1]
              : null;
    if (next) {
      event.preventDefault();
      open(next);
      tabList.current?.querySelector<HTMLButtonElement>(`#workspace-tab-${next}`)?.focus();
    }
  };

  const chart = (
    <section className={`desk-panel chart-panel ${active === "chart" ? "chart-panel-tall" : ""}`}>
      <ChartHeader />
      <div className="desk-chart-canvas">
        <TradingViewChart key={symbol} symbol={symbol} terminalTheme className="w-full h-full" />
      </div>
    </section>
  );

  const marketBoard = (
    <section className="desk-panel market-board">
      <div className="desk-panel-head">
        <h2>{dict.terminal.workspace.marketsHeading}</h2>
        <span className="desk-count">{symbols.length}</span>
      </div>
      <MarketOverviewTable symbols={symbols} isLoading={isLoading} onSelectSymbol={openChart} />
    </section>
  );

  const rightRailTabItems: { id: RightRailTab; label: string }[] = [
    { id: "live", label: id ? "Live" : "Live" },
    { id: "orderbook", label: id ? "Book" : "Book" },
    { id: "composition", label: id ? "Komposisi" : "Mix" },
  ];

  const overviewDeckItems: { id: OverviewDeckTab; label: string; count?: number }[] = [
    { id: "analysis", label: id ? "Analisa & Skenario" : "Technical & Forecast" },
    { id: "markets", label: id ? "Semua Pasar" : "All Markets", count: symbols.length },
    { id: "news", label: id ? "Berita Pasar" : "Market Wire" },
  ];

  const renderContextRailContent = () => (
    <div className="context-rail-inner">
      <div className="desk-segment context-rail-tabs" role="tablist" aria-label={id ? "Panel konteks" : "Context panel"}>
        {rightRailTabItems.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={rightRailTab === item.id}
            onClick={() => setRightRailTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {rightRailTab === "live" && (
        active === "composition" ? (
          <section className="desk-panel">
            <div className="desk-panel-head">
              <h2>{labels.pulse}</h2>
              <span className="desk-count">{symbol}</span>
            </div>
            <div className="desk-panel-body">
              <MarketStats />
              <SentimentGauge />
            </div>
          </section>
        ) : (
          <>
            <MarketMovers symbols={symbols} onSelect={openChart} limit={6} />
            <MarketBreadthBar symbols={symbols} />
            <button
              type="button"
              className="projection-entry-mini"
              onClick={() => {
                open("prediction");
                contextDrawer.current?.close();
              }}
            >
              <ChartNoAxesCombined size={16} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <strong>{id ? "Skenario & Proyeksi Harga" : "Price Scenarios & Forecast"}</strong>
                <small>{id ? "5–20 candle · rentang volatilitas" : "5–20 bars · volatility envelope"}</small>
              </span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </>
        )
      )}

      {rightRailTab === "orderbook" && (
        <section className="desk-panel context-orderbook">
          <OrderBook className="flex-1 min-h-0" />
        </section>
      )}

      {rightRailTab === "composition" && (
        <MarketComposition symbols={symbols} compact loading={isLoading} />
      )}
    </div>
  );

  const tabBarContent = (
    <div className="desk-tabbar-inline">
      <div className="desk-tabs" role="tablist" aria-label={id ? "Tab workspace" : "Workspace tabs"} ref={tabList}>
        {tabs.map((kind) => {
          const Icon = widgetIcons[kind];
          return (
            <div className={`desk-tab ${active === kind ? "is-active" : ""}`} key={kind}>
              <button
                type="button"
                role="tab"
                id={`workspace-tab-${kind}`}
                aria-controls="workspace-panel"
                aria-selected={active === kind}
                tabIndex={active === kind ? 0 : -1}
                onClick={() => open(kind)}
                onKeyDown={(event) => onTabKey(event, kind)}
              >
                <Icon size={13} aria-hidden="true" />
                <span>{labels[kind]}</span>
              </button>
              {kind !== "overview" && (
                <button
                  type="button"
                  className="desk-tab-close"
                  aria-label={`${id ? "Tutup" : "Close"} ${labels[kind]}`}
                  onClick={() => {
                    close(kind);
                    tabList.current?.querySelector<HTMLButtonElement>(`#workspace-tab-${useWorkspaceStore.getState().active}`)?.focus();
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className="desk-widget-picker" ref={menuRef}>
        <button
          type="button"
          className="desk-add-widget"
          ref={addRef}
          aria-label={id ? "Tambah widget" : "Add widget"}
          aria-expanded={menuOpen}
          aria-controls="widget-picker"
          onClick={() => setMenuOpen((value) => !value)}
        >
          <Plus size={14} />
          <span>Widget</span>
        </button>
        {menuOpen && (
          <div className="desk-widget-menu ui-pop-in" id="widget-picker">
            <p>{id ? "Pilih widget workspace" : "Choose a workspace widget"}</p>
            {widgetKinds
              .filter((kind) => kind !== "overview")
              .map((kind) => {
                const Icon = widgetIcons[kind];
                return (
                  <button type="button" key={kind} onClick={() => switchTab(kind)}>
                    <Icon size={15} />
                    <span>{labels[kind]}</span>
                    {tabs.includes(kind) && <small>{id ? "Aktif" : "Open"}</small>}
                  </button>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <main
      className={`terminal-app ${focus ? "desk-focus" : ""}`}
      data-left-open={showLeftInline ? "true" : "false"}
      data-right-open={showRightInline ? "true" : "false"}
      data-ticker-open={showTickerTape ? "true" : "false"}
    >
      <MarketHeaderTicker>{tabBarContent}</MarketHeaderTicker>

      {/* Slim Context Strip (34px) */}
      <div className="desk-toolbar">
        <div className="desk-toolbar-title">
          <button
            type="button"
            className="desk-symbol-trigger"
            onClick={() => symbolDialog.current?.showModal()}
            aria-label={id ? "Pilih atau cari instrumen (Ctrl+K)" : "Choose or search instrument (Ctrl+K)"}
          >
            <Search size={13} aria-hidden="true" />
            <strong>{symbol}</strong>
            <ChevronDown size={13} aria-hidden="true" />
            <kbd className="desk-kbd" aria-hidden="true">⌘K</kbd>
          </button>
          <MarketPulseInline symbols={symbols} loading={isLoading} />
        </div>

        <div className="desk-toolbar-actions">
          <ExchangeRateReference onOpen={() => open("calculator")} />
          <ShareButton variant="toolbar" symbol={symbol} symbolName={symbols.find((s) => s.id === symbol)?.name} />
          <div className="desk-layout-toggles" role="group" aria-label={id ? "Kontrol panel" : "Panel layout controls"}>
            <button
              type="button"
              className="desk-icon-button"
              aria-pressed={showLeftInline}
              aria-label={id ? "Tampilkan/sembunyikan Watchlist ([)" : "Toggle Watchlist ([)"}
              title={id ? "Watchlist ([)" : "Watchlist ([)"}
              onClick={handleWatchlistToggle}
            >
              <PanelLeft size={14} />
            </button>
            <button
              type="button"
              className="desk-icon-button"
              aria-pressed={showRightInline}
              aria-label={id ? "Tampilkan/sembunyikan Panel Konteks (])" : "Toggle Context Panel (])"}
              title={id ? "Panel Konteks (])" : "Context Panel (])"}
              onClick={handleContextToggle}
            >
              <PanelRight size={14} />
            </button>
            <button
              type="button"
              className="desk-icon-button desk-focus-toggle"
              aria-pressed={focus}
              aria-label={id ? "Mode Fokus" : "Focus Mode"}
              title={id ? "Mode Fokus" : "Focus Mode"}
              onClick={toggleFocus}
            >
              <Focus size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Adaptive 3-Column Viewport Shell */}
      <div className="workspace-grid">
        {showLeftInline && (
          <aside className="watch-panel" aria-label="Watchlist">
            <WatchlistSidebar isLoading={isLoading} symbols={symbols} onSelectSymbol={handleSymbolPick} />
          </aside>
        )}

        <section id="workspace-panel" role="tabpanel" aria-labelledby={`workspace-tab-${active}`} className="workspace-content">
          {isError && (
            <div className="desk-data-note" role="status">
              <span>{id ? "Daftar instrumen cadangan digunakan." : "Using the fallback instrument list."}</span>
              <button type="button" onClick={() => refetchSymbols()}>
                {id ? "Muat ulang daftar" : "Reload instruments"}
              </button>
            </div>
          )}

          <div key={active} className="ui-fade-in flex flex-col gap-2.5 min-w-0">
            {active === "overview" && (
              <>
                {chart}
                <section className="overview-deck">
                  <div className="overview-deck-bar">
                    <div className="desk-segment overview-deck-tabs" role="tablist" aria-label={id ? "Deck ringkasan" : "Overview lower deck"}>
                      {overviewDeckItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={overviewDeckTab === item.id}
                          onClick={() => setOverviewDeckTab(item.id)}
                        >
                          <span>{item.label}</span>
                          {typeof item.count === "number" && <em className="deck-count">{item.count}</em>}
                        </button>
                      ))}
                    </div>
                    {overviewDeckTab === "analysis" && (
                      <button type="button" className="desk-link-btn" onClick={() => open("prediction")}>
                        <ChartNoAxesCombined size={13} aria-hidden="true" />
                        <span>{id ? "Buka Prediksi" : "Open Forecast"}</span>
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {overviewDeckTab === "analysis" && (
                    <div className="overview-analysis">
                      <AnalysisPanel mode="summary" />
                      <button type="button" className="projection-entry" onClick={() => open("prediction")}>
                        <ChartNoAxesCombined size={20} />
                        <span className="desk-eyebrow">{id ? "Langkah berikutnya" : "Look ahead"}</span>
                        <strong>{id ? "Baca skenario harga" : "Explore price scenarios"}</strong>
                        <p>{id ? "Proyeksi 5, 10, atau 20 candle dengan rentang volatilitas historis." : "Project 5, 10 or 20 candles with a historical volatility range."}</p>
                        <span>
                          {id ? "Buka prediksi" : "Open prediction"}
                          <ArrowUpRight size={14} />
                        </span>
                      </button>
                    </div>
                  )}

                  {overviewDeckTab === "markets" && marketBoard}
                  {overviewDeckTab === "news" && (
                    <section className="desk-panel standalone-widget overview-news-panel">
                      <NewsFeed />
                    </section>
                  )}
                </section>
              </>
            )}

            {active === "chart" && (
              <>
                {chart}
                <AnalysisPanel mode="summary" />
              </>
            )}
            {active === "calculator" && <CalculatorPanel />}
            {active === "cryptoIntel" && <CryptoIntelPanel />}
            {active === "whaleRadar" && <WhaleRadarPanel />}
            {active === "analysis" && <AnalysisPanel />}
            {active === "prediction" && <AnalysisPanel mode="prediction" />}
            {active === "composition" && (
              <>
                <MarketPulse loading={isLoading} symbols={symbols} />
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
                  <MarketComposition symbols={symbols} loading={isLoading} />
                  <MarketMovers symbols={symbols} onSelect={openChart} limit={8} />
                </div>
              </>
            )}
            {active === "markets" && marketBoard}
            {active === "orderbook" && (
              <section className="desk-panel standalone-widget">
                <div className="desk-panel-head">
                  <h2>{labels.orderbook}</h2>
                  <span className="desk-count">{symbol}</span>
                </div>
                <OrderBook className="flex-1 min-h-0" />
              </section>
            )}
            {active === "pulse" && (
              <section className="desk-panel stats-widget">
                <div className="desk-panel-head">
                  <h2>{labels.pulse}</h2>
                  <span className="desk-count">{symbol}</span>
                </div>
                <div className="desk-panel-body">
                  <MarketStats />
                  <SentimentGauge />
                </div>
              </section>
            )}
            {active === "news" && (
              <section className="desk-panel standalone-widget">
                <NewsFeed />
              </section>
            )}
          </div>
        </section>

        {showRightInline && (
          <aside className="context-panel" aria-label={id ? "Panel konteks" : "Context panel"}>
            {renderContextRailContent()}
          </aside>
        )}
      </div>

      {/* Watchlist / Symbol Command Dialog (also serves as left drawer on < 1200px) */}
      <dialog
        ref={symbolDialog}
        {...({ closedby: "any" } as Record<string, string>)}
        className="desk-symbol-dialog"
        aria-labelledby="symbol-dialog-title"
        onClick={(e) => handleDialogBackdropClick(e, symbolDialog)}
      >
        <div className="desk-dialog-content">
          <div className="desk-panel-head">
            <div className="flex items-center gap-2">
              <h2 id="symbol-dialog-title">{id ? "Watchlist & Cari Aset" : "Watchlist & Asset Search"}</h2>
              <span className="desk-count">{symbols.length}</span>
            </div>
            <button
              type="button"
              className="desk-icon-button"
              aria-label={id ? "Tutup pencarian" : "Close search"}
              onClick={() => symbolDialog.current?.close()}
            >
              <X size={15} />
            </button>
          </div>
          <WatchlistSidebar isLoading={isLoading} symbols={symbols} onSelectSymbol={handleSymbolPick} />
        </div>
      </dialog>

      {/* Slide-over Context Drawer for Laptop (< 1440px) & Tablet/Mobile */}
      <dialog
        ref={contextDrawer}
        {...({ closedby: "any" } as Record<string, string>)}
        className="desk-context-drawer"
        aria-labelledby="context-drawer-title"
        onClick={(e) => handleDialogBackdropClick(e, contextDrawer)}
      >
        <div className="desk-drawer-sheet">
          <div className="desk-panel-head">
            <h2 id="context-drawer-title">{id ? "Panel Konteks Pasar" : "Market Context"}</h2>
            <button
              type="button"
              className="desk-icon-button"
              aria-label={id ? "Tutup panel konteks" : "Close context panel"}
              onClick={() => contextDrawer.current?.close()}
            >
              <X size={15} />
            </button>
          </div>
          <div className="desk-drawer-body">{renderContextRailContent()}</div>
        </div>
      </dialog>

      {/* Mobile Compact Bottom Nav (< 768px) */}
      <nav className="mobile-bottom-nav" aria-label={id ? "Navigasi cepat" : "Quick navigation"}>
        <button
          type="button"
          className={active === "overview" || active === "chart" ? "is-active" : ""}
          onClick={() => open("overview")}
        >
          <CandlestickChart size={16} aria-hidden="true" />
          <span>{id ? "Chart" : "Chart"}</span>
        </button>
        <button type="button" onClick={() => symbolDialog.current?.showModal()}>
          <Search size={16} aria-hidden="true" />
          <span>Watchlist</span>
        </button>
        <button type="button" onClick={() => contextDrawer.current?.showModal()}>
          <Layers3 size={16} aria-hidden="true" />
          <span>{id ? "Konteks" : "Context"}</span>
        </button>
        <button
          type="button"
          className={active === "markets" ? "is-active" : ""}
          onClick={() => open("markets")}
        >
          <BarChart3 size={16} aria-hidden="true" />
          <span>{id ? "Pasar" : "Markets"}</span>
        </button>
        <button
          type="button"
          className={active === "whaleRadar" ? "is-active" : ""}
          onClick={() => open("whaleRadar")}
        >
          <Radar size={16} aria-hidden="true" />
          <span>Radar</span>
        </button>
      </nav>

      <BottomStickyTickerTape />
    </main>
  );
}
