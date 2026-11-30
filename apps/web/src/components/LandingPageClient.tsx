"use client";

import dynamic from "next/dynamic";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { ArrowRight, ArrowUpRight, BarChart3 } from "lucide-react";
import { clsx } from "clsx";

import { useMarketsQuery, useResolvedSymbols, MarketStats } from "@/features/markets";
import { ChartHeader, ChartSkeleton } from "@/features/chart";
import { Card } from "@/components/ui/card";
import { DataState } from "@/components/ui/data-state";
import RetroTerminalScene from "@/components/hero/RetroTerminalScene";
import { ShareButton } from "@/components/ShareButton";
import { useTerminalWebSocket } from "@/hooks/useTerminalWebSocket";
import { useMarketStore } from "@/stores/marketStore";
import { useTranslation, LanguageSwitcher } from "@/features/i18n";
import { SITE_URL } from "@/config/seo";

const TradingViewChart = dynamic(
  () => import("@/features/chart/components/TradingViewChart").then((m) => m.TradingViewChart),
  { ssr: false, loading: () => <ChartSkeleton /> }
);
const MarketOverviewTable = dynamic(
  () => import("@/features/markets/components/MarketOverviewTable").then((m) => m.MarketOverviewTable),
  { loading: () => <DataState loading /> }
);

function getChangeClass(change: number | null | undefined): string {
  if (change == null) return "";
  return change >= 0 ? "price-up" : "price-down";
}

function formatChangeText(change: number | null | undefined, waitingText: string): string {
  if (change == null) return waitingText;
  const sign = change >= 0 ? "+" : "";
  return `${sign}${change.toFixed(2)}%`;
}

export function LandingPageClient({ initialSymbol }: { initialSymbol?: string }) {
  const router = useRouter();
  const { status } = useSession();
  const isAuthenticated = status === "authenticated";

  const selectedSymbol = useMarketStore((state) => state.selectedSymbol);
  const setSelectedSymbol = useMarketStore((state) => state.setSelectedSymbol);
  const tickers = useMarketStore((state) => state.tickers);
  const appliedInitialRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (initialSymbol && appliedInitialRef.current !== initialSymbol) {
      appliedInitialRef.current = initialSymbol;
      setSelectedSymbol(initialSymbol);
    }
  }, [initialSymbol, setSelectedSymbol]);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace("/terminal");
    }
  }, [isAuthenticated, router]);

  const { dict, interpolate, locale } = useTranslation();
  const { symbols, symbolIds, isLoading, isError, refetch } = useResolvedSymbols();
  useMarketsQuery();

  // Curate 8 representative items for hero snapshot tape
  const featuredTapeSymbols = useMemo(() => {
    const counts: Record<string, number> = {
      crypto: 0,
      fx: 0,
      us_stocks: 0,
      idx_stocks: 0,
    };
    const result: typeof symbols = [];

    for (const sym of symbols) {
      let cat = sym.assetClass as string;
      if (cat === "stocks" || cat === "equity") {
        cat = sym.id.startsWith("ID:") ? "idx_stocks" : "us_stocks";
      }
      if (counts[cat] !== undefined && counts[cat] < 2) {
        result.push(sym);
        counts[cat]++;
      }
    }
    return result.length > 0 ? result : symbols.slice(0, 8);
  }, [symbols]);

  useTerminalWebSocket(symbolIds, { isThrottled: !isAuthenticated, throttleMs: 5000 });

  const [activeTab, setActiveTab] = useState<"chart" | "markets">("chart");
  const selectedMeta = useMemo(
    () => symbols.find((s) => s.id === selectedSymbol),
    [symbols, selectedSymbol]
  );

  const handleTapeSelect = (symbolId: string) => {
    setSelectedSymbol(symbolId);
    setActiveTab("chart");
    document.getElementById("market")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="site-home min-h-screen">
      <a
        href="#market"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:px-3 focus:py-2 focus:rounded-md focus:bg-amber-400 focus:text-slate-950 focus:font-bold focus:text-xs"
      >
        {locale === "id" ? "Langsung ke papan pasar" : "Skip to market board"}
      </a>

      <header className="site-header">
        <div className="site-container flex min-h-14 sm:min-h-16 items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="brand-link" aria-label="Gorengan Index home">
            <span className="brand-mark" aria-hidden="true">G<span>.</span></span>
            <span>Gorengan <strong className="hidden sm:inline">Index</strong></span>
          </Link>
          <nav aria-label="Main navigation" className="hidden sm:flex items-center gap-6 text-sm">
            <a href="#market" className="hover:text-white">{dict.landing.nav.marketView}</a>
            <a href="#about" className="hover:text-white">{dict.landing.nav.about}</a>
            <a href="#faq" className="hover:text-white">{dict.landing.nav.faq}</a>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <LanguageSwitcher />
            <Link href="/terminal" className="site-header-action">
              <span>{dict.landing.nav.terminal}</span> <ArrowUpRight className="size-3.5 sm:size-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <div className="site-container">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> {dict.landing.hero.eyebrow}</p>
            <h1 id="home-title">{dict.landing.hero.titleMain}<br /><em>{dict.landing.hero.titleAccent}</em></h1>
            <p className="home-intro">{dict.landing.hero.intro}</p>
            <div className="home-actions">
              <a href="#market" className="primary-action">{dict.landing.hero.openBoard} <ArrowRight className="size-4" aria-hidden="true" /></a>
              <Link href="/terminal" className="secondary-action">{dict.landing.hero.openTerminal} <ArrowUpRight className="size-4" aria-hidden="true" /></Link>
              <ShareButton variant="hero" />
            </div>
            {!isAuthenticated && <p className="home-note">{dict.landing.hero.publicNotice}</p>}
          </div>
          <div className="hero-model-wrap">
            <RetroTerminalScene />
            <div className="hero-model-caption" aria-hidden="true">
              <span>IDX · CRYPTO · FX · US</span>
              <span>LIVE STREAM</span>
            </div>
          </div>
        </section>

        <div className="tape-label">
          <span>{dict.landing.tape.boardLabel}</span>
          <span>01 — {featuredTapeSymbols.length.toString().padStart(2, "0")} / {featuredTapeSymbols.length.toString().padStart(2, "0")}</span>
        </div>
        <div className="home-market-tape" aria-label="Market snapshot">
          <div className="snapshot-head">
            <span>{dict.landing.tape.featuredTitle}</span>
            <span>{interpolate(dict.landing.tape.assetsCount, { count: featuredTapeSymbols.length })}</span>
          </div>
          {featuredTapeSymbols.map((symbol) => {
            const ticker = tickers[symbol.id];
            const change = ticker?.changePercent24h;
            const isSelected = selectedSymbol === symbol.id;
            return (
              <button
                key={symbol.id}
                type="button"
                onClick={() => handleTapeSelect(symbol.id)}
                className={clsx("snapshot-row text-left w-full", isSelected && "is-selected")}
                aria-label={`${symbol.id} ${symbol.name}`}
              >
                <div><strong>{symbol.id}</strong><span>{symbol.name}</span></div>
                <div className="snapshot-value">
                  <strong>
                    {ticker?.price
                      ? ticker.price.toLocaleString(locale === "id" ? "id-ID" : "en-US", { maximumFractionDigits: 2 })
                      : "—"}
                  </strong>
                  <span className={getChangeClass(change)}>
                    {formatChangeText(change, dict.landing.tape.waitingForPrice)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <section id="market" className="market-section deferred-section" aria-labelledby="market-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{dict.landing.market.eyebrow}</p>
              <h2 id="market-title">{dict.landing.market.title}</h2>
            </div>
            <p>{isAuthenticated ? dict.landing.market.authSubtitle : dict.landing.market.publicSubtitle}</p>
          </div>
          <div className="preview-shell">
            <div className="preview-toolbar flex-wrap">
              <div role="tablist" aria-label="Market view" className="preview-tabs">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "chart"}
                  onClick={() => setActiveTab("chart")}
                  className={clsx(activeTab === "chart" && "is-active")}
                >
                  {dict.landing.market.tabChart}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "markets"}
                  onClick={() => setActiveTab("markets")}
                  className={clsx(activeTab === "markets" && "is-active")}
                >
                  {dict.landing.market.tabMarkets}
                </button>
              </div>
              <div className="flex items-center gap-3">
                <ShareButton
                  variant="toolbar"
                  symbol={selectedSymbol}
                  symbolName={selectedMeta?.name}
                />
                <span className="preview-status">
                  <span className="status-dot" />{" "}
                  {isAuthenticated ? dict.landing.market.liveStream : dict.landing.market.sampleUpdates}
                </span>
              </div>
            </div>
            <div className="preview-content">
              {isError && <div role="status" className="px-4 py-3 border-b border-slate-700 font-mono text-xs text-amber-400"><span>{locale === "id" ? "Daftar instrumen cadangan digunakan. " : "Using the fallback instrument list. "}</span><button type="button" className="underline min-h-11" onClick={() => refetch()}>{locale === "id" ? "Muat ulang" : "Retry"}</button></div>}
              {activeTab === "chart" ? (
                <div className="preview-grid ui-fade-in">
                  <Card className="preview-chart">
                    <ChartHeader />
                    <div className="h-[350px] sm:h-[450px]">
                      <TradingViewChart key={selectedSymbol} symbol={selectedSymbol} className="h-full w-full" />
                    </div>
                  </Card>
                  <aside className="preview-aside" aria-label="Market statistics">
                    <div className="preview-aside-title">
                      <BarChart3 className="size-4" /> {dict.landing.market.marketSnapshot}
                    </div>
                    <MarketStats />
                  </aside>
                </div>
              ) : (
                <div className="flex flex-col gap-3 ui-fade-in">
                  <Card className="preview-table">
                    <MarketOverviewTable
                      symbols={symbols}
                      isLoading={isLoading}
                      onSelectSymbol={() => setActiveTab("chart")}
                    />
                  </Card>
                  <div className="flex items-center justify-between px-2 py-1 text-xs font-mono text-slate-400">
                    <span>{interpolate(dict.landing.market.showingFeatured, { count: symbols.length })}</span>
                    <Link
                      href="/terminal"
                      className="text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer"
                    >
                      {interpolate(dict.landing.market.openTerminalAll, { count: symbols.length })} <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="about" className="about-section deferred-section" aria-labelledby="about-title">
          <div>
            <p className="eyebrow">{dict.landing.about.eyebrow}</p>
            <h2 id="about-title">{dict.landing.about.title}</h2>
          </div>
          <div className="about-copy">
            <p>{dict.landing.about.desc1}</p>
            <p>{dict.landing.about.desc2}</p>
            {isAuthenticated ? (
              <Link href="/terminal" className="text-action">
                {dict.landing.about.openTerminal} <ArrowRight className="size-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => signIn("google", { callbackUrl: "/terminal" })}
                className="text-action"
              >
                {dict.landing.about.continueWithGoogle} <ArrowRight className="size-4" />
              </button>
            )}
          </div>
        </section>

        <section id="faq" className="faq-section deferred-section" aria-labelledby="faq-title">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                "@id": `${SITE_URL}/#faq`,
                isPartOf: { "@id": `${SITE_URL}/#website` },
                mainEntity: dict.landing.faq.items.map((item) => ({
                  "@type": "Question",
                  name: item.question,
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: item.answer,
                  },
                })),
              }).replace(/</g, "\\u003c"),
            }}
          />
          <div>
            <p className="eyebrow">{dict.landing.faq.eyebrow}</p>
            <h2 id="faq-title">{dict.landing.faq.title}</h2>
          </div>
          <div className="faq-grid">
            {dict.landing.faq.items.map((item, idx) => (
              <details key={idx} className="faq-item" open={idx === 0}>
                <summary className="faq-summary">{item.question}</summary>
                <div className="faq-answer">{item.answer}</div>
              </details>
            ))}
          </div>
        </section>
      </div>

      <footer className="site-footer">
        <div className="site-container">
          <span>{dict.landing.footer.brandTagline}</span>
          <span>{dict.landing.footer.disclaimer}</span>
        </div>
      </footer>
    </main>
  );
}
